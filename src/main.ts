import './style.css';
import { MathUtils, Matrix3, Quaternion, Vector3 } from 'three';
import { Engine } from './core/Engine';
import { TimeSystem } from './core/TimeSystem';
import { Universe, catalogIndexOf, type StarId } from './core/Universe';
import type { StarSystem } from './core/StarSystem';
import { CelestialBody } from './core/CelestialBody';
import { StarCatalog } from './data/StarCatalog';
import { LightPulse } from './render/TourEffects';
import { BodyRenderer, initializeSpacecraftModelLoader, stellarProgramProbe, type BodyView } from './render/BodyRenderer';
import { BodyPoints } from './render/BodyPoints';
import { OrbitLines } from './render/OrbitLines';
import { StarPoints } from './render/StarPoints';
import { ProcStarPoints } from './render/ProcStarPoints';
import { GalaxySprites } from './render/GalaxySprites';
import { LandmarkSprites } from './render/LandmarkSprites';
import { NebulaClouds } from './render/NebulaClouds';
import { GalaxyCloud } from './render/GalaxyCloud';
import { FarUniverse, localFade } from './galaxy/FarUniverse';
import { Belts } from './render/Belts';
import { SkyGrid } from './render/SkyGrid';
import { Overlay, type StarSelectionScreen } from './render/Overlay';
import type { NamedStarScreen } from './render/StarPoints';
import { Input } from './input/Input';
import { CameraController } from './camera/CameraController';
import { REACH_LOCAL_ROUTE_ID } from './reach/ReachNavigation';
import { renewV18Orbits, v18BodyState, type ReachV18Batch2Encounter } from './reach/ReachV18Batch2';
import { REACH_V18_BATCH2 } from './reach/ReachV18Batch2Flag';
import { isReachBodyEncounter, V18_STOPS, v18BodyClock } from './reach/ReachV18Registry';
import { reachNavigationAnchorId } from './reach/ReachV18Saturn';
import { V18_CLOCK_LEAD } from './reach/ReachV18Batch1';
import { localProductionTiming } from './reach/ReachExpeditionTiming';
import { syncFollowerCosmicScale, syncPrimaryCosmicScale, cosmicScaleOrbitLineScale,
  type CosmicScaleHost } from './reach/cosmicScale/ReachCosmicScaleRuntime';
import type { CosmicScaleFinaleHandle } from './reach/cosmicScale/ReachCosmicScaleFinale';
import { ReachTimingDevelopment } from './reach/ReachTimingDevelopment';
import { REACH_TIMING_ROUTE_ID, REACH_GAME_TIMING_ROUTE_ID, REACH_TIMING_REVIEW_ROUTE_ID,
  enableSyntheticEndpointReview } from './reach/ReachExpeditionTiming';
import { ReachVoyageDirector, REACH_ALPHA_DESTINATION_ID, REACH_PRODUCTION_ROUTE,
  reachDestinationQueueRoute, reachDestinationTestRoute, reachPreviewRoute } from './reach/ReachVoyageDirector';
import { destinationRef, destinationSystem, reachPilotStarAppearance, reachStarVisualDrift, REACH_PROXIMA_PILOT } from './reach/ReachDestinations';
import { ReachCountdownOverlay, readCountdownContract } from './reach/ReachCountdownOverlay';
import { observationMilestones, observationResources } from './reach/ReachObservationReadiness';
import { RECIPE_CHANNELS, recipeKey, recipeRevision, selectRecipe, type RecipeChannel } from './reach/ReachRecipeRevisions';
import { ReachScaleComparison, scalePreviewEnabled } from './reach/ReachScaleComparison';
import { ReachOdometerOverlay, readOdometerContract } from './reach/ReachOdometer';
import { LANDMARK_IMAGES, NGC1850_IMAGE } from './data/landmarkImages';
import { CARTWHEEL_GALAXY_ID, HORSESHOE_GALAXY_ID, QUINTET_GALAXY_ID } from './reach/ReachEncounterImages';
import { ReachEncounterImageView } from './reach/ReachEncounterImageView';
import { reachGalaxyIndex, reachGalaxyCloudSlots } from './reach/ReachGalaxyEncounter';
import { reachInfoOpacity, reachInfoPlacement, reachInfoTarget, reachStage1ReviewInfoPlacement,
  type ReachInfoSide } from './reach/ReachInfoCard';
import { REACH_STAGE3_LANDMARKS, isReachStage3Encounter, reachStage3BodyRadiusKm } from './reach/ReachStage3';
import { REACH_V12_STAGE1_LANDMARKS } from './reach/ReachV12Stage1';
import { REACH_V12_STAGE2_LANDMARKS } from './reach/ReachV12Stage2';
import { REACH_V12_STAGE3_LANDMARKS } from './reach/ReachV12Stage3';
import { MIRACH_PC, REACH_V12_STAGE4_LANDMARKS } from './reach/ReachV12Stage4';
import { isReachV13Stage1Encounter, REACH_V13_STAGE1_LANDMARKS } from './reach/ReachV13Stage1';
import { isReachV13Stage2Encounter, REACH_V13_STAGE2_LANDMARKS } from './reach/ReachV13Stage2';
import { isReachV13Stage3Encounter, REACH_V13_STAGE3_LANDMARKS } from './reach/ReachV13Stage3';
import { isReachV13Stage4Encounter, REACH_V13_STAGE4_LANDMARKS } from './reach/ReachV13Stage4';
import { isReachV14Stage1Encounter, REACH_V14_STAGE1_LANDMARKS } from './reach/ReachV14Stage1';
import { isReachV14Stage2Encounter, REACH_V14_STAGE2_LANDMARKS } from './reach/ReachV14Stage2';
import { isReachV14Stage3Encounter, REACH_V14_STAGE3_LANDMARKS, REACH_V14_TURNAROUND_REVIEWS } from './reach/ReachV14Stage3';
import { isReachCraft, reachCraftAttitude, reachCraftLens } from './reach/ReachSpacecraft';
import { isReachV14Stage4Encounter, REACH_V14_STAGE4_LANDMARKS, reachV14TransientZoom } from './reach/ReachV14Stage4';
import { isReachV15Encounter, REACH_V15_LANDMARKS } from './reach/ReachV15Preview';
import { isReachV17Encounter, REACH_V17_LANDMARKS, reachV17Quiet } from './reach/ReachV17';
import { REACH_V17_BODIES, turnReachV17Body } from './reach/ReachV17Stage3';
import { MIRA_CAMERA_MOTION } from './reach/recipes/CameraObservation04C1';
import { M60_UCD1_CAMERA_MOTION } from './reach/recipes/CameraObservation04C5';
import { M49_CAMERA_MOTION } from './reach/recipes/CameraObservation04C6';
import { isReachV16Encounter, REACH_V16_LANDMARKS } from './reach/ReachV16Stage1';
import { isReachV16Stage4Encounter, REACH_V16_STAGE4_LANDMARKS } from './reach/ReachV16Stage4';
import { isReachV16Stage3Encounter, REACH_V16_STAGE3_LANDMARKS } from './reach/ReachV16Stage3';
import { isReachV16Stage2Encounter, REACH_V16_STAGE2_LANDMARKS } from './reach/ReachV16Stage2';
import { REACH_STAGE2_LANDMARKS } from './reach/ReachStage2';
import { reachEncounterEase, REACH_STAGE1_LANDMARKS } from './reach/ReachStage1';
import { ReachDeveloperEncounterView } from './reach/ReachStage1View';
import { ReachSurveyEncounterView } from './reach/survey/ReachSurveyEncounterView';
import { useBootesSurveyPopulation } from './reach/survey/SurveyBootesMotion';
import { useComaSurveyPopulation } from './reach/survey/SurveyComaMotion';
import type { ReachSurveyEncounter } from './reach/survey/ReachSurveyEncounterView';
import { REACH_COSMIC_SCALE_FINALE, REACH_V18_INTEGRATION_CANDIDATE, REACH_V18_PRODUCTION_SUCCESSOR,
  REACH_V18_SUCCESSOR_RUNTIME } from './reach/ReachV18IntegrationGate';
import { StellarPhotosphereHost } from './render/stellar/StellarPhotosphereHost';
import { REACH_V18_INTEGRATION_SATURN } from './reach/ReachV18SaturnFlag';
import { ReachV18SaturnRingsView } from './reach/ReachV18SaturnRingsView';
import { SATURN_RINGS_ENCOUNTER } from './reach/ReachV18Saturn';
import { effectiveStarPresentation, stellarPhotosphereBinding } from './reach/ReachStellarPhotosphereIntegration';
import { ReachPanoramaSync, readReachPanorama, reachCompositionTarget, type ReachPanoramaFrame } from './reach/ReachPanorama';
import { applyNearEarth, captureNearEarth } from './reach/ReachNearEarthPlacement';
import { readReachDeveloperProjection } from './reach/ReachDeveloperProjection';
import { LocalStorageReachJourneyStore, REACH_PROXIMA_PILOT_KEY, inspectReachJourneyStore, preserveRejectedReachCheckpoint, primeUniverseForReachCheckpoint, reachCheckpointHasBody, saveReachJourney, saveReachJourneyCheckpoint, type ReachJourneyState, type ReachJourneyStore } from './reach/JourneyState';
import type { ReachRoute } from './reach/ReachDestinations';
import { ReachTiming } from './reach/ReachTiming';
import { ReachArrivalTrace } from './reach/ReachArrivalTrace';
import { suppressProximaPlanetMeshes } from './reach/ReachPlanetMeshIsolation';
import { ALPHA_A_INDEX, ALPHA_B_INDEX, ALPHA_SYSTEM_ID,
  alphaPointDirection, createAlphaCentauriPreviewSystem } from './reach/ReachAlphaCentauri';
import { preparePlanetResources } from './reach/ReachPlanetResourcePreparation';
import { renderReadiness } from './render/RenderReadiness';
import { PerseveranceSurfacePreview, marsPreviewDaylightJd } from './reach/PerseveranceSurfacePreview';
import { UI, type UIHost } from './ui/UI';
import { DEFAULT_SETTINGS, loadSettings, saveSettings, type Settings } from './ui/Settings';
import { DAY_S, DEG, J2000_JD, PARSEC_KM } from './core/constants';
import { starLightColor } from './astro/stellar';
import { fmtDuration, fmtLightYears } from './ui/format';
import { _, applyDom, initI18n } from './i18n';
import { Missions, type ActiveMission } from './core/Missions';
import { TrajectoryLines } from './render/TrajectoryLines';
import { readReachVisualAssets } from './reach/ReachVisualAssets';
import { prepareEarthMaps } from './render/earth/EarthLook';
import { prepareStudioLight } from './render/SpacecraftLook';
import { TourPlayer, type SurfacePin, type TourOverrides } from './core/TourPlayer';
import type { MissionPlan } from './astro/mission';

import { REACH_DESTINATION_JUMP_STOPS } from './reach/ReachVoyageDirector';
import { reachAstronomicalPilotRoute } from './reach/ReachPilotRoute';
import { reachDevelopmentJourneyKey } from './reach/ReachNavigation';
import { REACH_CONSOLIDATED_CATALOGUE, REACH_EXTENDED_CATALOGUE, reachConsolidatedDistanceRows, reachExtendedDistanceRows } from './reach/ReachExtendedCatalogue';
import { ReachSolarEphemeris, reachUtcMsToJdTdb, type ReachSolarData } from './reach/ReachSolarEphemeris';
import acceptedSolarData from './reach/ReachSolarEphemerisData.json';
import batch2Ephemeris from './reach/ReachV18Batch2Ephemeris.json';
import batch3Ephemeris from './reach/ReachV18Batch3Ephemeris.json';
import { REACH_V18_BATCH3 } from './reach/ReachV18Batch3Flag';
import { ReachKernelEphemeris } from './reach/ReachKernelEphemeris';

const IDENTITY = new Matrix3();
/** Flight time of a tour cue's hop (overview and back): quick, so the demo fits in one sentence */
const TOUR_HOP_S = 1.6;
/** auto-orbit speed (rad/s) of the opening backdrop */
const BACKDROP_ORBIT = 0.03;
const reachParams = new URLSearchParams(window.location.search);
const REACH_MODE = reachParams.get('reach') === '1';
const LOCAL_171 = import.meta.env.VITE_REACH_LOCAL_171 === '1' && REACH_MODE
  && window.location.hostname === 'reach.example' && !reachParams.has('reachPreview');
const REACH_ASTRONOMICAL_PILOT = REACH_MODE
  && import.meta.env.VITE_REACH_ASTRONOMICAL_PILOT === '1'
  && window.location.hostname === 'reach-astronomy.example'
  && reachParams.get('reachAstronomicalPilot') === '1';
if (reachParams.has('reachAstronomicalPilot') && !REACH_ASTRONOMICAL_PILOT)
  throw new Error('Astronomical pilot requires the isolated development host and bundle');
const REACH_LONG_EPHEMERIS = LOCAL_171 || (import.meta.env.VITE_REACH_LONG_EPHEMERIS === '1' && REACH_ASTRONOMICAL_PILOT);
const REACH_AUDIT02_DH = REACH_LONG_EPHEMERIS && import.meta.env.VITE_REACH_AUDIT02_DH === '1';
const reachTimingProfile = reachParams.get('reachTimingProfile');
const reachTimingMode = reachParams.get('reachTimingMode') ?? 'screensaver';
const reachTimingArrival = reachParams.get('reachTimingArrival') === '1';
if ((reachTimingProfile !== null || reachParams.has('reachTimingMode') || reachTimingArrival)
  && (!REACH_AUDIT02_DH || !reachTimingProfile || (reachTimingMode !== 'screensaver' && reachTimingMode !== 'game')))
  throw new Error('Timing selection requires the isolated D-H host, bundle, and a supported mode');
// Stage 03 development review. `reachRecipeChannel=candidate` starts new authored visits on the pilot
// candidate revisions; `reachEndpointReview=<recipe@rev,...>` adds synthetic endpoint approvals, which
// are honored only on the separate review route and its own checkpoint key. Neither is available
// outside the isolated D-H timing host, and neither changes how a saved visit restores.
const reachRecipeChannel = reachParams.get('reachRecipeChannel') ?? 'accepted';
const reachEndpointReview = reachParams.get('reachEndpointReview');
if ((reachParams.has('reachRecipeChannel') || reachEndpointReview !== null)
  && (!REACH_AUDIT02_DH || !reachTimingProfile || reachTimingMode !== 'screensaver'
    || !(RECIPE_CHANNELS as readonly string[]).includes(reachRecipeChannel)
    || (reachEndpointReview !== null && !/^[a-z0-9:-]+@[1-9]\d*(,[a-z0-9:-]+@[1-9]\d*)*$/.test(reachEndpointReview))))
  throw new Error('Recipe review requires the isolated D-H timing host in screensaver mode');
if (reachEndpointReview !== null) enableSyntheticEndpointReview(reachEndpointReview.split(','));
// Stage 04A-R isolated candidate: `reachInitialReadiness=1` also waits, at startup only, for the restored
// scene's essential visible resources (REACH_INITIAL_READINESS_MS). Enabled for local V17.1.
const REACH_INITIAL_READINESS = LOCAL_171 || reachParams.get('reachInitialReadiness') === '1';
if (REACH_INITIAL_READINESS && !LOCAL_171 && (!REACH_AUDIT02_DH || !reachTimingProfile || reachTimingMode !== 'screensaver'))
  throw new Error('The initial readiness candidate requires the isolated D-H timing host in screensaver mode');
const reachSolarData = !REACH_V18_BATCH2 ? acceptedSolarData
  : { ...acceptedSolarData, targets: { ...acceptedSolarData.targets, ...batch2Ephemeris.targets, ...(REACH_V18_BATCH3 ? batch3Ephemeris.targets : {}) } };
let solarEphemeris = (import.meta.env.VITE_REACH_SOLAR_EPHEMERIS === '1'
  || import.meta.env.VITE_REACH_LONG_EPHEMERIS === '1') && REACH_ASTRONOMICAL_PILOT
  ? new ReachSolarEphemeris(reachSolarData as ReachSolarData) : undefined;
const reachTestPreview = reachParams.get('reachPreview');
const pilotToken = reachParams.get('reachAstronomicalToken');
// The unmodified host accepts tokens 0-249, so an isolated V18 review names its stop by recipe instead.
const batchReview = V18_STOPS.find(stop => reachEndpointReview === stop.id + '@1');
const pilotDestination = pilotToken !== null && /^\d+$/.test(pilotToken)
  ? batchReview ?? REACH_DESTINATION_JUMP_STOPS[Number(pilotToken)] : undefined;
const pilotReviewRecipe = REACH_AUDIT02_DH && reachEndpointReview && pilotDestination
  ? selectRecipe(pilotDestination.id, reachRecipeChannel as RecipeChannel) : undefined;
if (reachTimingArrival && reachEndpointReview !== null
  && (!pilotReviewRecipe || reachEndpointReview !== recipeKey(pilotReviewRecipe)))
  throw new Error('The review revision must match the selected destination and channel');
// Authored review can use the D-H route's existing compatibility geometry for an uncalibrated stop.
if (pilotToken !== null && (!REACH_ASTRONOMICAL_PILOT || !pilotDestination
  || !((REACH_LONG_EPHEMERIS ? REACH_CONSOLIDATED_CATALOGUE : REACH_EXTENDED_CATALOGUE).has(pilotDestination.id)
    || solarEphemeris?.has(reachNavigationAnchorId(pilotDestination.id))
    || (pilotReviewRecipe && reachEndpointReview === recipeKey(pilotReviewRecipe)))))
  throw new Error('Select a calibrated destination token');
const reachTurnaroundTest = reachTestPreview !== null && REACH_V14_TURNAROUND_REVIEWS.has(reachTestPreview);
// The staged Windows launcher uses the production bundle and a fresh profile.
const stagedNumericJump = reachParams.get('reachStagedJump') === String(REACH_PRODUCTION_ROUTE.version)
  && (reachTestPreview === 'destination-jump' || (reachTestPreview === 'destination-queue'
    && /^\d+(,\d+)*$/.test(reachParams.get('reachTestQueue') ?? '')));
const REACH_DESTINATION_TEST = REACH_MODE
  && (import.meta.env.DEV || import.meta.env.VITE_REACH_DEV_TEST === '1' || stagedNumericJump)
  && (reachTestPreview === 'pluto-to-sgra' || reachTestPreview === 'destination-jump'
    || reachTestPreview === 'destination-queue' || reachTurnaroundTest)
  && reachParams.get('reachTestStart') === 'departure';
if (REACH_MODE && reachParams.has('reachTestStart')
  && !REACH_DESTINATION_TEST) throw new Error('This bundle does not enable the requested destination test');
const reachTestNumber = (name: string): number => {
  const raw = reachParams.get(name);
  return raw !== null && /^\d+$/.test(raw) ? Number(raw) : NaN;
};
const REACH_TEST_CRUISE_SECONDS = reachTestPreview === 'destination-jump' || reachTestPreview === 'destination-queue' || reachTurnaroundTest
  ? reachTestNumber('reachTestCruise') : 8;
if (REACH_DESTINATION_TEST && (!Number.isInteger(REACH_TEST_CRUISE_SECONDS)
  || REACH_TEST_CRUISE_SECONDS < 2 || REACH_TEST_CRUISE_SECONDS > 120))
  throw new Error('Destination test cruise duration must be 2 to 120 seconds');
const REACH_FLICKER = import.meta.env.DEV && REACH_MODE
  && new URLSearchParams(window.location.search).get('reachFlicker') === '1';
const REACH_PILOT = import.meta.env.DEV && REACH_MODE
  && new URLSearchParams(window.location.search).get('reachPilot') === 'proxima';
const REACH_PREVIEW_ID = (import.meta.env.DEV || REACH_DESTINATION_TEST) && REACH_MODE
  ? new URLSearchParams(window.location.search).get('reachPreview') : null;
const REACH_INSPECT_ID = import.meta.env.DEV && REACH_MODE
  ? new URLSearchParams(window.location.search).get('reachInspect') : null;
const REACH_INSPECT_FIXTURES = new Set([
  'voyager-proxima', 'proxima-alpha', 'alpha-establish', 'alpha-cross',
  'alpha-a', 'alpha-b', 'alpha-final', 'alpha-inbound', 'vega-turn', 'earth-return',
]);
if (REACH_INSPECT_ID && !REACH_INSPECT_FIXTURES.has(REACH_INSPECT_ID))
  throw new Error(`Unknown Reach inspection checkpoint: ${REACH_INSPECT_ID}`);
const REACH_PREVIEW_ROUTE = REACH_DESTINATION_TEST && reachTestPreview === 'destination-jump'
  ? reachDestinationTestRoute(reachTestNumber('reachTestFrom'), reachTestNumber('reachTestTo'))
  : REACH_DESTINATION_TEST && reachTestPreview === 'destination-queue'
    ? reachDestinationQueueRoute(reachTestNumber('reachTestFrom'),
      reachParams.has('reachTestQueue') ? reachParams.get('reachTestQueue')!.split(',') : [])
  : REACH_PREVIEW_ID ? reachPreviewRoute(REACH_PREVIEW_ID) : null;
if (REACH_PREVIEW_ID && !REACH_PREVIEW_ROUTE)
  throw new Error(REACH_DESTINATION_TEST ? 'Invalid or unsupported destination test route'
    : `Unknown Reach preview stop: ${REACH_PREVIEW_ID}`);
const REACH_ROUND_TRIP_PREVIEW = REACH_PREVIEW_ROUTE?.id === 'preview:woh-tarantula';
const REACH_ALPHA_PREVIEW = REACH_PREVIEW_ROUTE?.id === 'preview:alpha-centauri';
const REACH_SGRA_PREVIEW = REACH_PREVIEW_ROUTE?.id === 'preview:sgra';
const REACH_PREVIEW_STAR_ID = REACH_PREVIEW_ROUTE?.stops[1]?.ref?.kind === 'star'
  ? REACH_PREVIEW_ROUTE.stops[1].ref.starId : null;
const REACH_STAR_ENCOUNTER_ID = REACH_ALPHA_PREVIEW ? ALPHA_SYSTEM_ID
  : REACH_PREVIEW_ROUTE ? REACH_PREVIEW_STAR_ID
  : (REACH_PILOT ? 'c64548' : null);
const REACH_TRACE = REACH_STAR_ENCOUNTER_ID === 'c64548'
  && new URLSearchParams(window.location.search).get('reachTrace') === '1';
const REACH_TRACE_FRESH = REACH_TRACE && new URLSearchParams(window.location.search).get('reachFresh') === '1';
const REACH_NO_CORONA_BLEND = REACH_STAR_ENCOUNTER_ID !== null
  && new URLSearchParams(window.location.search).get('reachNoCoronaBlend') === '1';
const REACH_NO_PLANET_MESHES = REACH_STAR_ENCOUNTER_ID !== null
  && new URLSearchParams(window.location.search).get('reachNoPlanetMeshes') === '1';
const REACH_SHOW_PLANET_MESHES = REACH_STAR_ENCOUNTER_ID !== null
  && new URLSearchParams(window.location.search).get('reachShowPlanetMeshes') === '1';
const REACH_HIDE_ENCOUNTER_PLANETS = REACH_STAR_ENCOUNTER_ID !== null
  && (!REACH_SHOW_PLANET_MESHES || REACH_NO_PLANET_MESHES);
if (REACH_TRACE) (window as Window & { __reachArrivalTrace?: boolean }).__reachArrivalTrace = true;
const REACH_SURFACE_PREVIEW = import.meta.env.DEV && REACH_MODE
  && new URLSearchParams(window.location.search).get('reachSurface') === 'perseverance';
if (REACH_SURFACE_PREVIEW && (new URLSearchParams(window.location.search).get('panorama') === '1'
  || (window as Window & { __reachPanorama?: unknown }).__reachPanorama))
  throw new Error('Perseverance surface preview requires a standalone development browser');
const REACH_ROUTE = REACH_PREVIEW_ROUTE ?? (REACH_PILOT ? REACH_PROXIMA_PILOT : REACH_PRODUCTION_ROUTE);
/** Upper bound on waiting for startup program preparation before the first frame. */
const REACH_STARTUP_PREPARATION_MS = 2500;
/**
 * Stage 04A-R candidate: upper bound on the whole initial wait when the restored scene's essential
 * resources (an irregular nucleus, a lensing program) are included. At the bound the first frame starts
 * anyway and the resources arrive as they do today.
 */
const REACH_INITIAL_READINESS_MS = 8000;
const REACH_SPATIAL_ENCOUNTERS = REACH_MODE && REACH_ROUTE.stops.some(stop => stop.developerEncounter);
const REACH_SPATIAL_LANDMARKS = REACH_SPATIAL_ENCOUNTERS
  ? [...REACH_STAGE1_LANDMARKS, ...REACH_STAGE2_LANDMARKS, ...REACH_STAGE3_LANDMARKS,
    ...REACH_V12_STAGE1_LANDMARKS, ...REACH_V12_STAGE2_LANDMARKS, ...REACH_V12_STAGE3_LANDMARKS,
    ...REACH_V12_STAGE4_LANDMARKS, ...REACH_V13_STAGE1_LANDMARKS, ...REACH_V13_STAGE2_LANDMARKS,
    ...REACH_V13_STAGE3_LANDMARKS, ...REACH_V13_STAGE4_LANDMARKS, ...REACH_V14_STAGE1_LANDMARKS,
    ...REACH_V14_STAGE2_LANDMARKS, ...REACH_V14_STAGE3_LANDMARKS, ...REACH_V14_STAGE4_LANDMARKS,
    ...REACH_V15_LANDMARKS, ...REACH_V16_LANDMARKS, ...REACH_V16_STAGE2_LANDMARKS, ...REACH_V16_STAGE3_LANDMARKS, ...REACH_V16_STAGE4_LANDMARKS, ...REACH_V17_LANDMARKS]
    .filter(landmark => REACH_ROUTE.stops.some(stop => stop.id === landmark.id)) : [];
// Arrokoth and 67P are permanent catalogue records. They turn only on routes that visit them.
const REACH_ROUTE_BODIES = REACH_V17_BODIES.filter(body => REACH_ROUTE.stops.some(stop => stop.id === body.id));
const REACH_NGC1850 = REACH_ROUTE.stops.some(stop => stop.id === 'l-ngc1850');
const REACH_TIMING_MODE = REACH_PREVIEW_ROUTE ? 'preview'
  : import.meta.env.DEV && new URLSearchParams(window.location.search).get('timing') === 'test'
    ? 'test' : 'production';const _bodyToSun = new Vector3();
class App implements UIHost {
  readonly universe: Universe;
  readonly time = new TimeSystem();
  readonly settings: Settings = REACH_MODE ? { ...DEFAULT_SETTINGS } : loadSettings();
  readonly engine: Engine;
  readonly starPoints: StarPoints;
  readonly procPoints: ProcStarPoints;
  readonly galaxySprites: GalaxySprites;
  readonly farUniverse: FarUniverse;
  readonly farSprites: GalaxySprites[];
  readonly clouds = new Map<number, GalaxyCloud>();
  readonly bodies: BodyRenderer;
  readonly points: BodyPoints;
  readonly orbits: OrbitLines;
  readonly belts: Belts;
  readonly grid: SkyGrid;
  readonly overlay: Overlay;
  readonly input: Input;
  readonly camera: CameraController;
  readonly reach: ReachVoyageDirector | null;
  private readonly surfacePreview: PerseveranceSurfacePreview | null;
  private readonly reachCountdown: ReachCountdownOverlay | null;
  private readonly reachOdometer: ReachOdometerOverlay | null;
  private reachTestStatus: HTMLDivElement | null = null;
  private reachQueueError: string | null = null;
  private lastReachTestStatus = 0;
  private readonly encounterImage: ReachEncounterImageView | null;
  private readonly developerEncounterView: ReachDeveloperEncounterView | null;
  private readonly surveyEncounterView: ReachSurveyEncounterView | null;
  private developerFrameSlot = -1;
  private readonly reachScale: ReachScaleComparison | null;
  private alphaMarkers: HTMLDivElement[] = [];
  private alphaDiagnostics: HTMLPreElement | null = null;
  private readonly panorama = REACH_MODE ? readReachPanorama() : null;
  private readonly projectionMode = REACH_MODE ? readReachDeveloperProjection(this.panorama) : 'rectilinear';
  private readonly panoramaSync = this.panorama ? new ReachPanoramaSync(this.panorama) : null;
  private lastPanoramaSequence = -1;
  private compositionShiftX = 0;
  private compositionInitialized = false;
  private readonly reachStore: ReachJourneyStore | null;
  private readonly reachPersistenceRoute: ReachRoute | null;
  private readonly reachCheckpointHasBody: ((id: string) => boolean) | null;
  private createReachStore(route: typeof REACH_ROUTE): ReachJourneyStore | null {
    return REACH_MODE && !REACH_FLICKER
    && this.projectionMode === 'rectilinear'
    && (!REACH_PREVIEW_ROUTE || REACH_ROUND_TRIP_PREVIEW) && !REACH_SURFACE_PREVIEW && !REACH_INSPECT_ID
    && this.panorama?.isPrimaryDisplay !== false
    ? new LocalStorageReachJourneyStore(REACH_ROUND_TRIP_PREVIEW
      ? 'the-reach:journey:preview-woh-tarantula:v1'
      : LOCAL_171 || REACH_ASTRONOMICAL_PILOT ? reachDevelopmentJourneyKey(route)
      : REACH_PILOT ? REACH_PROXIMA_PILOT_KEY : undefined) : null;
  }
  // Installed fullscreen host supplies a non-throwing observer only while armed.
  private readonly soak = REACH_MODE
    ? (window as Window & { __reachSoak?: (event: string, ...args: unknown[]) => void }).__reachSoak
    : undefined;
  private lastReachSave = performance.now();
  cosmicFinaleRef: CosmicScaleFinaleHandle | null = null;
  setCosmicFinaleRef(value: CosmicScaleFinaleHandle | null): void { this.cosmicFinaleRef = value; }
  private reachCheckpointWritable = true;
  private reachFinaleDurations: { outward: number; observation: number; back: number } | undefined;
  private readonly arrivalTrace = REACH_TRACE
    ? new ReachArrivalTrace(REACH_NO_CORONA_BLEND, REACH_HIDE_ENCOUNTER_PLANETS) : null;
  private planetPreparation: AbortController | null = null;
  private readonly duplicateCatalogueStars = new Map<string, number>();
  readonly ui: UI;
  selected: CelestialBody | null = null;
  selectedStar: StarId | null = null;
  selectedGalaxy: number | null = null;
  /** selected deep-sky landmark (index into universe.landmarks) when nothing else is selected */
  selectedLandmark: number | null = null;
  readonly landmarkSprites: LandmarkSprites;
  readonly nebulaClouds: NebulaClouds;
  readonly missions: Missions;
  readonly trajectories: TrajectoryLines;
  readonly tours: TourPlayer;
  /** render settings forced by the running tour (empty when none) */
  private tourOverrides: TourOverrides = {};
  /** labelled surface feature the overlay points at (tours) */
  private surfacePin: SurfacePin | null = null;
  private readonly pinScreen = { dir: new Vector3(), label: '', alpha: 1, visible: false };
  /** tour size comparison: a true-scale stand-in of `ref` kept at the screen-right of `beside` */
  private ghost: { body: CelestialBody; ref: CelestialBody; beside: CelestialBody; alpha: number; leaving: boolean } | null = null;
  private pulse: LightPulse | null = null;
  /** camera offset from the followed vehicle, kept across frame switches */
  private readonly followOffset = new Vector3();
  private followOffsetValid = false;
  uiVisible = true;
  private wantScreenshot = false;
  private last = performance.now();
  private readonly camPosTmp = new Vector3();
  private readonly camPc = new Vector3();
  private readonly camForward = new Vector3();
  private readonly sunColor = new Vector3(1, 1, 1);
  private starLuminosity = 1;
  private reachInfoSide: ReachInfoSide | null = null;
  private frameCheckAcc = 0;
  /** Route stops whose system holds a black hole: the lensing program is prepared on the way there. */
  private lensingStopsCache: ReadonlySet<string> | null = null;
  private stellarProgramsRequested = false;
  private stellarPhotosphereHost: StellarPhotosphereHost | null = null;
  /** Stage 03D: Saturn's reconstructed rings and the A-ring traversal (integration candidate only). */
  private saturnRings: ReachV18SaturnRingsView | null = null;
  /** System whose stellar measured override is set for an integrated photosphere visit. */
  private stellarMeasuredSystem: string | null = null;
  /** Integration diagnostics: frames actually rendered and the state they were rendered with. */
  private integrationFrames = 0;
  private readonly integrationTrace: { destinationId: string | null; phase: string | null; recipe: string | null } =
    { destinationId: null, phase: null, recipe: null };
  /** Frames an eligible lensing pass waited for its program (readiness diagnostics only). */
  private lensingDeferred = 0;
  private readonly sgraFrameIntervals: number[] = [];
  private sgraDiagnostics: HTMLPreElement | null = null;
  private sgraLastDiagnostic = 0;
  private galaxyCheckAcc = 1;
  private galaxyBoost = 0;
  private readonly maxPointPx: number;
  private readonly starSel: StarSelectionScreen = { name: '', dir: new Vector3() };

  constructor(catalog: StarCatalog, diagnosticJourney: ReachJourneyState | null = null,
    timingDevelopment?: ReachTimingDevelopment) {
    // Catalogue points that duplicate an authored source (V16 visual integrity). Suppress them
    // on any route that visits the encounter, production included, while its cue is shown.
    const catalogueCues = [
      ['l-v16-mira', 10826], ['l-v16-red-rectangle', 30089], ['l-v16-r-aquarii', 117054], ['l-v12-ngc404', 5447],
    ] as const;
    for (const [id, hip] of catalogueCues) {
      if (!REACH_ROUTE.stops.some(stop => stop.id === id)) continue;
      const index = catalog.hips.indexOf(hip);
      if (index >= 0) this.duplicateCatalogueStars.set(id, index);
    }
    this.reachPersistenceRoute = null;
    this.reachCheckpointHasBody = null;
    if (this.arrivalTrace) {
      (window as Window & { __reachArrivalReport?: () => string }).__reachArrivalReport =
        () => this.arrivalTrace!.report();
    }
    const sceneCanvas = document.getElementById('scene') as HTMLCanvasElement;
    const overlayCanvas = document.getElementById('overlay') as HTMLCanvasElement;
    if (this.arrivalTrace) {
      sceneCanvas.addEventListener('webglcontextlost', () => this.arrivalTrace!.event('webgl-context-lost'));
      sceneCanvas.addEventListener('webglcontextrestored', () => this.arrivalTrace!.event('webgl-context-restored'));
    }
    this.engine = new Engine(sceneCanvas,
      this.projectionMode === 'cylindrical' ? this.panorama! : undefined);
    if (REACH_V18_SUCCESSOR_RUNTIME) this.stellarPhotosphereHost = new StellarPhotosphereHost(this.engine);
    if (REACH_V18_INTEGRATION_SATURN) this.saturnRings = new ReachV18SaturnRingsView(this.engine);
    initializeSpacecraftModelLoader(this.engine.renderer, REACH_MODE);
    if (this.panorama && this.projectionMode === 'rectilinear') this.engine.setPanorama(this.panorama);
    const scene = this.engine.scene;
    const gl = this.engine.renderer.getContext();
    const range = gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE) as Float32Array | number[];
    this.maxPointPx = Math.max(32, Math.min(256, (range?.[1] ?? 64) / this.engine.pixelRatio));

    this.universe = new Universe(catalog,
      REACH_MODE ? createAlphaCentauriPreviewSystem(catalog) : null,
      REACH_MODE && REACH_ROUTE.stops.some(stop => stop.id === 'galaxy:' + CARTWHEEL_GALAXY_ID),
      REACH_MODE && REACH_ROUTE.stops.some(stop =>
        stop.id === 'galaxy:' + QUINTET_GALAXY_ID || stop.id === 'galaxy:' + HORSESHOE_GALAXY_ID), REACH_SPATIAL_LANDMARKS);
    const baseRoute = LOCAL_171 || REACH_ASTRONOMICAL_PILOT || REACH_COSMIC_SCALE_FINALE
      ? reachAstronomicalPilotRoute(this.universe, LOCAL_171 || REACH_AUDIT02_DH ? 'D-H'
        : REACH_LONG_EPHEMERIS ? '4G' : solarEphemeris ? '4F' : '4E', solarEphemeris)
      : REACH_ROUTE;
    const route = LOCAL_171 || REACH_COSMIC_SCALE_FINALE ? { ...baseRoute, id: REACH_LOCAL_ROUTE_ID } : reachTimingProfile ? { ...baseRoute,
      id: reachTimingMode === 'game' ? REACH_GAME_TIMING_ROUTE_ID
        : reachEndpointReview !== null ? REACH_TIMING_REVIEW_ROUTE_ID : REACH_TIMING_ROUTE_ID } : baseRoute;
    // Register preferred endpoints before validating a restored observation dwell.
    const localTimer = (LOCAL_171 || REACH_COSMIC_SCALE_FINALE) && this.panorama?.isPrimaryDisplay !== false
      ? localProductionTiming() : undefined;
    this.reachStore = this.createReachStore(route);
    const hasCheckpointBody = reachCheckpointHasBody(this.universe, route.stops);
    this.reachCheckpointHasBody = this.reachStore ? hasCheckpointBody : null;
    this.reachPersistenceRoute = this.reachStore ? route : null;
    let savedJourney = REACH_PREVIEW_ROUTE || REACH_SURFACE_PREVIEW || REACH_ASTRONOMICAL_PILOT ? null : diagnosticJourney;
    if (this.reachStore) {
      primeUniverseForReachCheckpoint(this.universe, this.reachStore.read(), this.time.t);
      this.reachFinaleDurations = localTimer?.cosmicScaleFinale()?.durations;
      const stored = inspectReachJourneyStore(this.reachStore, route, hasCheckpointBody, this.reachFinaleDurations);
      if (!savedJourney && !REACH_TRACE_FRESH) savedJourney = stored.state;
      this.reachCheckpointWritable = stored.canWrite;
      this.soak?.('restore', savedJourney, stored.canWrite, route.stops);
      if (!stored.canWrite) {
        console.warn('Reach checkpoint was not replaced because it could not be restored');
        if (this.reachStore instanceof LocalStorageReachJourneyStore) preserveRejectedReachCheckpoint(this.reachStore);
      }
    }
    if (savedJourney) {
      this.time.setRate(savedJourney.simulation.rate);
      this.time.jd = savedJourney.simulation.jd;
      if (savedJourney.frame.starId !== this.universe.current.starId)
        this.universe.switchTo(savedJourney.frame.starId, this.time.jd, this.time.t);
    } else if (REACH_ROUND_TRIP_PREVIEW || REACH_SGRA_PREVIEW || REACH_DESTINATION_TEST) {
      this.universe.switchTo(destinationSystem(REACH_ROUTE.stops[0]), this.time.jd, this.time.t);
    }
    // Evaluate once so orbital elements exist before building renderers
    this.universe.update(this.time.jd, this.time.t);
    if (REACH_SURFACE_PREVIEW) {
      const mars = this.universe.get('mars');
      const rover = this.universe.get('perseverance');
      if (!mars || !rover) throw new Error('Perseverance surface preview catalogue is incomplete');
      const daylightJd = marsPreviewDaylightJd(this.time.jd, mars.displayRotationHours, (jd) => {
        this.universe.update(jd, (jd - J2000_JD) * DAY_S);
        return new Vector3().subVectors(rover.position, mars.position).normalize()
          .dot(new Vector3().subVectors(this.universe.star.position, mars.position).normalize());
      });
      this.time.jd = daylightJd;
      this.universe.update(this.time.jd, this.time.t);
    }

    this.galaxySprites = new GalaxySprites(this.universe.galaxies, scene, this.maxPointPx,
      0, this.projectionMode === 'cylindrical');
    const photos = REACH_MODE && REACH_NGC1850
      ? { ...LANDMARK_IMAGES, 'l-ngc1850': NGC1850_IMAGE } : LANDMARK_IMAGES;
    this.developerEncounterView = REACH_SPATIAL_ENCOUNTERS ? new ReachDeveloperEncounterView(scene, this.engine) : null;
    if (this.developerEncounterView)
      window.addEventListener('pagehide', () => this.developerEncounterView!.dispose(), { once: true });
    this.surveyEncounterView = REACH_SPATIAL_ENCOUNTERS && REACH_V18_SUCCESSOR_RUNTIME
      ? new ReachSurveyEncounterView(scene, this.engine) : null;
    if (this.surveyEncounterView)
      window.addEventListener('pagehide', () => this.surveyEncounterView!.dispose(), { once: true });
    this.landmarkSprites = new LandmarkSprites(this.universe.landmarks, scene, photos);
    this.nebulaClouds = new NebulaClouds(this.universe.landmarks, scene, this.maxPointPx, photos);
    this.encounterImage = REACH_MODE && REACH_ROUTE.stops.some(stop => stop.encounterImage)
      ? new ReachEncounterImageView(scene) : null;
    if (this.encounterImage)
      window.addEventListener('pagehide', () => this.encounterImage!.dispose(), { once: true });
    this.nebulaClouds.onReady = () => this.landmarkSprites.setCloudHandover(true);
    this.farUniverse = new FarUniverse();
    this.farSprites = this.farUniverse.tiers.map((t) => {
      const s = new GalaxySprites(t, scene, this.maxPointPx, t.spec.boostMag,
        this.projectionMode === 'cylindrical');
      s.setFade(0);
      return s;
    });
    this.starPoints = new StarPoints(catalog, scene);
    this.procPoints = new ProcStarPoints(this.universe.procStars, scene);
    this.grid = new SkyGrid(scene);
    this.belts = new Belts(scene);
    this.orbits = new OrbitLines(scene);
    this.bodies = new BodyRenderer(scene, this.engine.renderer.capabilities.getMaxAnisotropy(),
      REACH_MODE ? readReachVisualAssets() : undefined, this.engine);
    this.points = new BodyPoints(scene);
    this.overlay = new Overlay(overlayCanvas);
    this.reachScale = scalePreviewEnabled(import.meta.env.DEV, REACH_MODE, REACH_PREVIEW_ID,
      new URLSearchParams(window.location.search).get('reachScale'), this.panorama?.isPrimaryDisplay !== false)
      ? new ReachScaleComparison(overlayCanvas) : null;
    this.input = new Input(sceneCanvas, !REACH_MODE);
    this.camera = new CameraController(this.universe);
    this.trajectories = new TrajectoryLines(scene);
    this.missions = new Missions(this.universe, {
      spawned: (m, b) => this.onMissionSpawned(m, b),
      despawned: (m, b) => this.onMissionDespawned(m, b),
      frameSwitch: (m, systemId) => this.onMissionFrameSwitch(m, systemId),
      arrived: (m) => this.onMissionArrived(m),
    });
    this.tours = new TourPlayer(this);
    this.tours.onEnd = (why) => {
      this.ui.showToast(why === 'finished' ? _('Tur tamamlandı') : _('Tur bitirildi'), 2400);
      // a finished tour hands back to the circling backdrop; an interrupted one leaves the
      // camera where the visitor sent it
      if (why === 'finished') this.showBackdrop(true);
    };
    this.ui = new UI(this, !REACH_MODE);

    this.loadSystemRenderables(this.universe.current);
    this.universe.onSystemChange((sys) => this.loadSystemRenderables(sys));

    this.resizeOverlay();
    window.addEventListener('resize', () => this.resizeOverlay());
    window.visualViewport?.addEventListener('resize', () => { this.engine.resize(); this.resizeOverlay(); });

    // Opening view: the planetary system as a slowly circling backdrop until the visitor picks a
    // destination (and again after a tour has finished)
    if (REACH_SURFACE_PREVIEW) {
      const mars = this.universe.get('mars');
      const rover = this.universe.get('perseverance');
      if (!mars || !rover) throw new Error('Perseverance surface preview catalogue is incomplete');
      this.surfacePreview = new PerseveranceSurfacePreview(mars, rover, this.camera, scene);
      this.reach = null;
      this.reachCountdown = null;
      this.reachOdometer = null;
      this.uiVisible = false;
      Object.defineProperty(window, '__reachSurfacePreviewStatus', {
        value: () => this.surfacePreview!.status, configurable: false,
      });
    } else if (REACH_MODE && this.panorama?.isPrimaryDisplay === false) {
      this.surfacePreview = null;
      this.reach = null;
      this.reachCountdown = null;
      this.reachOdometer = null;
      this.uiVisible = false;
    } else if (REACH_MODE) {
      this.surfacePreview = null;
      this.ui.enableReachInfo();
      if (localTimer) {
        const config = (window as Window & { __reachLocalTiming?: string }).__reachLocalTiming;
        if (config) {
          try {
            localTimer.replace(typeof config === 'string' ? config : JSON.stringify(config));
            Object.defineProperty(window, '__reachPlannerTimingStatus', {
              value: () => ({
                revision: localTimer.revision,
                profileId: localTimer.profileId,
                recipeChannel: localTimer.recipeChannel,
              }),
              configurable: false,
            });
          } catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            console.error('Invalid local timing configuration.', error);
            if (REACH_V18_INTEGRATION_CANDIDATE) throw new Error('Integration planner timing bundle rejected: ' + message);
            console.warn('Using packaged timing defaults.');
          }
        }
      }
      this.reach = new ReachVoyageDirector(this.universe, this.camera, this.time,
        new ReachTiming(REACH_TIMING_MODE, Math.random,
          REACH_DESTINATION_TEST ? REACH_TEST_CRUISE_SECONDS : undefined),
        savedJourney, () => this.checkpointReach(), route,
        this.engine.camera.fov * Math.PI / 180, localTimer ?? timingDevelopment?.timing);
      if (pilotDestination && !savedJourney && this.reachCheckpointWritable
        && this.panorama?.isPrimaryDisplay !== false) {
        this.reach.startAstronomicalApproach(pilotDestination.id,
          reachParams.get('reachAstronomicalDirection') === 'inbound' ? 'inbound' : 'outbound');
      }
      if (timingDevelopment) {
        Object.defineProperty(window, '__reachTiming', { value: Object.freeze({
          inspect: () => ({ ...timingDevelopment.status, phase: this.reach!.capture().phase,
            savedTiming: this.reach!.capture().timing, resolved: this.reach!.resolvedTiming,
            recipe: this.reach!.activeRecipeKey, observationTurn: this.reach!.encounterObservationTurn,
            observationSegment: this.reach!.observationSegment, encounterSubject: this.reach!.encounterSubject, hud: document.getElementById('reach-countdown')?.textContent ?? null,
            route: route.id }),
          reload: () => timingDevelopment.reload(),
          seekNext: () => this.seekReachTimingBoundary(),
          seek: (seconds: number) => this.seekReachTiming(seconds),
          // Development review: freeze the simulation and voyage clocks between seeks for still captures.
          hold: (on: boolean) => { this.time.paused = on === true; return this.time.paused; },
        }) });
        if (reachTimingArrival && pilotDestination && !savedJourney && this.reachCheckpointWritable) {
          this.seekReachTimingBoundary();
          this.seekReachTimingBoundary();
        }
      }
      if (REACH_DESTINATION_TEST) {
        if (!savedJourney) this.reach.startDeveloperDeparture();
        this.reachTestStatus = document.createElement('div');
        this.reachTestStatus.style.cssText = 'position:fixed;left:16px;top:16px;z-index:1000;' +
          'padding:8px 12px;color:white;background:#000b;font:14px monospace;pointer-events:none';
        document.body.appendChild(this.reachTestStatus);
      }
      // Never present a replacement voyage as the owner's own journey.
      if (this.reachStore && !this.reachCheckpointWritable) {
        const notice = document.createElement('div');
        notice.id = 'reach-restore-notice';
        notice.setAttribute('role', 'status');
        notice.style.cssText = 'position:fixed;left:50%;top:12%;transform:translateX(-50%);z-index:1000;max-width:420px;padding:10px 14px;'
          + 'border-radius:6px;color:#f3ead2;background:#000b;font:14px/1.45 system-ui,sans-serif;pointer-events:none';
        notice.textContent = 'Your saved journey could not be opened. It has been kept unchanged. '
          + 'This is a temporary voyage and will not be saved.';
        document.body.appendChild(notice);
      }
      const countdown = readCountdownContract(true);
      this.reachCountdown = countdown ? new ReachCountdownOverlay(this.reach,
        REACH_ALPHA_PREVIEW ? 'top-centre' : countdown.position) : null;
      const odometer = readOdometerContract(true);
      this.reachOdometer = odometer ? new ReachOdometerOverlay(this.reach,
        REACH_ALPHA_PREVIEW ? 'top-centre' : odometer.position) : null;
      this.reachCountdown?.update(performance.now());
      this.reachOdometer?.update(performance.now());
      if (REACH_SGRA_PREVIEW) {
        this.sgraDiagnostics = document.createElement('pre');
        this.sgraDiagnostics.id = 'reach-sgra-diagnostics';
        this.sgraDiagnostics.hidden = true;
        document.body.appendChild(this.sgraDiagnostics);
      }
      if (REACH_ALPHA_PREVIEW) {
        Object.defineProperty(window, '__reachAlphaStatus', {
          value: () => this.alphaPreviewStatus(), configurable: false,
        });
        this.alphaDiagnostics = document.createElement('pre');
        this.alphaDiagnostics.id = 'reach-alpha-diagnostics';
        this.alphaDiagnostics.hidden = true;
        document.body.appendChild(this.alphaDiagnostics);
      }
      this.uiVisible = false;
      window.addEventListener('pagehide', () => this.checkpointReach());
      document.addEventListener('visibilitychange', () => {
        this.arrivalTrace?.event(`visibility:${document.visibilityState}`);
        if (document.hidden) this.checkpointReach();
      });
      this.checkpointReach();
      if (REACH_COSMIC_SCALE_FINALE && this.reach) Object.defineProperty(window, '__reachFinaleIntegrationStatus', {
        value: () => ({
          routeId: route.id,
          itineraryStopCount: this.reach!.itineraryStopCount,
          productionSuccessor: REACH_V18_PRODUCTION_SUCCESSOR,
          cosmicScaleFinaleEnabled: localTimer?.cosmicScaleFinale()?.enabled ?? false,
          simulationPaused: this.time.paused,
          cosmicSkipOnAssetFailure: this.reach!.cosmicScaleAssetSkipEnabled,
          cosmicPresentationLinked: this.cosmicFinaleRef === this.reach!.cosmicScalePresentation,
          phase: this.reach!.capture().phase,
          cosmic: this.cosmicFinaleRef ? {
            error: this.cosmicFinaleRef.presentationError,
            ready: this.cosmicFinaleRef.presentationReady,
            covers: this.cosmicFinaleRef.covers,
            seconds: this.cosmicFinaleRef.seconds,
          } : (window as Window & { __reachCosmic?: { status: () => Record<string, unknown> } }).__reachCosmic?.status() ?? null,
        }),
        configurable: false,
      });
    } else {
      this.surfacePreview = null;
      this.reach = null;
      this.reachCountdown = null;
      this.reachOdometer = null;
      this.showBackdrop(false);
    }

    if (REACH_MODE && !REACH_SURFACE_PREVIEW) {
      for (const name of ['ALPHA A', 'ALPHA B']) {
        const marker = document.createElement('div');
        marker.className = 'reach-alpha-marker';
        marker.textContent = name;
        marker.hidden = true;
        document.body.appendChild(marker);
        this.alphaMarkers.push(marker);
      }
    }

    if (!REACH_MODE) {
      this.input.onClick = (x, y, dbl) => this.onClick(x, y, dbl);
      this.input.onKey = (code, e) => this.onKey(code, e);
      this.input.onLockChange = (locked) => this.onLockChange(locked);
      sceneCanvas.addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'mouse' || this.input.dragging || this.input.locked) { this.overlay.hoverId = null; return; }
        const b = this.overlay.pick(e.clientX, e.clientY, 16);
        this.overlay.hoverId = b?.id ?? null;
        sceneCanvas.style.cursor = b ? 'pointer' : 'default';
      });
    }

    // Galaxy-scale state for the first frame
    this.universe.toParsecs(this.camera.position, this.camPc);
    this.updateGalaxyScale(true);

    this.applySettings();
    if (this.panorama) Object.defineProperty(window, '__reachPanoramaStatus', {
      value: () => ({
        primary: this.panorama!.isPrimaryDisplay,
        sequence: this.panorama!.isPrimaryDisplay ? this.panoramaSync!.sentSequence : this.lastPanoramaSequence,
        countdown: document.getElementById('reach-countdown') !== null,
        viewport: [this.engine.width, this.engine.height],
        viewOffset: this.engine.camera.view,
        compositionShiftX: this.compositionShiftX,
        projection: this.engine.camera.projectionMatrix.elements,
        canvas: [this.engine.renderer.domElement.width, this.engine.renderer.domElement.height],
        drawingBuffer: (() => {
          const gl = this.engine.renderer.getContext();
          const box = gl.getParameter(gl.VIEWPORT) as Int32Array | number[];
          return {
            width: gl.drawingBufferWidth,
            height: gl.drawingBufferHeight,
            viewport: [box[0], box[1], box[2], box[3]],
            scissor: (() => {
              const s = gl.getParameter(gl.SCISSOR_BOX) as Int32Array | number[];
              return [s[0], s[1], s[2], s[3]];
            })(),
          };
        })(),
        contract: this.panorama,
        developerProjection: this.engine.cylindricalStatus,
      }),
      configurable: false,
    });
    if (REACH_V18_INTEGRATION_CANDIDATE) Object.defineProperty(window, '__reachIntegrationStatus', {
      // On demand only: reads live state, so it reports what is drawn rather than what was configured.
      value: () => {
        const starView = this.bodies.byId.get(this.universe.star.id);
        return {
          frames: this.integrationFrames,
          destinationId: this.integrationTrace.destinationId,
          phase: this.integrationTrace.phase,
          recipe: this.integrationTrace.recipe,
          starId: this.universe.current.starId,
          cameraPc: this.camPc.toArray().map(x => Math.round(x * 1e3) / 1e3),
          stellar: this.stellarPhotosphereHost ? {
            ...this.stellarPhotosphereHost.status,
            legacySurfaceVisible: starView?.surface?.visible ?? null,
            measuredSystem: this.stellarMeasuredSystem,
          } : null,
          survey: this.surveyEncounterView?.status ?? null,
          saturn: this.saturnRings?.status ?? null,
        };
      },
      configurable: false,
    });
    const start = (): void => {
      if (!REACH_FLICKER) requestAnimationFrame(this.frame);
      document.getElementById('loader')?.classList.add('done');
    };
    // Reach compiles the restored scene's programs in parallel before its first frame, at most
    // REACH_STARTUP_PREPARATION_MS, so the first frames are not frozen by synchronous links.
    // A restart beside an irregular body starts its shape worker before that wait, not after it.
    // A restart at an authored encounter compiles that encounter's layer programs in the same wait.
    if (this.reach && this.panorama?.isPrimaryDisplay !== false) {
      this.bodies.requestIrregular(this.reach.cameraTargetId);
      const restored = this.developerEncounterTarget(this.reach.cameraTargetId);
      if (REACH_MODE && !REACH_FLICKER && restored?.developerEncounter)
        this.developerEncounterView?.prepareUpcoming(restored.id, restored.developerEncounter, true);
    }
    if (REACH_MODE) prepareStudioLight(this.engine.renderer);
    const scenePrograms = REACH_MODE && !REACH_FLICKER ? this.engine.prepareScenePrograms() : null;
    const layerPrograms = this.developerEncounterView?.preparation;
    const essentials = this.initialSceneEssentials();
    // Earth's cloud and light maps upload during the same wait rather than at the first view of Earth.
    const earthMaps = REACH_MODE && readReachVisualAssets().mode !== 'procedural'
      ? prepareEarthMaps(this.engine.renderer) : null;
    const programs = scenePrograms ? Promise.all([scenePrograms, layerPrograms, earthMaps]) : null;
    // Essentials settle false when unavailable (disposed shape, failed or superseded lensing compile).
    const essentialsReady = essentials.length
      ? Promise.all(essentials.map(([, ready]) => ready)).then((settled) => settled.every(Boolean)) : null;
    const startup: Promise<unknown> | null = programs && essentialsReady ? Promise.all([programs, essentialsReady]) : programs;
    const bound = essentials.length ? REACH_INITIAL_READINESS_MS : REACH_STARTUP_PREPARATION_MS;
    if (essentials.length) {
      renderReadiness.mark('initial-scene', 'requested');
      renderReadiness.note('initial-scene', 'essentials', essentials.map(([name]) => name).join(','));
      renderReadiness.note('initial-scene', 'boundMs', bound);
    }
    if (!startup) start();
    else {
      const started = performance.now();
      renderReadiness.mark('startup-programs', 'requested');
      let begun = false;
      const begin = (reason: string, essentialsAvailable = false): void => {
        if (begun) return;
        begun = true;
        renderReadiness.mark('startup-programs', 'program-ready');
        renderReadiness.note('startup-programs', 'waitMs', performance.now() - started);
        renderReadiness.note('startup-programs', 'reason', reason);
        if (essentials.length) {
          // resource-ready only when every essential is actually drawable. A timeout, an error or an
          // unavailable essential releases the gate and is recorded by the reason note alone.
          const ready = reason === 'ready' && essentialsAvailable;
          if (ready) renderReadiness.mark('initial-scene', 'resource-ready');
          renderReadiness.note('initial-scene', 'reason', reason === 'ready' && !ready ? 'unavailable' : reason);
          renderReadiness.note('initial-scene', 'waitMs', performance.now() - started);
        }
        start();
      };
      const timer = window.setTimeout(() => begin('timeout'), bound);
      startup.then((settled) => {
        window.clearTimeout(timer);
        begin('ready', essentialsReady !== null && Array.isArray(settled) && settled[1] === true);
      }, () => { window.clearTimeout(timer); begin('error'); });
    }
  }

  /**
   * Stage 04A-R candidate (`reachInitialReadiness=1`, isolated timing host only): essential visible
   * resources of the restored scene that the first frame should wait for, bounded by
   * REACH_INITIAL_READINESS_MS. Only at application startup, only on the primary, and only at the
   * destination (not during cruise, whose subject is far away). Optional resources never block.
   * Nothing here advances or reads a voyage clock; the director starts with the first frame.
   */
  private initialSceneEssentials(): [string, Promise<boolean>][] {
    if (!REACH_INITIAL_READINESS || !this.reach || this.panorama?.isPrimaryDisplay === false
      || this.reach.countdown.phase === 'NEXT') return [];
    const out: [string, Promise<boolean>][] = [];
    const target = this.reach.cameraTargetId;
    const irregular = this.bodies.irregularReady(target);
    if (irregular) out.push(['irregular:' + target, irregular]);
    const lensing = this.lensingStops.has(this.reach.countdown.destinationId) ? this.engine.lensingReady : null;
    if (lensing) out.push(['lensing-program', lensing]);
    return out;
  }

  private developerEncounterTarget(targetId: string | undefined) {
    return this.developerEncounterView ? REACH_ROUTE.stops.find(
      stop => stop.id === targetId && !isReachBodyEncounter(stop.developerEncounter)
        || stop.developerEncounter === 'eta-homunculus' && targetId === 'l-etacar') : undefined;
  }

  private seekReachTimingBoundary(): ReachJourneyState {
    const held = this.time.paused;
    this.time.paused = false;
    try { return this.stepReachTimingBoundary(); } finally { this.time.paused = held; }
  }

  private stepReachTimingBoundary(): ReachJourneyState {
    const reach = this.reach!;
    const entry = reach.capture().phase;
    let phase = entry;
    const { width, height, localVerticalFovRad } = this.engine;
    for (let steps = 0; steps < 3000; steps++) {
      const dt = Math.min(30, phase.duration - phase.elapsed);
      this.time.advance(dt);
      this.universe.update(this.time.jd, this.time.t);
      if (!reach.directing) this.camera.update(dt, this.input, width, height, localVerticalFovRad);
      reach.update(dt, false);
      const state = reach.capture();
      phase = state.phase;
      if (phase.kind !== entry.kind || ('shot' in phase && 'shot' in entry && phase.shot !== entry.shot)) return state;
    }
    throw new Error('Timing preview did not reach the next phase boundary');
  }

  /** Development seek: advance the authoritative clock by `seconds` through the ordinary update path. */
  private seekReachTiming(seconds: number): ReachJourneyState {
    if (!(seconds >= 0 && seconds <= 86400)) throw new Error('Seek seconds must be within 0-86400');
    const held = this.time.paused;
    this.time.paused = false;
    try { return this.stepReachTiming(seconds); } finally { this.time.paused = held; }
  }

  private stepReachTiming(seconds: number): ReachJourneyState {
    const reach = this.reach!;
    const { width, height, localVerticalFovRad } = this.engine;
    for (let left = seconds; left > 0;) {
      const state = reach.capture().phase;
      // Never cross a phase boundary inside one step, so boundaries advance exactly as in playback.
      const dt = Math.min(left, 1, Math.max(1e-3, state.duration - state.elapsed));
      this.time.advance(dt);
      this.universe.update(this.time.jd, this.time.t);
      if (!reach.directing) this.camera.update(dt, this.input, width, height, localVerticalFovRad);
      reach.update(dt, false);
      left -= dt;
    }
    return reach.capture();
  }

  private checkpointReach(): void {
    if (!this.reach || this.reach.terminalFault || !this.reachStore || !this.reachCheckpointWritable) return;
    try {
      const state = this.reach.capture();
      const written = this.reachPersistenceRoute && this.reachCheckpointHasBody
        ? saveReachJourneyCheckpoint(this.reachStore, this.reachPersistenceRoute, state, this.reachCheckpointHasBody,
          this.reachFinaleDurations)
        : saveReachJourney(this.reachStore, state);
      this.soak?.('checkpoint', state, written);
    } catch { this.soak?.('checkpoint', null, false); }
    this.lastReachSave = performance.now();
  }

  /** The only display projection used for developer cylindrical screen coordinates. */
  private projectScenePoint(relative: Vector3): Vector3 {
    if (this.engine.projectionMode === 'rectilinear') return relative.project(this.engine.camera);
    const point = this.engine.projectDirection(relative, this.camera.quaternion);
    if (!point) throw new Error('Cylindrical screen projection is unavailable');
    return relative.set(2 * point.x / this.engine.width - 1,
      1 - 2 * point.y / this.engine.height, point.visible ? 0 : 2);
  }

  /** Development-only binary shot diagnostics, in the active system's km frame. */
  private alphaPreviewStatus(): object {
    const cinematic = this.reach?.alphaCinematic;
    const binary = this.universe.system(ALPHA_SYSTEM_ID);
    if (binary !== this.universe.current) binary.update(this.time.jd, this.time.t);
    const project = (relative: Vector3) => {
      const distanceKm = relative.length();
      const ndc = this.projectScenePoint(relative.clone().normalize().multiplyScalar(1e11));
      return { distanceKm, x: (ndc.x + 1) * this.engine.width / 2,
        y: (1 - ndc.y) * this.engine.height / 2,
        visible: ndc.z >= -1 && ndc.z <= 1 && Math.abs(ndc.x) <= 1 && Math.abs(ndc.y) <= 1 };
    };
    const a = binary?.get(`s${ALPHA_A_INDEX}-star`);
    const b = binary?.get(`s${ALPHA_B_INDEX}-star`);
    const toA = a && alphaPointDirection(binary, a, this.universe.current.origin, this.camera.position);
    const toB = b && alphaPointDirection(binary, b, this.universe.current.origin, this.camera.position);
    const landmarks = this.landmarkSprites.named.map((item) => ({
      name: item.name, radiusPx: item.radiusPx,
      ...project(item.dir.clone()),
    })).filter((item) => item.visible);
    const galaxies = this.galaxySprites.named.map((item) => ({
      name: item.name, radiusPx: this.galaxySprites.apparent(item.index).angRad
        * this.engine.height / 2 / Math.tan(this.engine.localVerticalFovRad / 2),
      ...project(item.dir.clone()),
    })).filter((item) => item.visible);
    return {
      stage: cinematic?.stage ?? 'interstellar-approach',
      label: cinematic?.label ?? 'APPROACH ALPHA CENTAURI',
      secondsLeft: cinematic?.secondsLeft ?? this.reach?.countdown.secondsLeft,
      terminal: cinematic?.terminal ?? false,
      frame: this.universe.current.starId,
      camera: { framePositionKm: this.camera.position.toArray(),
        worldPositionKm: this.universe.current.origin.clone().add(this.camera.position).toArray(),
        direction: new Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion).toArray(),
        targetKm: cinematic?.target.toArray()
          ?? binary.origin.clone().sub(this.universe.current.origin).toArray() },
      separationKm: a && b ? a.position.distanceTo(b.position) : null,
      angularSeparationDeg: toA && toB ? toA.angleTo(toB) / DEG : null,
      stars: a && b && toA && toB ? {
        a: { id: a.id, positionKm: a.position.toArray(),
          worldPositionKm: binary.origin.clone().add(a.position).toArray(), ...project(toA),
          meshVisible: this.bodies.byId.get(a.id)?.meshVisible ?? false },
        b: { id: b.id, positionKm: b.position.toArray(),
          worldPositionKm: binary.origin.clone().add(b.position).toArray(), ...project(toB),
          meshVisible: this.bodies.byId.get(b.id)?.meshVisible ?? false },
      } : null,
      landmarks, galaxies,
    };
  }

  private updateAlphaMarkers(): void {
    if (this.alphaDiagnostics) this.alphaDiagnostics.textContent = JSON.stringify(this.alphaPreviewStatus());
    const cinematic = this.reach?.alphaCinematic;
    const wide = !cinematic || ['establish', 'retract-a', 'cross-to-b', 'retract-b',
      'final-overview'].includes(cinematic.stage);
    const binary = this.universe.current.starId === ALPHA_SYSTEM_ID ? this.universe.current : null;
    for (const [i, id] of [`s${ALPHA_A_INDEX}-star`, `s${ALPHA_B_INDEX}-star`].entries()) {
      const marker = this.alphaMarkers[i];
      if (!marker) continue;
      const body = binary?.get(id);
      if (!body || !wide || (this.bodies.byId.get(id)?.apparentRadiusPx ?? 0) > 50) {
        marker.hidden = true;
        continue;
      }
      const direction = body.position.clone().sub(this.camera.position).normalize();
      const projected = this.projectScenePoint(direction.multiplyScalar(1e11));
      marker.hidden = projected.z < -1 || projected.z > 1
        || Math.abs(projected.x) > 1 || Math.abs(projected.y) > 1;
      if (!marker.hidden) {
        marker.style.left = `${(projected.x + 1) * this.engine.width / 2 + 13}px`;
        marker.style.top = `${(1 - projected.y) * this.engine.height / 2 - 9}px`;
      }
    }
  }

  /**
   * The planetary system out to Jupiter from ~40° above the ecliptic, leaning to Earth's side so the
   * inner planets sit in the foreground, slowly circling the Sun. Orbit lines are forced on while
   * it shows (the backdrop is meaningless without them). `fly` eases there instead of cutting.
   */
  showBackdrop(fly: boolean): void {
    const u = this.universe;
    if (u.current.catalogIndex !== 0) return; // only meaningful in the home system
    const sun = u.star;
    const earth = u.get('earth');
    if (!earth) return;
    const outer = u.get('jupiter') ?? earth;
    const span = outer.resolved?.a ?? outer.localPosition.length();
    const north = earth.orbitNormal.lengthSq() > 1e-6 ? earth.orbitNormal : sun.pole;
    const toEarth = new Vector3().copy(earth.position).sub(sun.position).normalize();
    const dir = north.clone().addScaledVector(toEarth, 0.85).normalize();
    this.select(null);
    this.selectedStar = null; this.selectedGalaxy = null; this.selectedLandmark = null;
    if (fly) {
      this.camera.goToVantage(sun, dir, span * 2.5, 4);
      this.backdropPending = true;
    } else {
      this.camera.placeAt(sun, dir.multiplyScalar(span * 2.5));
      this.camera.autoOrbit = BACKDROP_ORBIT;
      this.backdrop = true;
    }
  }
  /** the backdrop is on screen (cleared by any new flight, which also stops the auto-orbit) */
  private backdrop = false;
  private backdropPending = false;

  /** The 2D overlay always draws at device resolution (crisp text), whatever the 3D render scale. */
  private resizeOverlay(): void {
    this.overlay.resize(this.engine.width, this.engine.height, Math.min(window.devicePixelRatio || 1, 2));
  }

  /** (Re)build every per-system renderable when the current frame changes. */
  private loadSystemRenderables(sys: StarSystem): void {
    const started = this.arrivalTrace && sys.starId === 'c64548' ? performance.now() : 0;
    this.planetPreparation?.abort();
    this.planetPreparation = null;
    this.bodies.setSystem(sys);
    this.orbits.setSystem(sys);
    this.points.setViews(this.bodies.views);
    this.belts.setSystem(sys.belts, sys.star.gm, sys.catalogIndex === 0 ? IDENTITY : sys.star.poleBasis);
    const [r, g, b] = starLightColor(sys.starTemperature);
    this.sunColor.set(r, g, b);
    this.starLuminosity = sys.catalogIndex === 0 ? 1 : this.universe.starInfo(sys.starId).luminosity;
    if (started) this.arrivalTrace!.event('load-system-renderables', performance.now() - started);
    // A restored or newly entered system with a black hole prepares the shared lensing program now,
    // so a restart beside the hole does not link it synchronously in its first frames.
    const hole = this.bodies.views.find((view) => view.body.data.appearance.kind === 'blackhole');
    if (hole) this.engine.prepareLensing(hole.body.id);
    if (REACH_STAR_ENCOUNTER_ID === sys.starId && !REACH_HIDE_ENCOUNTER_PLANETS) {
      const preparation = new AbortController();
      this.planetPreparation = preparation;
      this.arrivalTrace?.event('planet-preparation-start');
      void preparePlanetResources(this.bodies.views, sys.star.id, this.engine.renderer, this.engine.scene,
        preparation.signal, (step) => this.arrivalTrace?.preparationStep(step)).then(() => {
        if (!preparation.signal.aborted) this.arrivalTrace?.event('planet-preparation-complete');
      }).catch((error) => {
        this.arrivalTrace?.event(`planet-preparation-error:${String(error)}`);
      });
    }
  }

  /* ---------------- UIHost ---------------- */
  select(b: CelestialBody | null): void {
    this.selected = b;
    if (b) { this.selectedStar = null; this.selectedGalaxy = null; this.selectedLandmark = null; }
  }

  selectStar(id: StarId | null): void {
    this.selectedStar = id;
    if (id !== null) { this.selected = null; this.selectedGalaxy = null; this.selectedLandmark = null; }
  }

  selectGalaxy(i: number | null): void {
    this.selectedGalaxy = i;
    if (i !== null) { this.selected = null; this.selectedStar = null; this.selectedLandmark = null; }
  }

  selectLandmark(i: number | null): void {
    // star-type landmarks are real systems: select them as stars
    const sysId = i !== null ? this.universe.landmarks[i].systemId : null;
    if (sysId !== null) { this.selectStar(sysId); return; }
    this.selectedLandmark = i;
    if (i !== null) { this.selected = null; this.selectedStar = null; this.selectedGalaxy = null; }
  }

  /** Fly to a nebula / cluster / remnant (or into a landmark star's system). */
  goToLandmark(i: number): void {
    const u = this.universe;
    const l = u.landmarks[i];
    if (l.systemId !== null) { this.goToStar(l.systemId); return; }
    this.selectLandmark(i);
    const centre = u.landmarkRelative(i, new Vector3(0, 0, 0));
    const R = l.def.radiusPc * PARSEC_KM;
    const fromCam = new Vector3().copy(this.camera.position).sub(centre).normalize();
    // stop where the object fills a good part of the view (sprites fade when we are inside)
    const arrive = l.def.kind === 'remnant' ? R * 5 : R * 3.2;
    this.camera.goToPoint(centre, arrive, fromCam, { radius: R * 0.3, name: _(l.def.name) });
    const dist = new Vector3().copy(centre).sub(this.camera.position).length();
    this.ui.showToast(_('{name} hedefine uçuluyor… ({dist})', { name: l.def.name, dist: fmtLightYears(dist) }), 2600);
  }

  centerLandmark(i: number): void {
    const l = this.universe.landmarks[i];
    if (l.systemId !== null) { this.centerStar(l.systemId); return; }
    this.selectLandmark(i);
    const dir = this.universe.landmarkRelative(i, this.camera.position).normalize();
    this.camera.centerOnDirection(dir);
  }

  goTo(b: CelestialBody): void {
    this.select(b);
    this.camera.goTo(b, this.universe.star.position);
    this.ui.showToast(_('{name} hedefine uçuluyor…', { name: b.name }));
  }

  /** Interstellar travel: switch the reference frame to the target system, then autopilot to its star. */
  goToStar(id: StarId): void {
    const u = this.universe;
    if (id === u.current.starId) {
      this.goTo(u.star);
      return;
    }
    const delta = u.switchTo(id, this.time.jd, this.time.t);
    this.camera.shiftFrame(delta, u.star);
    this.select(u.star);
    this.camera.goTo(u.star, u.star.position);
    this.ui.showToast(_('{name} sistemine uçuluyor… ({dist})', { name: u.star.name, dist: fmtLightYears(delta.length()) }), 2600);
  }

  /** Intergalactic travel: fly to a vantage point ~2.5 radii from the galaxy centre, above its disc. */
  goToGalaxy(i: number): void {
    const u = this.universe;
    this.selectGalaxy(i);
    const g = u.galaxies;
    const centre = u.galaxyRelative(i, new Vector3(0, 0, 0)); // km, current frame
    const R = g.radius[i] * PARSEC_KM;
    const fromCam = new Vector3().copy(this.camera.position).sub(centre).normalize();
    const normal = new Vector3(g.normal[i * 3], g.normal[i * 3 + 1], g.normal[i * 3 + 2]);
    if (fromCam.dot(normal) < 0) normal.negate();
    const approach = fromCam.lerp(normal, 0.55).normalize();
    // arrive in orbit around the centre; the wheel may descend deep into the galaxy
    this.camera.goToPoint(centre, R * 2.6, approach, { radius: R * 0.02, name: g.name(i) });
    const dist = new Vector3().copy(centre).sub(this.camera.position).length();
    this.ui.showToast(_('{name} galaksisine uçuluyor… ({dist})', { name: g.name(i), dist: fmtLightYears(dist) }), 2600);
  }

  center(b: CelestialBody): void {
    this.select(b);
    this.camera.centerOn(b);
  }

  centerStar(id: StarId): void {
    this.selectStar(id);
    const dir = this.universe.starRelative(id, this.camera.position).normalize();
    this.camera.centerOnDirection(dir);
  }

  centerGalaxy(i: number): void {
    this.selectGalaxy(i);
    const dir = this.universe.galaxyRelative(i, this.camera.position).normalize();
    this.camera.centerOnDirection(dir);
  }

  starApparentMag(id: StarId): number | null {
    const ci = catalogIndexOf(id);
    return ci >= 0 ? this.starPoints.apparentMag(ci) : this.procPoints.apparentMag(id);
  }

  get freeRoam(): boolean {
    return this.input.locked;
  }

  /**
   * Free roam: the pointer is captured so the mouse steers directly (no dragging), WASD/RF fly,
   * Q/E roll, wheel changes speed. Clicking selects whatever is under the crosshair.
   */
  toggleFreeRoam(): void {
    if (this.input.locked) {
      this.input.unlockPointer();
      return;
    }
    this.camera.autopilot = null;
    this.camera.setMode('free');
    this.input.lockPointer();
  }

  private onLockChange(locked: boolean): void {
    this.overlay.crosshair = locked;
    if (locked) {
      this.ui.showToast(_('Serbest dolaşım: fare ile bak · W A S D uç · R F yukarı/aşağı · Q E yatış · tekerlek hız · Esc çık'), 4200);
    } else {
      this.ui.showToast(_('Serbest dolaşım kapatıldı'));
    }
  }

  /** Fly to a black hole: switch to its system's frame first, then autopilot to the hole itself. */
  goToBlackHole(id: string): void {
    const u = this.universe;
    const bh = u.blackHole(id);
    if (!bh) { this.ui.showToast(_('Kara delik bulunamadı')); return; }
    if (bh.systemStarId !== u.current.starId) {
      const delta = u.switchTo(bh.systemStarId, this.time.jd, this.time.t);
      this.camera.shiftFrame(delta, u.star);
    }
    const body = u.get(bh.entry.bodyId);
    if (!body) { this.ui.showToast(_('Kara delik bulunamadı')); return; }
    this.select(body);
    this.camera.goTo(body, u.star.position);
    const dist = body.position.distanceTo(this.camera.position);
    this.ui.showToast(_('{name} kara deliğine uçuluyor… ({dist})', { name: body.name, dist: fmtLightYears(dist) }), 2600);
  }

  /** Point the camera at a black hole (no travel). */
  centerBlackHole(id: string): void {
    const u = this.universe;
    const bh = u.blackHole(id);
    if (!bh) return;
    const body = bh.systemStarId === u.current.starId ? u.get(bh.entry.bodyId) : null;
    if (body) { this.center(body); return; }
    this.selectStar(bh.systemStarId);
    const dir = u.starRelative(bh.systemStarId, this.camera.position).normalize();
    this.camera.centerOnDirection(dir);
  }

  goToBodyId(id: string): void {
    this.goToSystemBody('c0', id);
  }

  /* ---------------- tour cues ---------------- */

  /** Planets, moons and small bodies get the backlit tour composition (Sun over the limb). */
  private static backlitKind(b: CelestialBody): boolean {
    const t = b.data.type;
    return (t === 'planet' || t === 'dwarf' || t === 'moon' || t === 'asteroid' || t === 'comet') && b.data.orbit?.kind !== 'surface';
  }

  /** Tour step arrival: like goTo, but worlds are framed with the Sun in the sky behind them. */
  goToTourBody(id: string): void {
    const u = this.universe;
    if (u.current.starId !== 'c0') {
      const delta = u.switchTo('c0', this.time.jd, this.time.t);
      this.camera.shiftFrame(delta, u.star);
    }
    const b = u.get(id);
    if (!b) { this.ui.showToast(_('Hedef bulunamadı')); return; }
    this.select(b);
    if (App.backlitKind(b)) this.camera.goToBacklit(b, u.star.position);
    else this.camera.goTo(b, u.star.position);
    this.ui.showToast(_('{name} hedefine uçuluyor…', { name: b.name }));
  }

  /** Pull back above `bodyId`'s orbit around its parent so the whole orbit is in view. */
  goToOverview(bodyId: string): void {
    const b = this.universe.get(bodyId);
    const p = b?.parent;
    if (!b || !p) return;
    const a = b.resolved?.a ?? b.localPosition.length();
    // ~70° above the orbital plane, leaning to the body's side so it sits in the foreground;
    // 2.7 a keeps the whole orbit inside a ~50° field of view
    const toBody = new Vector3().copy(b.position).sub(p.position).normalize();
    const dir = new Vector3().copy(b.orbitNormal);
    if (dir.lengthSq() < 1e-6) dir.copy(p.pole);
    dir.addScaledVector(toBody, 0.35).normalize();
    this.select(b);
    this.camera.goToVantage(p, dir, Math.max(a * 2.7, p.radius * 6), TOUR_HOP_S);
  }

  /** Hop back to `bodyId` after an overview/pin cue (quick flight, no toast). */
  returnTo(bodyId: string): void {
    const b = this.universe.get(bodyId);
    if (!b) return;
    this.select(b);
    if (App.backlitKind(b)) this.camera.goToBacklit(b, this.universe.star.position, TOUR_HOP_S);
    else this.camera.goTo(b, this.universe.star.position, TOUR_HOP_S);
  }

  /** Camera `elev`° above the equator plane, `az`° around the pole from the noon meridian, `dist` radii out. */
  goToVantageOf(bodyId: string, elev: number, az: number, dist: number): void {
    const b = this.universe.get(bodyId);
    if (!b) return;
    const noon = this.noonDirection(b, new Vector3());
    const east = new Vector3().crossVectors(b.pole, noon).normalize();
    const ce = Math.cos(elev * DEG);
    const dir = new Vector3()
      .addScaledVector(noon, ce * Math.cos(az * DEG))
      .addScaledVector(east, ce * Math.sin(az * DEG))
      .addScaledVector(b.pole, Math.sin(elev * DEG))
      .normalize();
    const minD = b.data.rings ? Math.max(b.radius * dist, b.data.rings.outer * 1.15) : b.radius * dist;
    this.select(b);
    this.camera.goToVantage(b, dir, minD, TOUR_HOP_S * 1.5);
  }

  /** Unit vector from `b` toward the Sun, projected onto its equator plane (the sub-solar meridian). */
  private noonDirection(b: CelestialBody, out: Vector3): Vector3 {
    const star = this.universe.star;
    if (star === b) {
      const e = this.universe.get('earth');
      out.copy(e ? e.position : new Vector3(1, 0, 0)).sub(b.position);
    } else out.copy(star.position).sub(b.position);
    out.addScaledVector(b.pole, -out.dot(b.pole));
    if (out.lengthSq() < 1e-6) out.set(1, 0, 0).addScaledVector(b.pole, -b.pole.x);
    return out.normalize();
  }

  setComparison(refId: string | null, besideId?: string): void {
    if (this.ghost) {
      if (!refId) {
        // fade out; the body is removed once it has gone dark (see the frame loop)
        this.ghost.leaving = true;
        return;
      }
      this.dropGhost();
    }
    if (!refId || !besideId) return;
    const ref = this.universe.get(refId);
    const beside = this.universe.get(besideId);
    if (!ref || !beside || ref === beside) return;
    // a detached copy: same appearance and radius, no orbit, positioned by hand every frame
    const body = new CelestialBody({ ...ref.data, id: 'tour-ghost', orbit: undefined });
    body.pole.copy(ref.pole);
    body.rotation.copy(ref.rotation);
    this.ghost = { body, ref, beside, alpha: 0, leaving: false };
    this.placeGhost();
    this.bodies.addBody(body, this.universe.current);
    this.points.setViews(this.bodies.views);
    // back off until both fit side by side (≈ 60 % of a ~70° horizontal field)
    const width = 2 * this.ghostAnchorRadius(beside) + 2.7 * ref.radius;
    const need = width * 1.25;
    const ap = this.camera.autopilot;
    if (ap && ap.kind === 'goto' && ap.target === beside) {
      // still on the way in: just stop the approach further out
      ap.dist1 = Math.max(ap.dist1, need);
      return;
    }
    const cur = this.camera.position.distanceTo(beside.position);
    if (need > cur * 1.05) {
      const dir = new Vector3().copy(this.camera.position).sub(beside.position).normalize();
      this.camera.goToVantage(beside, dir, need, TOUR_HOP_S);
    }
  }

  private ghostAnchorRadius(b: CelestialBody): number {
    return b.data.rings ? Math.max(b.radius, b.data.rings.outer) : b.radius;
  }

  private dropGhost(): void {
    if (!this.ghost) return;
    this.bodies.removeBody(this.ghost.body.id);
    this.points.setViews(this.bodies.views);
    this.ghost = null;
  }

  /** Fade the comparison body in over ~1.2 s, out over ~0.8 s, and drop it once invisible. */
  private updateGhost(dt: number): void {
    const g = this.ghost;
    if (!g) return;
    if (g.leaving) {
      g.alpha -= dt / 0.8;
      if (g.alpha <= 0) { this.dropGhost(); return; }
    } else g.alpha = Math.min(1, g.alpha + dt / 1.2);
    this.placeGhost();
  }

  /** Keep the comparison body at the screen-right of its anchor, at the same depth, spinning like the original. */
  private placeGhost(): void {
    const g = this.ghost;
    if (!g) return;
    const right = new Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion);
    const gap = this.ghostAnchorRadius(g.beside) + g.ref.radius * 1.35;
    g.body.position.copy(g.beside.position).addScaledVector(right, gap);
    g.body.rotation.copy(g.ref.rotation);
    g.body.pole.copy(g.ref.pole);
    g.body.distanceToStar = g.body.position.distanceTo(this.universe.star.position);
  }

  setPulse(p: { from: string; to: string; seconds: number } | null): void {
    if (!p) { this.pulse?.stop(); return; }
    const a = this.universe.get(p.from);
    const b = this.universe.get(p.to);
    if (!a || !b) return;
    this.pulse ??= new LightPulse(this.engine.scene);
    this.pulse.start(a, b, p.seconds);
  }

  /** Fly in above a surface point (lat/lon, degrees) of `bodyId`, looking down at it. */
  goToSurface(bodyId: string, lat: number, lon: number, storm = false): void {
    const b = this.universe.get(bodyId);
    if (!b) return;
    const dir = this.pinDirection(b, lat, lon, storm, new Vector3());
    this.bringIntoDaylight(b, dir);
    // Stand a little south and screen-left of the feature so, looking at the body's centre, the pin
    // lands in the upper right of the screen, clear of the info panel and the tour bar.
    // (camera up ≈ pole, so screen-right = forward × pole = pole × camDir; we move the opposite way)
    const south = new Vector3().copy(b.pole).addScaledVector(dir, -b.pole.dot(dir)).multiplyScalar(-1);
    const left = new Vector3().crossVectors(dir, b.pole);
    if (left.lengthSq() < 1e-4) {
      // polar feature: any tangent will do — lean toward the Sun so the area is lit
      left.copy(this.universe.star.position).sub(b.position).normalize();
      left.addScaledVector(dir, -left.dot(dir)).normalize();
    } else left.normalize();
    const camDir = dir.clone().addScaledVector(south, 0.18).addScaledVector(left, 0.26).normalize();
    this.select(b);
    this.camera.goToVantage(b, camDir, b.radius * 1.9);
  }

  /**
   * If the surface point `dir` is in the dark, advance the clock by less than one rotation so the
   * Sun is high over it (tours already fast-forward time; a feature in the night is useless).
   * `dir` is rotated in place to where it will be after the jump.
   */
  private bringIntoDaylight(b: CelestialBody, dir: Vector3): void {
    // tidally locked moons spin once per orbit (prograde about the pole): the Sun sweeps their
    // surface once per orbital period, so the same jump logic applies with that period
    const spinS = b.data.rotationPeriod === 'sync' ? b.periodDays * DAY_S : b.rotationPeriodS;
    if (!spinS || !Number.isFinite(spinS) || this.universe.star === b) return;
    const toSun = new Vector3().copy(this.universe.star.position).sub(b.position).normalize();
    if (dir.dot(toSun) > 0.5) return; // Sun already more than 30° up
    const sunT = toSun.clone().addScaledVector(b.pole, -toSun.dot(b.pole));
    const dirT = dir.clone().addScaledVector(b.pole, -dir.dot(b.pole));
    if (sunT.lengthSq() < 1e-6 || dirT.lengthSq() < 1e-6) return; // polar: no rotation helps
    sunT.normalize(); dirT.normalize();
    // signed angle from the feature to the sub-solar meridian about the pole (spin is +about pole)
    const phi = Math.atan2(b.pole.dot(new Vector3().crossVectors(dirT, sunT)), dirT.dot(sunT));
    const omega = (2 * Math.PI) / spinS;
    let dt = phi / omega;
    const period = Math.abs(spinS);
    while (dt < 0) dt += period;
    this.time.jump(dt);
    dir.applyQuaternion(new Quaternion().setFromAxisAngle(b.pole, omega * dt));
  }

  /**
   * While a tour pin is shown and the camera has settled, keep the feature in the upper right of
   * the view — clear of the info panel, the tour bar and the corner card — whatever roll the
   * camera ended the flight with. Eased, and suspended while the user is dragging.
   */
  private aimAtPin(dt: number, fovRad: number, aspect: number): void {
    const pin = this.surfacePin;
    const cam = this.camera;
    if (!pin || cam.autopilot || this.input.dragging || !this.tours.state.tour || this.tours.state.paused) return;
    const b = this.universe.get(pin.bodyId);
    if (!b || cam.target !== b) return;
    // the feature's direction in camera space
    const d = this.pinDirection(b, pin.lat, pin.lon, pin.storm ?? false, this.aimDir).multiplyScalar(b.radius).add(b.position).sub(cam.position).normalize();
    d.applyQuaternion(this.aimQ.copy(cam.quaternion).invert());
    if (d.z > -0.3) return; // off to the side or behind: not ours to fix
    // where it should sit: a fixed fraction of the half-field to the right and up
    const th = Math.tan(fovRad / 2);
    const t = this.aimTarget.set(th * aspect * 0.2, th * 0.26, -1).normalize();
    if (d.distanceToSquared(t) < 1e-6) return;
    // rotating the camera by R (local) moves the feature from d to R⁻¹·d; we need R⁻¹·d = t
    this.aimQ.setFromUnitVectors(t, d);
    this.aimEase.identity().slerp(this.aimQ, Math.min(1, dt * 3.5));
    cam.quaternion.multiply(this.aimEase);
  }
  private readonly aimDir = new Vector3();
  private readonly aimTarget = new Vector3();

  /**
   * Tour work light: in tour close-ups the shadows go — the body in front of the camera, the
   * comparison copy beside it and any pinned body are lit up to near-noon over ~2 s (backlit
   * compositions and Mercury's / Venus's slow days would otherwise leave them black), and fade
   * back down when the close-up ends.
   */
  private updateFill(dt: number): void {
    const want = this.fillWant;
    want.clear();
    const tour = this.tours.state.tour;
    if (tour) {
      const cam = this.camera;
      const t = cam.target;
      if (t && t !== this.universe.star && cam.position.distanceTo(t.position) < t.radius * 9) want.add(t.id);
      if (this.ghost && !this.ghost.leaving) want.add(this.ghost.body.id);
      if (this.surfacePin && !this.pinLeaving) want.add(this.surfacePin.bodyId);
    }
    const step = dt / 2;
    for (const id of want) if (!this.fill.has(id)) this.fill.set(id, 0);
    for (const [id, v] of this.fill) {
      const nv = want.has(id) ? Math.min(1, v + step) : v - step;
      if (nv <= 0) this.fill.delete(id);
      else this.fill.set(id, nv);
    }
    this.fillOut.clear();
    for (const [id, v] of this.fill) this.fillOut.set(id, v * v * (3 - 2 * v));
  }
  private readonly fill = new Map<string, number>();
  private readonly fillWant = new Set<string>();
  private readonly fillOut = new Map<string, number>();
  private readonly aimQ = new Quaternion();
  private readonly aimEase = new Quaternion();

  /** Outward unit vector of a surface point; gas-giant storms follow the shader's drifting spot. */
  private pinDirection(b: CelestialBody, lat: number, lon: number, storm: boolean, out: Vector3): Vector3 {
    const app = b.data.appearance;
    if (storm && app.kind === 'gas' && app.storm) {
      // gasgiant.frag: lon = atan(z, x), storm at uStorm.y + hours * 0.004 rad — our east longitude is the negative
      const hours = this.time.t / 3600;
      lat = app.storm[0];
      lon = -(app.storm[1] + (hours * 0.004) / DEG);
    }
    return b.surfaceDirection(lat, lon, out);
  }

  setTourOverrides(o: TourOverrides): void {
    this.tourOverrides = o;
  }

  setSurfacePin(pin: SurfacePin | null): void {
    if (pin) {
      // a new pin fades in; replacing one mid-fade just continues from the current alpha
      if (!this.surfacePin || this.pinLeaving) this.pinAlpha = this.pinLeaving ? this.pinAlpha : 0;
      this.surfacePin = pin;
      this.pinLeaving = false;
    } else if (this.surfacePin) {
      // keep the pin for its fade-out; it is dropped when fully transparent (see the frame loop)
      this.pinLeaving = true;
    }
  }
  private pinAlpha = 0;
  private pinLeaving = false;

  /** Fly to a body of any system, switching the reference frame to that system first if needed. */
  goToSystemBody(starId: StarId, bodyId: string): void {
    const u = this.universe;
    if (starId !== u.current.starId) {
      const delta = u.switchTo(starId, this.time.jd, this.time.t);
      this.camera.shiftFrame(delta, u.star);
    }
    const b = u.get(bodyId);
    if (b) this.goTo(b);
    else this.ui.showToast(_('Hedef bulunamadı'));
  }

  toggleFollow(): void {
    const cam = this.camera;
    if (this.selected) {
      if (cam.mode === 'orbit' && cam.target === this.selected) {
        cam.setMode('free');
        this.ui.showToast(_('Serbest uçuş'));
      } else {
        cam.anchor = null;
        cam.target = this.selected;
        cam.setMode('orbit');
        this.ui.showToast(_('{name} takip ediliyor', { name: this.selected.name }));
      }
      return;
    }
    // galaxies / nebulae: orbit a fixed point of the current frame
    const u = this.universe;
    let centre: Vector3 | null = null, radius = 0, name = '';
    if (this.selectedGalaxy !== null) {
      const i = this.selectedGalaxy;
      centre = u.galaxyRelative(i, new Vector3());
      radius = u.galaxies.radius[i] * PARSEC_KM * 0.02;
      name = u.galaxies.name(i);
    } else if (this.selectedLandmark !== null) {
      const i = this.selectedLandmark;
      centre = u.landmarkRelative(i, new Vector3());
      radius = u.landmarks[i].def.radiusPc * PARSEC_KM * 0.3;
      name = _(u.landmarks[i].def.name);
    }
    if (!centre) return;
    if (cam.mode === 'orbit' && cam.anchor && cam.anchor.position.distanceToSquared(centre) < 1e-6 * Math.max(1, centre.lengthSq())) {
      cam.setMode('free');
      this.ui.showToast(_('Serbest uçuş'));
    } else {
      cam.orbitPoint(centre, radius, name);
      this.ui.showToast(_('{name} takip ediliyor', { name }));
    }
  }

  /* ---------------- Missions ---------------- */
  launchMission(plan: MissionPlan, follow: boolean, fitSeconds: number): ActiveMission {
    const t = this.time;
    const rate = fitSeconds > 0 ? Math.max(1, plan.durationS / fitSeconds) : 1;
    // start a few real seconds before departure so the launch is visible
    const preRoll = (3 * rate) / 86400;
    if (t.jd < plan.departureJd - preRoll || t.jd > plan.departureJd) t.jd = plan.departureJd - preRoll;
    if (rate > 1) t.setRate(rate); else t.setRate(1);
    const m = this.missions.launch(plan, t.jd, t.t);
    m.autoRate = rate > 1;
    this.trajectories.add(m);
    if (follow) this.followMission(m);
    this.ui.showToast(`${_('{name} fırlatıldı', { name: m.name })} · ${plan.originName} → ${plan.targetName} · ${fmtDuration(plan.durationS)}${rate > 1 ? ` · ${_('zaman')} ${t.rateLabel()}` : ''}`, 3200);
    return m;
  }

  followMission(m: ActiveMission): void {
    this.missions.followed = m;
    this.followOffsetValid = false;
    if (!m.body) {
      // vehicle lives in another system right now: go there
      const ph = m.phase;
      if (ph && 'system' in ph && ph.system !== this.universe.current.starId) {
        const delta = this.universe.switchTo(ph.system, this.time.jd, this.time.t);
        this.camera.shiftFrame(delta, this.universe.star);
      }
      this.missions.update(this.time.jd, this.time.t);
    }
    if (m.body) {
      this.select(m.body);
      this.camera.goTo(m.body, this.universe.star.position);
    }
  }

  cancelMission(m: ActiveMission): void {
    const b = m.body;
    if (this.missions.followed === m && m.autoRate) this.time.setRate(1);
    this.missions.cancel(m);
    this.trajectories.remove(m);
    if (b) {
      if (this.selected === b) this.select(null);
      if (this.camera.target === b) { this.camera.target = null; this.camera.setMode('free'); this.camera.setReference(null); }
    }
    this.ui.showToast(_('{name} görevi kaldırıldı', { name: m.name }));
  }

  showToast(msg: string, ms?: number): void { this.ui.showToast(msg, ms); }

  private onMissionSpawned(m: ActiveMission, b: CelestialBody): void {
    this.bodies.addBody(b, this.universe.current);
    this.points.setViews(this.bodies.views);
    if (this.missions.followed === m) {
      if (this.followOffsetValid) {
        this.camera.placeAt(b, this.followOffset);
        this.followOffsetValid = false;
      }
      if (this.selected === null || this.selected.id === b.id) this.select(b);
    }
  }

  private onMissionDespawned(m: ActiveMission, b: CelestialBody): void {
    this.bodies.removeBody(b.id);
    this.points.setViews(this.bodies.views);
    if (this.camera.target === b) {
      this.followOffset.copy(this.camera.position).sub(b.position);
      const d = this.followOffset.length();
      // keep a sensible viewing distance for the respawned vehicle
      if (!(d > b.radius * 1.2 && d < b.radius * 400)) this.followOffset.normalize().multiplyScalar(b.radius * 5);
      this.followOffsetValid = this.missions.followed === m;
      if (!this.followOffsetValid) { this.camera.target = null; this.camera.setMode('free'); this.camera.setReference(null); }
    }
    if (this.selected === b) this.selected = null;
  }

  private onMissionFrameSwitch(_m: ActiveMission, systemId: StarId): void {
    const u = this.universe;
    if (systemId === u.current.starId) return;
    try {
      const delta = u.switchTo(systemId, this.time.jd, this.time.t);
      this.camera.shiftFrame(delta, u.star);
      this.selectStar(null); this.selectGalaxy(null); this.selectLandmark(null);
      this.ui.showToast(_('Referans çerçevesi: {name} sistemi', { name: u.star.name }), 2600);
    } catch (e) {
      console.error(e);
    }
  }

  private onMissionArrived(m: ActiveMission): void {
    if (m.autoRate && this.missions.followed === m) {
      this.time.setRate(1);
      m.autoRate = false;
    }
    this.ui.showToast(`${m.name}: ${_('{name} hedefine varıldı', { name: m.plan.targetName })}`, 3200);
  }

  applySettings(): void {
    const s = this.settings;
    if (!REACH_MODE) saveSettings(s);
    this.engine.setFov(s.fov);
    this.engine.bloom.enabled = s.bloom;
    this.engine.setRenderScale(s.renderScale);
    this.resizeOverlay();
    this.engine.renderer.toneMappingExposure = s.exposure;
    this.overlay.showLabels = s.labels;
    this.overlay.showMarkers = s.markers;
    this.overlay.showStarNames = s.starNames;
    this.overlay.showGalaxyNames = s.galaxyNames;
    this.grid.setVisible(s.eclipticGrid, s.equatorialGrid);
    this.galaxySprites.setVisible(s.galaxies);
    for (const sp of this.farSprites) sp.setVisible(s.galaxies);
    // "what is real?" view: generated stars & galaxies in green
    this.procPoints.setHighlight(s.highlightProcedural);
    this.galaxySprites.setHighlight(s.highlightProcedural);
    for (const sp of this.farSprites) sp.setHighlight(s.highlightProcedural);
    for (const c of this.clouds.values()) c.setHighlight(s.highlightProcedural);
    this.overlay.highlightProcedural = s.highlightProcedural;
    this.camera.mouseSensitivity = 0.0032 * s.mouseSensitivity;
    this.camera.invertY = s.invertY;
    this.ui.syncSettings();
  }

  screenshot(): void {
    this.wantScreenshot = true;
  }

  toggleUI(): void {
    this.uiVisible = !this.uiVisible;
    document.getElementById('ui')?.classList.toggle('hidden', !this.uiVisible);
  }

  /* ---------------- Input ---------------- */
  private onClick(x: number, y: number, dbl: boolean): void {
    // Perspective-only star/galaxy pickers are intentionally unavailable in the developer display.
    if (this.engine.projectionMode === 'cylindrical') return;
    // fingers are less precise than a mouse pointer
    const tol = this.input.coarse ? 2 : 1;
    const b = this.overlay.pick(x, y, 22 * tol);
    if (b) {
      this.select(b);
      if (dbl) this.goTo(b);
      return;
    }
    const eng = this.engine;
    const u = this.universe;
    const star = this.starPoints.pick(x, y, eng.camera, eng.width, eng.height, u.current.catalogIndex, 14 * tol);
    if (star !== null) {
      this.selectStar(`c${star}`);
      if (dbl) this.goToStar(`c${star}`);
      return;
    }
    const proc = this.procPoints.pick(x, y, eng.camera, eng.width, eng.height, u.current.starId, 14 * tol);
    if (proc !== null) {
      this.selectStar(proc);
      if (dbl) this.goToStar(proc);
      return;
    }
    const lm = this.landmarkSprites.pick(x, y, eng.camera, eng.width, eng.height, 14 * tol);
    if (lm !== null) {
      this.selectLandmark(lm);
      if (dbl) this.goToLandmark(lm);
      return;
    }
    const fovRad = eng.camera.fov * DEG;
    const pxPerRad = eng.height / 2 / Math.tan(fovRad / 2);
    const gal = this.galaxySprites.pick(x, y, eng.camera, eng.width, eng.height, pxPerRad, this.galaxyBoost, u.currentGalaxy ?? -1, 14 * tol);
    if (gal !== null) {
      this.selectGalaxy(gal);
      if (dbl) this.goToGalaxy(gal);
    }
  }

  private onKey(code: string, e: KeyboardEvent): void {
    const s = this.settings;
    const sel = this.selected;
    switch (code) {
      case 'KeyG':
        if (sel) this.goTo(sel);
        else if (this.selectedStar !== null) this.goToStar(this.selectedStar);
        else if (this.selectedGalaxy !== null) this.goToGalaxy(this.selectedGalaxy);
        else if (this.selectedLandmark !== null) this.goToLandmark(this.selectedLandmark);
        break;
      case 'KeyC':
        if (sel) this.center(sel);
        else if (this.selectedStar !== null) this.centerStar(this.selectedStar);
        else if (this.selectedGalaxy !== null) this.centerGalaxy(this.selectedGalaxy);
        else if (this.selectedLandmark !== null) this.centerLandmark(this.selectedLandmark);
        break;
      case 'KeyT': this.toggleFollow(); break;
      case 'KeyV': this.toggleFreeRoam(); break;
      case 'KeyH': case 'Home': {
        e.preventDefault();
        if (this.universe.current.catalogIndex === 0) this.goTo(this.universe.get('earth')!);
        else this.goToStar('c0');
        break;
      }
      case 'KeyU': this.ui.toggleMission(); break;
      case 'KeyM':
        // Milky Way overview
        this.goToGalaxy(0);
        break;
      case 'Escape':
        if (this.tours.active) { this.tours.stop(); this.ui.showToast(_('Tur bitirildi')); }
        else if (this.camera.autopilot) this.camera.autopilot = null;
        else { this.select(null); this.selectStar(null); this.selectGalaxy(null); this.selectLandmark(null); }
        this.ui.toggleHelp(false);
        break;
      case 'KeyJ': this.time.reverseWarp(); break;
      case 'KeyK': this.time.togglePause(); break;
      case 'KeyL': this.time.forwardWarp(); break;
      case 'Backslash': this.time.setNow(); this.ui.showToast(_('Gerçek zaman')); break;
      case 'KeyO': s.orbits = !s.orbits; this.applySettings(); this.ui.showToast(`${_('Yörüngeler')}: ${s.orbits ? _('açık') : _('kapalı')}`); break;
      case 'KeyN': s.labels = !s.labels; s.markers = s.labels; this.applySettings(); this.ui.showToast(`${_('Etiketler')}: ${s.labels ? _('açık') : _('kapalı')}`); break;
      case 'Semicolon': s.eclipticGrid = !s.eclipticGrid; this.applySettings(); break;
      case 'Quote': s.equatorialGrid = !s.equatorialGrid; this.applySettings(); break;
      case 'KeyB': s.bloom = !s.bloom; this.applySettings(); break;
      case 'KeyP': this.screenshot(); break;
      case 'Tab': e.preventDefault(); this.toggleUI(); break;
      case 'F1': e.preventDefault(); this.ui.toggleHelp(); break;
      case 'Slash': e.preventDefault(); (document.getElementById('search-input') as HTMLInputElement).focus(); break;
      case 'Equal': case 'NumpadAdd': this.time.faster(); break;
      case 'Minus': case 'NumpadSubtract': this.time.slower(); break;
      case 'BracketLeft': s.fov = Math.max(20, s.fov - 5); this.applySettings(); break;
      case 'BracketRight': s.fov = Math.min(110, s.fov + 5); this.applySettings(); break;
      default: {
        const m = /^Digit(\d)$/.exec(code);
        if (m) {
          const ids = this.universe.current.planetIds;
          const idx = m[1] === '0' ? 9 : parseInt(m[1], 10) - 1;
          const id = idx === 9 && this.universe.current.catalogIndex !== 0 ? this.universe.star.id : ids[idx];
          const b = id && this.universe.get(id);
          if (b) this.goTo(b);
        }
      }
    }
  }

  /**
   * Free flight between systems: when another star becomes clearly the nearest one,
   * hand the camera over to that system's frame.
   */
  private checkFrameSwitch(dt: number): void {
    this.frameCheckAcc += dt;
    if (this.frameCheckAcc < 0.5 || this.camera.autopilot || this.camera.mode !== 'free') return;
    this.frameCheckAcc = 0;
    const u = this.universe;
    const curDistPc = this.camera.position.length() / PARSEC_KM;
    if (curDistPc < 0.02) return; // still deep inside the current system
    const n = u.nearestStar(this.camera.position);
    // Only re-anchor when we are actually close to another star (a few pc): switching on every
    // nearest-neighbour change while cruising through a galaxy would reset velocity constantly.
    if (n.id === u.current.starId || n.distPc > 3 || n.distPc > curDistPc * 0.7) return;
    // …and not while flying past it at cruising speed (re-anchoring would throttle the flight
    // speed to the new star's altitude); switch once we linger (< ~0.5 s to cross the gap)
    if (this.camera.speed > n.distPc * PARSEC_KM * 2) return;
    const delta = u.switchTo(n.id, this.time.jd, this.time.t);
    this.camera.shiftFrame(delta, u.star);
    this.select(null);
    this.selectStar(null);
    this.selectGalaxy(null);
    this.ui.showToast(_('Referans çerçevesi: {name} sistemi', { name: u.star.name }));
  }

  /**
   * Galaxy-scale bookkeeping (a few times per second): which galaxy are we in, which clouds
   * to keep alive, procedural star cells, speed hint, sprite boost.
   */
  private updateGalaxyScale(force: boolean): void {
    const u = this.universe;
    const g = u.galaxies;
    const camPc = this.camPc;
    const scene = this.engine.scene;

    // containing galaxy (score < 1 ⇒ inside 3 radii)
    const inside = g.containing(camPc, 3);
    u.currentGalaxy = inside;

    // clouds for every galaxy within 18 radii (sprite ↔ cloud crossfade range)
    const wanted = new Set<number>();
    for (let i = 0; i < g.count; i++) {
      const dx = g.positions[i * 3] - camPc.x, dy = g.positions[i * 3 + 1] - camPc.y, dz = g.positions[i * 3 + 2] - camPc.z;
      if (Math.sqrt(dx * dx + dy * dy + dz * dz) < g.radius[i] * 18) wanted.add(i);
    }
    if (this.cosmicFinaleRef) for (let i = 0; i < g.count; i++) {
      if (Math.hypot(g.positions[i * 3] - camPc.x, g.positions[i * 3 + 1] - camPc.y,
        g.positions[i * 3 + 2] - camPc.z) < g.radius[i] * 18) wanted.add(i);
    }
    const slots = reachGalaxyCloudSlots(wanted, [...this.clouds.keys()], this.reach?.galaxyTargetIndex ?? null);
    for (const [i, c] of this.clouds) if (!slots.includes(i)) { c.dispose(scene); this.clouds.delete(i); }
    for (const i of slots) {
      if (this.clouds.has(i) || this.clouds.size >= 3) continue;
      const n = i === 0 ? 260_000 : Math.round(Math.min(160_000, 40_000 + g.radius[i] * 6));
      const opticalDust = REACH_ROUTE.stops.some(stop => stop.legacyMaintenance && stop.id === `galaxy:g${i}`)
        ? i === 24 ? 'sombrero' : i === 48 ? 'needle' : undefined : undefined;
      const cloud = new GalaxyCloud(i, g.model(i), scene, n, this.maxPointPx, opticalDust);
      if (opticalDust) cloud.prepare(this.engine);
      cloud.setHighlight(this.settings.highlightProcedural);
      this.clouds.set(i, cloud);
    }

    // procedural stars for the galaxy we're in
    u.procStars.update(camPc, inside);

    // sprite exaggeration: physical inside a galaxy, boosted in intergalactic space
    let nearestRatio = Infinity;
    for (let i = 0; i < g.count; i++) {
      const dx = g.positions[i * 3] - camPc.x, dy = g.positions[i * 3 + 1] - camPc.y, dz = g.positions[i * 3 + 2] - camPc.z;
      const r = Math.sqrt(dx * dx + dy * dy + dz * dz) / g.radius[i];
      if (r < nearestRatio) nearestRatio = r;
    }
    const targetBoost = Math.min(1, Math.max(0, (nearestRatio - 4) / 8));
    this.galaxyBoost = force ? targetBoost : this.galaxyBoost + (targetBoost - this.galaxyBoost) * 0.35;

    // speed hint: galaxy scale while cruising; a nearby generated star only matters when we are
    // practically on top of it (< 1 pc) – otherwise every passing star would yank the speed around
    let hintPc = Infinity;
    const near = u.procStars.nearest(camPc);
    if (near && near.distPc < 1) hintPc = Math.min(hintPc, Math.max(near.distPc, 0.01));
    if (inside !== null) hintPc = Math.min(hintPc, g.radius[inside] * 0.08);
    else hintPc = Math.min(hintPc, Math.max(g.nearestSurfaceDistance(camPc), 1000));
    const targetKm = hintPc * PARSEC_KM;
    // smooth in log space so the free-flight speed never jumps
    const cur = this.camera.speedHintKm;
    this.camera.speedHintKm = force || !Number.isFinite(cur) || !Number.isFinite(targetKm)
      ? targetKm
      : Math.exp(Math.log(cur) + (Math.log(targetKm) - Math.log(cur)) * 0.4);
  }

  /* ---------------- Frame ---------------- */
  private reportReachQueueError(error: unknown): void {
    if (!this.reach?.queueStatus) throw error;
    this.reachQueueError = this.reach.queueFailure(error);
    console.error(this.reachQueueError, error);
    if (this.reachTestStatus) this.reachTestStatus.textContent = this.reachQueueError;
  }

  /** Panorama frame fields for the primary's body presentation turn; identical to Stage 04A during a dwell. */
  private panoramaEncounterSubject(subject: { motion: string; seconds: number } | null):
    Pick<ReachPanoramaFrame, 'encounterMotion' | 'encounterSeconds'> {
    return subject ? { encounterMotion: subject.motion, encounterSeconds: subject.seconds } : {};
  }

  private panoramaBodyTurn(turn: { bodyId?: string; degrees: number } | null): Pick<ReachPanoramaFrame, 'observationTurn' | 'observationTurnBodyId'> {
    if (!turn) return {};
    return turn.bodyId === undefined ? { observationTurn: turn.degrees } : { observationTurn: turn.degrees, observationTurnBodyId: turn.bodyId };
  }

  private panoramaStellarPhotosphere(destinationId: string,
    phase: 'NEXT' | 'DEPART' | 'CRUISE'): import('./reach/ReachPanorama').ReachPanoramaStellarPhotosphere | undefined {
    if (!REACH_V18_SUCCESSOR_RUNTIME || !this.reach) return undefined;
    const visit = this.reach.integratedStellarPhotosphereVisit;
    if (visit) {
      return {
        destinationId: visit.destinationId, revision: visit.revision, seconds: visit.seconds,
        attached: this.stellarPhotosphereHost?.active ?? false,
      };
    }
    if (phase === 'NEXT' || phase === 'CRUISE') {
      const upcoming = this.reach.integratedStellarPhotosphereUpcoming(destinationId);
      if (upcoming) {
        return { destinationId: upcoming.destinationId, revision: upcoming.revision, seconds: 0, attached: false };
      }
    }
    return undefined;
  }

  private frame = (now: number): void => {
    if (this.reach?.terminalFault) return;
    if (!REACH_FLICKER) requestAnimationFrame(this.frame);
    if ((this.reach?.cosmicScaleActive || this.cosmicFinaleRef
      || this.developerEncounterView || REACH_ROUTE.stops.some(stop => stop.legacyMaintenance))
      && this.panorama?.isPrimaryDisplay !== false) {
      const slot = Math.floor(now * ((this.reach?.cosmicScaleActive || this.cosmicFinaleRef) ? 60 : 30) / 1000);
      if (slot === this.developerFrameSlot) return;
      this.developerFrameSlot = slot;
    }
    const frameStarted = this.arrivalTrace ? performance.now() : 0;
    const intervalMs = now - this.last;
    if (REACH_SGRA_PREVIEW && intervalMs > 0 && intervalMs < 1000) {
      this.sgraFrameIntervals.push(intervalMs);
      if (this.sgraFrameIntervals.length > 180) this.sgraFrameIntervals.shift();
    }
    const dt = Math.min(0.1, Math.max(0.0001, (now - this.last) / 1000));
    this.last = now;
    const follower = this.panorama?.isPrimaryDisplay === false;
    const shared = follower ? this.panoramaSync?.latest : null;
    if (follower && (!shared || shared.sequence === this.lastPanoramaSequence)) return;
    if (shared) {
      this.lastPanoramaSequence = shared.sequence;
      this.time.jd = shared.jd;
      this.time.rate = shared.rate;
      this.time.paused = shared.paused;
      if (shared.starId !== this.universe.current.starId)
        this.universe.switchTo(shared.starId, this.time.jd, this.time.t);
      applyNearEarth(this.universe, shared.nearEarthPlacements);
    }

    const cosmicHost = this as unknown as CosmicScaleHost;
    const cosmicFinale = follower
      ? syncFollowerCosmicScale(cosmicHost, shared ?? null, dt)
      : syncPrimaryCosmicScale(cosmicHost, shared ?? null, dt);

    // Simulation
    if (!cosmicFinale && !follower) this.time.advance(dt);
    this.missions.update(this.time.jd, this.time.t);
    this.universe.update(this.time.jd, this.time.t);
    this.tours.update(dt);

    // Camera
    const eng = this.engine;
    const fovRad = eng.localVerticalFovRad;
    const cameraStarted = this.arrivalTrace ? performance.now() : 0;
    if (shared) {
      const reference = this.universe.get(shared.referenceId);
      const target = this.universe.get(shared.targetId);
      const landmark = target ? null : this.universe.landmark(shared.targetId);
      const galaxy = shared.targetId.startsWith('galaxy:')
        ? reachGalaxyIndex(this.universe.galaxies, shared.targetId.slice(7)) : null;
      if (!reference || (!target && !landmark && galaxy === null)) return;
      this.camera.position.fromArray(shared.position);
      this.camera.quaternion.fromArray(shared.orientation);
      if (this.camera.reference !== reference) this.camera.setReference(reference);
      this.camera.target = target ?? null;
      this.camera.anchor = galaxy !== null ? {
        position: this.universe.galaxyRelative(galaxy, new Vector3()),
        radius: this.universe.galaxies.radius[galaxy] * PARSEC_KM * 0.3, name: this.universe.galaxies.name(galaxy),
      } : landmark ? {
        position: this.universe.landmarkRelative(this.universe.landmarks.indexOf(landmark), new Vector3()),
        radius: landmark.def.radiusPc * PARSEC_KM * 0.3, name: landmark.def.name,
      } : null;
      this.camera.mode = 'orbit';
    } else if (this.surfacePreview) {
      this.surfacePreview.update(dt, this.time.paused);
    } else if (this.reach?.directing) {
      if (!this.reachQueueError) {
        try { this.reach.update(dt, this.time.paused); }
        catch (error) { this.reportReachQueueError(error); }
      }
      cosmicFinale?.move(this);
    } else if (cosmicFinale) {
      cosmicFinale.move(this);
    } else {
      this.camera.update(this.reach && this.time.paused ? 0 : dt, this.input, eng.width, eng.height, fovRad);
      if (!this.reachQueueError) {
        try { this.reach?.update(dt, this.time.paused); }
        catch (error) { this.reportReachQueueError(error); }
      }
    }
    const cameraMs = cameraStarted ? performance.now() - cameraStarted : 0;
    if (this.reach || shared) {
      if (shared) this.compositionShiftX = shared.compositionShiftX;
      else {
        const view = this.panorama;
        const primaryWidth = view?.viewportWidth ?? eng.width;
        const primaryCenter = view
          ? view.viewportOffsetX + primaryWidth / 2 : eng.width / 2;
        const targetId = this.reach!.cameraTargetId;
        const lmcClose = REACH_ROUTE.stops.some(stop => stop.legacyMaintenance
          && stop.blackHolePresentation && stop.id === targetId);
        const fullWidth = view?.totalPanoramaWidth ?? eng.width;
        const target = lmcClose || cosmicFinale ? primaryCenter - fullWidth / 2
          : reachCompositionTarget(this.reach!.countdown.destinationId, primaryWidth, primaryCenter, fullWidth);
        this.compositionShiftX = this.compositionInitialized
          ? this.compositionShiftX + (target - this.compositionShiftX) * (1 - Math.exp(-dt / 2))
          : target;
      }
      this.compositionInitialized = true;
      eng.setCompositionShift(this.compositionShiftX);
    }
    if (this.reach && this.panoramaSync) {
      const countdown = this.reach.countdown;
      const position = this.camera.position;
      const orientation = this.camera.quaternion;
      this.panoramaSync.publish({
        jd: this.time.jd, rate: this.time.rate, paused: this.time.paused,
        starId: this.universe.current.starId,
        position: [position.x, position.y, position.z],
        orientation: [orientation.x, orientation.y, orientation.z, orientation.w],
        referenceId: this.camera.reference!.id, targetId: this.reach.cameraTargetId,
        destinationId: countdown.destinationId, phase: countdown.phase, secondsLeft: countdown.secondsLeft,
        compositionShiftX: this.compositionShiftX,
        encounterProgress: this.reach.encounterProgress,
        finale: cosmicFinale?.seconds,
        finaleDurations: cosmicFinale ? this.reach.cosmicScaleClock.durations : undefined,
        ...this.panoramaBodyTurn(this.reach.bodyPresentationTurn),
        cruiseElapsed: this.reach.cruiseElapsed,
        ...this.panoramaEncounterSubject(this.reach.encounterSubject),
        nearEarthPlacements: captureNearEarth(this.universe),
        activeRecipeKey: this.reach.activeRecipeKey,
        stellarPhotosphere: this.panoramaStellarPhotosphere(countdown.destinationId, countdown.phase),
      });
    }
    if (renderReadiness.enabled && this.reach) this.markObservationReadiness(fovRad);
    if (this.reach && now - this.lastReachSave >= 30_000) this.checkpointReach();
    this.reachCountdown?.update(now);
    this.reachOdometer?.update(now);
    if (this.reachTestStatus && this.reach && now - this.lastReachTestStatus >= 250) {
      this.lastReachTestStatus = now;
      const state = this.reach.capture();
      const destination = state.odometer?.leg?.toId ?? state.destinationId;
      const label = REACH_ROUTE.stops.find((stop) => stop.id === destination)?.label ?? destination;
      const source = REACH_ROUTE.stops[0].label ?? REACH_ROUTE.stops[0].id;
      const queue = this.reach.queueStatus;
      this.reachTestStatus.textContent = this.reachQueueError ?? (queue
        ? `QUEUE ${queue.index}/${queue.count} ${label} | ${queue.complete ? 'COMPLETE' : state.phase.kind}`
        : `TEST ${source} to ${label} | ${state.direction} | ${state.phase.kind}`);
    }
    this.aimAtPin(dt, fovRad, eng.width / Math.max(1, eng.height));
    // backdrop bookkeeping: start circling once the return flight has arrived; any other flight
    // (or re-targeting) stops the auto-orbit, which ends the backdrop
    if (this.backdropPending && !this.camera.autopilot) {
      this.backdropPending = false;
      this.camera.autoOrbit = BACKDROP_ORBIT;
      this.backdrop = true;
    }
    if (this.backdrop && this.camera.autoOrbit === 0) this.backdrop = false;
    this.checkFrameSwitch(dt);
    eng.camera.quaternion.copy(this.camera.quaternion);
    eng.camera.position.set(0, 0, 0);
    eng.camera.updateMatrixWorld();
    const lensTarget = shared?.targetId ?? this.reach?.cameraTargetId;
    const lensProgress = shared?.encounterProgress ?? this.reach?.encounterProgress ?? 0;
    const craft = REACH_MODE && isReachCraft(lensTarget) ? this.universe.get(lensTarget) : undefined;
    const craftLens = craft ? reachCraftLens(craft.id, this.camera.position.distanceTo(craft.position), craft.radius) : 1;
    const zoom = craft ? craftLens : reachV14TransientZoom(lensTarget, lensProgress);
    if (eng.camera.zoom !== zoom) {
      eng.camera.zoom = zoom;
      eng.camera.updateProjectionMatrix();
    }

    const camPos = this.camPosTmp.copy(this.camera.position);
    const star = this.universe.star;
    const sunRel = new Vector3().copy(star.position).sub(camPos);
    const pxPerRad = eng.height * zoom / 2 / Math.tan(fovRad / 2);
    const s = this.settings;
    this.universe.toParsecs(camPos, this.camPc);

    // Galaxy-scale bookkeeping
    this.galaxyCheckAcc += dt;
    const galaxyStarted = this.arrivalTrace ? performance.now() : 0;
    if (this.galaxyCheckAcc >= 0.12) {
      this.galaxyCheckAcc = 0;
      this.updateGalaxyScale(false);
    }
    const galaxyMs = galaxyStarted ? performance.now() - galaxyStarted : 0;

    // Renderables
    const ov = this.tourOverrides;
    this.updateGhost(dt);
    if (this.pulse?.active) this.pulse.update(dt, camPos, pxPerRad);
    this.updateFill(dt);
    const g = this.ghost;
    const bodyTargetId = shared?.targetId ?? this.reach?.cameraTargetId;
    const bodyTurn = shared ? shared.observationTurn ? { degrees: shared.observationTurn, bodyId: shared.observationTurnBodyId } : null
      : this.reach?.bodyPresentationTurn ?? null;
    for (const { id } of REACH_ROUTE_BODIES) {
      const body = this.universe.get(id);
      if (body) turnReachV17Body(id, bodyTargetId, shared?.encounterProgress ?? this.reach?.encounterProgress ?? 0,
        _bodyToSun.copy(body.position).sub(star.position), body.rotation, bodyTurn?.degrees ?? 0, bodyTurn?.bodyId);
    }
    const bodyClock = !REACH_V18_BATCH2 ? null : shared ? v18BodyClock(shared.encounterMotion, shared.encounterSeconds)
      : v18BodyClock(this.reach?.encounterSubject?.motion, this.reach?.encounterSubject?.seconds);
    const bodiesStarted = this.arrivalTrace ? performance.now() : 0;
    this.bodies.update(camPos, this.camera.quaternion, eng.camera, eng.height,
      craftLens === 1 ? fovRad : 2 * Math.atan(Math.tan(fovRad / 2) / craftLens), star.position, star.radius, this.sunColor, this.time.t / 3600, {
      craftAttitude: REACH_MODE ? (body) => reachCraftAttitude(body, this.time.jd) : undefined,
      prepareCraft: REACH_MODE ? (probe) => eng.prepareEncounterProgram(probe) : undefined,
      atmospheres: s.atmospheres, clouds: ov.clouds ?? s.clouds, rings: s.rings, shadows: s.shadows, imagery: s.imagery,
      tileCameras: eng.tileCameras,
      upcoming: bodyTargetId,
      smallBody: REACH_V18_BATCH2 ? (id, toSun) => v18BodyState(id as ReachV18Batch2Encounter, toSun,
        bodyClock?.id === id ? bodyClock.seconds : -V18_CLOCK_LEAD) : undefined,
      fill: this.fillOut.size ? this.fillOut : null,
      ghost: g ? { id: g.body.id, alpha: g.alpha * g.alpha * (3 - 2 * g.alpha) } : null,
    });
    this.saturnRings?.update(this.bodies.byId.get('saturn'), { camPos, sunPos: star.position, sunColor: this.sunColor, rings: s.rings,
      simSeconds: this.time.t, encounterSeconds: bodyClock?.id === SATURN_RINGS_ENCOUNTER ? bodyClock.seconds : null });
    this.surfacePreview?.render(this.bodies.byId.get('mars'), this.bodies.byId.get('perseverance'));
    const eligibleMeshes = this.arrivalTrace && this.universe.current.starId === 'c64548'
      ? this.bodies.views.filter((view) => view.meshVisible).map((view) => view.body.id).join(',') : '';
    const visualDestinationId = shared?.destinationId ?? this.reach?.countdown.destinationId;
    const visualPhase = shared?.phase ?? this.reach?.countdown.phase;
    const activeStop = REACH_ROUTE.stops.find((stop) => stop.id === visualDestinationId)
      ?? REACH_ROUTE.stops[0];
    const activeRef = activeStop ? destinationRef(activeStop) : null;
    const productionSingleStar = REACH_MODE && !REACH_PREVIEW_ROUTE && !REACH_PILOT
      && activeRef?.kind === 'star' && this.universe.current.starId === activeRef.starId;
    const hideGeneratedBodies = (REACH_HIDE_ENCOUNTER_PLANETS
      && this.universe.current.starId === REACH_STAR_ENCOUNTER_ID) || productionSingleStar;
    if (hideGeneratedBodies && this.universe.current.starId !== ALPHA_SYSTEM_ID) {
      suppressProximaPlanetMeshes(this.bodies.views, star.id);
    }
    const bodiesMs = bodiesStarted ? performance.now() - bodiesStarted : 0;
    // Primary and followers both read the upcoming destination from the shared voyage state.
    if (visualDestinationId && this.lensingStops.has(visualDestinationId)) this.engine.prepareLensing(visualDestinationId);
    // The first stellar system after a start in deep space links the shared star and corona programs
    // on its first frame; prepare them once while the voyage is heading to another system.
    if (!this.stellarProgramsRequested && (visualPhase === 'CRUISE' || visualPhase === 'NEXT')
      && activeStop && destinationSystem(activeStop) !== this.universe.current.starId) {
      this.stellarProgramsRequested = true;
      renderReadiness.mark('stellar-programs', 'requested');
      const started = performance.now();
      this.engine.prepareEncounterProgram(stellarProgramProbe())?.then(() => {
        renderReadiness.mark('stellar-programs', 'program-ready');
        renderReadiness.note('stellar-programs', 'compileMs', performance.now() - started);
      }, () => {});
    }
    this.updateLensing(fovRad, now, visualPhase);
    this.points.setPixelRatio(eng.pixelRatio);
    this.points.update(star.position, camPos, this.starLuminosity, hideGeneratedBodies);
    this.starPoints.setPixelRatio(eng.pixelRatio);
    const nextStop = activeStop;
    const nextRef = nextStop ? destinationRef(nextStop) : null;
    const starCruise = nextStop?.profile === 'star'
      && visualPhase === 'NEXT'
      && nextRef?.kind === 'star'
      && this.universe.current.starId === nextRef.starId;
    const starView = this.bodies.byId.get(star.id);
    const starRadiusPx = starView?.apparentRadiusPx ?? 0;
    const starAppearance = reachPilotStarAppearance(this.universe.current.catalogIndex,
      starRadiusPx, !!starCruise, REACH_NO_CORONA_BLEND);
    const activeRecipeKey = shared?.activeRecipeKey ?? this.reach?.activeRecipeKey;
    this.integrationTrace.destinationId = visualDestinationId ?? null;
    this.integrationTrace.phase = visualPhase ?? null;
    this.integrationTrace.recipe = activeRecipeKey ?? null;
    const visitRecipeRevision = Number(activeRecipeKey?.split('@')[1] ?? 1);
    const presentation = nextRef?.kind === 'star' && this.universe.current.starId === nextRef.starId
      ? (REACH_V18_SUCCESSOR_RUNTIME && nextStop
        ? effectiveStarPresentation(nextStop, visitRecipeRevision) : nextStop?.starPresentation) : undefined;
    const syncedStellar = shared?.stellarPhotosphere;
    // The photosphere belongs to its own star: bind it only while that star's system is the one drawn, never to
    // the departing system's star during the countdown before an interstellar switch.
    const stellarStarCurrent = (destinationId: string) => {
      const stop = REACH_ROUTE.stops.find(entry => entry.id === destinationId);
      return !!stop && destinationSystem(stop) === this.universe.current.starId;
    };
    const photosphereVisit = syncedStellar && (syncedStellar.attached || syncedStellar.seconds > 0)
      ? { destinationId: syncedStellar.destinationId, revision: syncedStellar.revision, seconds: syncedStellar.seconds }
      : shared ? null : this.reach?.integratedStellarPhotosphereVisit ?? null;
    const photosphereUpcomingBinding = syncedStellar && !syncedStellar.attached && syncedStellar.seconds === 0
      ? stellarPhotosphereBinding(syncedStellar.destinationId, syncedStellar.revision)
      : !shared && this.stellarPhotosphereHost && this.reach && (visualPhase === 'NEXT' || visualPhase === 'CRUISE')
        ? this.reach.integratedStellarPhotosphereUpcoming(visualDestinationId ?? '') : null;
    // Followers attach when the primary has; the primary attaches as soon as the compiled photosphere is ready,
    // from the final approach on, so the observation timer never swaps the star's implementation.
    const photosphereShouldAttach = shared ? !!syncedStellar?.attached : !!photosphereVisit;
    if (this.stellarPhotosphereHost) {
      // Barnard's measured temperature and radius replace the catalogue values for its visit. The override is set
      // once, normally while cruising toward the star so the system is generated with it at the switch; it is
      // cleared only after the system has been left. Reapplying it each frame would regenerate the system and
      // every body view per frame, leaving the photosphere bound to a disposed view.
      const measuredFor = (photosphereVisit ? stellarPhotosphereBinding(photosphereVisit.destinationId, photosphereVisit.revision) : null)
        ?? photosphereUpcomingBinding;
      const measuredStop = measuredFor?.applyMeasured && measuredFor.profile.measured
        ? REACH_ROUTE.stops.find(entry => entry.id === measuredFor.destinationId) : undefined;
      const measuredSystem = measuredStop ? destinationSystem(measuredStop) : null;
      if (measuredSystem && this.stellarMeasuredSystem !== measuredSystem) {
        const m = measuredFor!.profile.measured!;
        if (this.stellarMeasuredSystem && this.stellarMeasuredSystem !== this.universe.current.starId)
          this.universe.setStellarMeasuredOverride(this.stellarMeasuredSystem, null);
        this.universe.setStellarMeasuredOverride(measuredSystem, { temperature: m.temperatureK, radiusSolar: m.radiusSolar });
        this.stellarMeasuredSystem = measuredSystem;
        // Already inside the system (a restored visit): rebuild its renderables once.
        if (measuredSystem === this.universe.current.starId) this.loadSystemRenderables(this.universe.system(measuredSystem));
      } else if (!measuredSystem && this.stellarMeasuredSystem && this.stellarMeasuredSystem !== this.universe.current.starId) {
        this.universe.setStellarMeasuredOverride(this.stellarMeasuredSystem, null);
        this.stellarMeasuredSystem = null;
      }
      const targetView = this.bodies.byId.get(star.id) ?? starView;
      const geo = targetView?.surface?.geometry as import('three').SphereGeometry | undefined;
      const visitBinding = photosphereVisit && stellarStarCurrent(photosphereVisit.destinationId)
        ? stellarPhotosphereBinding(photosphereVisit.destinationId, photosphereVisit.revision) : null;
      const upcomingBinding = !visitBinding && photosphereUpcomingBinding
        && stellarStarCurrent(photosphereUpcomingBinding.destinationId) ? photosphereUpcomingBinding : null;
      const binding = visitBinding ?? upcomingBinding;
      if (binding && targetView?.surface && geo) {
        this.stellarPhotosphereHost.adopt(binding, targetView, geo);
        this.stellarPhotosphereHost.preparePrograms();
        if (visitBinding && photosphereShouldAttach && this.stellarPhotosphereHost.ready) {
          this.stellarPhotosphereHost.attach();
          this.stellarPhotosphereHost.update(photosphereVisit!.seconds);
        }
      } else {
        this.stellarPhotosphereHost.dispose();
      }
    }
    const photosphereActive = this.stellarPhotosphereHost?.active ?? false;
    // Wall-clock phase stays smooth when simulation time accelerates and agrees across panorama windows.
    const [driftX, driftY, driftZ] = presentation && !photosphereActive ? reachStarVisualDrift(Date.now() / 1000) : [0, 0, 0];
    if (star.data.appearance.kind === 'star' && starView?.surfaceMat) {
      starView.surfaceMat.uniforms.uIntensity.value = 0.75 * starAppearance.discScale;
      starView.surfaceMat.uniforms.uDrift.value.set(driftX, driftY, driftZ);
      starView.surfaceMat.uniforms.uMotionStrength.value = presentation?.surfaceMotion ?? 0;
      starView.surfaceMat.uniforms.uColorWarmth.value = presentation?.colorWarmth ?? 0;
    }
    if (starView?.coronaMat) {
      starView.coronaMat.uniforms.uDrift.value.set(driftX, driftY, driftZ);
      starView.coronaMat.uniforms.uMotionStrength.value = presentation?.coronaMotion ?? 0;
      starView.coronaMat.uniforms.uColorWarmth.value = presentation?.colorWarmth ?? 0;
    }
    if (starCruise && !REACH_NO_CORONA_BLEND && starView?.coronaMat)
      starView.coronaMat.uniforms.uIntensity.value *= starAppearance.coronaScale;
    const alphaEncounter = REACH_MODE && (REACH_ALPHA_PREVIEW
      || this.universe.current.starId === ALPHA_SYSTEM_ID
      || visualDestinationId === REACH_ALPHA_DESTINATION_ID);
    if (alphaEncounter && this.universe.current.starId === ALPHA_SYSTEM_ID) {
      const aView = this.bodies.byId.get(`s${ALPHA_A_INDEX}-star`);
      const bView = this.bodies.byId.get(`s${ALPHA_B_INDEX}-star`);
      if (!aView || !bView) throw new Error('Alpha Centauri preview is missing a stellar renderer');
      const aAppearance = reachPilotStarAppearance(ALPHA_A_INDEX, aView.apparentRadiusPx, true, false);
      const bAppearance = reachPilotStarAppearance(ALPHA_B_INDEX, bView.apparentRadiusPx, true, false);
      const [x, y, z] = reachStarVisualDrift(Date.now() / 1000);
      for (const [view, appearance] of [[aView, aAppearance], [bView, bAppearance]] as const) {
        const isB = view === bView;
        if (view.surfaceMat) {
          view.surfaceMat.uniforms.uIntensity.value = (isB ? 0.62 : 0.75) * appearance.discScale;
          view.surfaceMat.uniforms.uDrift.value.set(x, y, z);
          view.surfaceMat.uniforms.uMotionStrength.value = 0.6;
          view.surfaceMat.uniforms.uColorWarmth.value = isB ? 0.27 : 0;
        }
        if (view.coronaMat) {
          view.coronaMat.uniforms.uIntensity.value *= appearance.coronaScale;
          view.coronaMat.uniforms.uDrift.value.set(x, y, z);
          view.coronaMat.uniforms.uMotionStrength.value = 0.2;
          view.coronaMat.uniforms.uColorWarmth.value = isB ? 0.18 : 0;
        }
      }
      this.starPoints.update(this.camPc, -1, ALPHA_A_INDEX, aAppearance.pointOpacity, aView.relPos,
        { index: ALPHA_B_INDEX, opacity: bAppearance.pointOpacity, direction: bView.relPos });
    } else if (alphaEncounter) {
      const binary = this.universe.system(ALPHA_SYSTEM_ID);
      binary.update(this.time.jd, this.time.t);
      const a = binary.get(`s${ALPHA_A_INDEX}-star`)!;
      const b = binary.get(`s${ALPHA_B_INDEX}-star`)!;
      this.starPoints.update(this.camPc, -1, ALPHA_A_INDEX, 1,
        alphaPointDirection(binary, a, this.universe.current.origin, camPos),
        { index: ALPHA_B_INDEX, opacity: 1,
          direction: alphaPointDirection(binary, b, this.universe.current.origin, camPos) });
    } else {
      const targetId = shared?.targetId ?? this.reach?.cameraTargetId ?? '';
      const index = this.duplicateCatalogueStars.get(targetId);
      const progress = (shared ? shared.encounterProgress : this.reach?.encounterProgress) ?? 0;
      const miraCandidate = targetId === 'l-v16-mira'
        && (shared ? shared.encounterMotion : this.reach?.encounterSubject?.motion) === MIRA_CAMERA_MOTION;
      const cueVisible = miraCandidate || targetId === 'l-v16-red-rectangle'
        || (targetId === 'l-v16-r-aquarii' && (this.developerEncounterView?.opacity ?? 0) > 0.04)
        || (targetId === 'l-v12-ngc404' && progress < 0.255
          && this.camPc.distanceTo(MIRACH_PC) < 120);
      const obscuredBinary = index !== undefined && cueVisible
        ? { index, opacity: 0, direction: this.starPoints.direction(index) } : null;
      this.starPoints.update(this.camPc, starAppearance.hideIndex,
        starAppearance.targetIndex, starAppearance.pointOpacity,
        starCruise ? starView?.relPos ?? null : null, obscuredBinary);
    }
    this.procPoints.update(this.camPc, eng.pixelRatio, this.universe.current.starId, dt);
    // During departure the countdown describes the next destination. Keep
    // using the current camera target so the outgoing photograph can recede.
    const imageStop = this.encounterImage ? REACH_ROUTE.stops.find(
      stop => stop.id === (shared?.targetId ?? this.reach?.cameraTargetId)) : undefined;
    const imageRef = imageStop ? destinationRef(imageStop) : null;
    const imageIndex = imageRef?.kind === 'galaxy' && imageStop?.encounterImage
      ? reachGalaxyIndex(this.universe.galaxies, imageRef.galaxyId) : null;
    const imageLandmark = imageRef?.kind === 'landmark' && imageStop?.encounterImage
      ? this.universe.landmark(imageRef.landmarkId) : undefined;
    const imageModel = imageLandmark ? { center: imageLandmark.positionPc, radius: imageLandmark.def.radiusPc }
      : imageIndex === null ? null : this.universe.galaxies.model(imageIndex);
    const imageMix = this.encounterImage?.update(!imageModel || !imageStop?.encounterImage ? null : {
      imageId: imageStop.encounterImage, model: imageModel,
      departing: visualPhase === 'CRUISE',
    }, this.camPc) ?? 0;

    const developerTargetId = shared?.targetId ?? this.reach?.cameraTargetId;
    const developerTarget = this.developerEncounterTarget(developerTargetId);
    // Departure ('CRUISE' countdown) already names the next stop, so preparation starts there.
    const subject = developerTarget && developerTarget.developerEncounter
      ? (shared ? shared.encounterMotion !== undefined
        ? { motion: shared.encounterMotion, seconds: shared.encounterSeconds ?? 0 } : null
        : this.reach?.encounterSubject ?? null) : null;
    const recipeRevision = activeRecipeKey?.split('@')[1];
    const bootesSurvey = developerTarget?.developerEncounter === 'bootes-void'
      && useBootesSurveyPopulation(recipeRevision ? Number(recipeRevision) : undefined, subject?.motion);
    const comaSurvey = developerTarget?.developerEncounter === 'coma-inside-crowd'
      && useComaSurveyPopulation(recipeRevision ? Number(recipeRevision) : undefined, subject?.motion);
    const surveyEncounter: ReachSurveyEncounter | null = bootesSurvey ? 'bootes-void' : comaSurvey ? 'coma-inside-crowd' : null;
    this.surveyEncounterView?.prepareUpcoming(surveyEncounter, !!surveyEncounter && (visualPhase === 'NEXT' || visualPhase === 'CRUISE'));
    this.developerEncounterView?.prepareUpcoming(surveyEncounter ? null : developerTarget?.id ?? null,
      surveyEncounter ? null : developerTarget?.developerEncounter ?? null, visualPhase === 'NEXT' || visualPhase === 'CRUISE');
    if (developerTarget && developerTarget.developerEncounter) {
      const ref = destinationRef(developerTarget);
      const progress = shared ? shared.encounterProgress ?? 0 : this.reach?.encounterProgress ?? 0;
      if (ref.kind === 'galaxy') {
        const model = this.universe.galaxies.model(reachGalaxyIndex(this.universe.galaxies, ref.galaxyId));
        const pole = new Vector3().setFromMatrix3Column(model.basis, 1).normalize();
        this.developerEncounterView!.update(developerTarget.developerEncounter, model.center, model.radius, this.camPc, pxPerRad,
          eng.pixelRatio, progress, 1, pole, model);
      } else if (ref.kind === 'landmark') {
        const landmark = this.universe.landmark(ref.landmarkId)!;
        // The Stream can start inside its visibility radius. Its fade waits 0.55 s into the
        // cruise for the existing shader preparation, timed on the authoritative cruise clock
        // (saved with the journey and shared with followers) in every route.
        let reveal = 1;
        if (developerTarget.developerEncounter === 'magellanic-stream' && visualPhase === 'NEXT') {
          const elapsed = shared ? shared.cruiseElapsed ?? 0 : this.reach!.cruiseElapsed;
          reveal = reachEncounterEase((elapsed - .55) / 1.1);
        }
        // The Sun and the neighbouring stops lie inside the Radcliffe Wave, so distance alone cannot fade it.
        if (developerTarget.developerEncounter === 'radcliffe') {
          const remaining = shared?.secondsLeft ?? this.reach!.countdown.secondsLeft;
          if (visualPhase === 'NEXT') reveal = reachEncounterEase((8 - remaining) / 4);
          if (visualPhase === 'CRUISE') reveal = reachEncounterEase(remaining / 2.5);
        }
        if (surveyEncounter) {
          this.developerEncounterView?.dispose();
          this.surveyEncounterView!.update(surveyEncounter, landmark.positionPc, landmark.def.radiusPc, this.camPc, pxPerRad,
            eng.pixelRatio, reveal, subject?.seconds, eng.height);
        } else {
          this.surveyEncounterView?.dispose();
          this.developerEncounterView!.update(developerTarget.developerEncounter, landmark.positionPc, landmark.def.radiusPc,
            this.camPc, pxPerRad, eng.pixelRatio, progress, reveal, undefined, undefined, subject ?? undefined);
        }
      } else if (isReachStage3Encounter(developerTarget.developerEncounter)) {
        const body = this.universe.get(developerTargetId!);
        if (body) {
          const center = body.position.clone().add(this.universe.current.origin).divideScalar(PARSEC_KM);
          const radius = reachStage3BodyRadiusKm(developerTarget.developerEncounter) / PARSEC_KM;
          this.developerEncounterView!.update(developerTarget.developerEncounter, center, radius, this.camPc,
            pxPerRad, eng.pixelRatio, progress);
        } else this.developerEncounterView!.dispose();
      }
    } else {
      this.developerEncounterView?.dispose();
      this.surveyEncounterView?.dispose();
    }
    const effectOpacity = Math.max(this.developerEncounterView?.opacity ?? 0, this.surveyEncounterView?.opacity ?? 0);
    const treatment = developerTarget && developerTarget.developerEncounter;
    // The review uses the Cepheid distance. Hide the inherited, farther NGC 55 sprite
    // while the authored view of the same galaxy is present.
    const ngc55 = treatment === 'ngc55-hii' && effectOpacity > 0.04
      ? reachGalaxyIndex(this.universe.galaxies, 'g15') : -1;
    // M86's inherited catalogue distance differs from the bridge's adopted
    // Virgo distance. Suppress its duplicate only while the bridge is visible.
    const m86 = treatment === 'virgo-bridge' && effectOpacity > 0
      ? reachGalaxyIndex(this.universe.galaxies, 'g28') : -1;
    // The V12 scene already draws an illustrative host next to UCD1. The named M60
    // sprite can still draw beside that host at the much wider historical endpoint.
    const m60 = treatment === 'm60-ucd1' && effectOpacity > 0.04
      && (shared ? shared.encounterMotion : this.reach?.encounterSubject?.motion) === M60_UCD1_CAMERA_MOTION
      ? reachGalaxyIndex(this.universe.galaxies, 'g27') : -1;
    // At the V13 landmark distance, the displaced M49 catalogue core shows inside
    // the shell field. The cloud fade alone does not suppress that distant sprite.
    const m49 = treatment === 'm49-shells' && effectOpacity > 0.04
      && (shared ? shared.encounterMotion : this.reach?.encounterSubject?.motion) === M49_CAMERA_MOTION
      ? reachGalaxyIndex(this.universe.galaxies, 'g26') : -1;
    const replacedGalaxy = Math.max(m86, ngc55, m60, m49);
    this.galaxySprites.update(this.camPc, pxPerRad, eng.pixelRatio, this.galaxyBoost,
      replacedGalaxy >= 0 ? replacedGalaxy : this.universe.currentGalaxy ?? -1);
    const binary = (treatment === 'smcx1-warp' || treatment === 'vfts352-contact'
      || treatment === 'm33-eclipse' || treatment === 'ar-scorpii') && effectOpacity > 0
      ? this.universe.landmark(developerTargetId!) : undefined;
    const binaryDistance = binary?.positionPc.distanceTo(this.camPc) ?? 0;
    const binaryRadius = binary?.def.radiusPc ?? 0;
    this.starPoints.setReachBinaryRange(binaryDistance, binaryRadius);
    this.procPoints.setReachBinaryRange(binaryDistance, binaryRadius);
    const lmcPair = REACH_ROUTE.stops.some(stop => stop.legacyMaintenance
      && stop.blackHolePresentation && stop.id === developerTargetId);
    for (const cloud of this.clouds.values()) {
      let opacity = cloud.galaxyIndex === imageIndex
        ? 1 - (imageStop?.encounterImage === 'sombrero-optical' ? .965 : 1) * imageMix : 1;
      if (lmcPair && (cloud.galaxyIndex === 3 || cloud.galaxyIndex === 0))
        opacity *= developerTargetId === 'lmcx3' && cloud.galaxyIndex === 0 ? .82 : .32;
      if (treatment && isReachStage3Encounter(treatment)
        && developerTargetId === `galaxy:g${cloud.galaxyIndex}`) opacity *= 1 - effectOpacity;
      if (cloud.galaxyIndex === ngc55) opacity *= 1 - effectOpacity;
      if (cloud.galaxyIndex === m86) opacity = 0;
      if (treatment === 'm82-wind' && cloud.galaxyIndex === 20) opacity *= 1 - effectOpacity;
      if (treatment === 'sagittarius-stream' && cloud.galaxyIndex === 0) opacity *= 1 - 0.55 * effectOpacity;
      if (treatment === 'markarian-chain') opacity *= 1 - 0.97 * effectOpacity;
      if (treatment === 'm33-eclipse' && cloud.galaxyIndex === 2) opacity *= 1 - 0.74 * effectOpacity;
      if (treatment === 'm77-cone' && cloud.galaxyIndex === 38) opacity *= 1 - 0.98 * effectOpacity;
      if (treatment === 'sn1885-absorption' && cloud.galaxyIndex === 1) opacity *= 1 - 0.97 * effectOpacity;
      if (treatment === 'm49-shells' && cloud.galaxyIndex === 26) opacity *= 1 - 0.92 * effectOpacity;
      if (treatment === 'fermi-bubbles' && cloud.galaxyIndex === 0) opacity *= 1 - 0.82 * effectOpacity;
      if (treatment === 'boomerang-outflow' && cloud.galaxyIndex === 0) opacity *= 1 - 0.29 * effectOpacity;
      if (treatment === 'guitar-nebula' && cloud.galaxyIndex === 0) opacity *= 1 - 0.42 * effectOpacity;
      if (treatment === 'milky-way-exterior' && cloud.galaxyIndex === 0) opacity *= 1 - effectOpacity;
      if (treatment === 'ar-scorpii' && cloud.galaxyIndex === 0) opacity *= 1 - 0.80 * effectOpacity;
      if (treatment === 'ck-vul' && cloud.galaxyIndex === 0) opacity *= 1 - 0.65 * effectOpacity;
      if (treatment === 'double-pulsar' && cloud.galaxyIndex === 0) opacity *= 1 - 0.88 * effectOpacity;
      if (treatment && isReachV17Encounter(treatment) && cloud.galaxyIndex === 0)
        opacity *= 1 - effectOpacity * reachV17Quiet(treatment,
          (shared ? shared.encounterProgress : this.reach?.encounterProgress) ?? 0);
      // The resolved Large Magellanic Cloud lies right behind the star.
      if (treatment === 'wasp121' && cloud.galaxyIndex === 3) opacity *= 1 - effectOpacity;
      if (treatment === 'wlm-sparse' && cloud.galaxyIndex === 9) opacity *= 1 - effectOpacity;
      if (treatment === 'm60-ucd1' && cloud.galaxyIndex === 27) opacity *= 1 - effectOpacity;
      if (treatment === 'barnard-dust' && cloud.galaxyIndex === 7) opacity *= 1 - effectOpacity;
      if (treatment === 'ngc5474-offset' && cloud.galaxyIndex === 22) opacity *= 1 - effectOpacity;
      // A longer lens on a spacecraft must not blow the Milky Way's star clouds up into soft discs.
      cloud.update(this.camPc, pxPerRad / craftLens, eng.pixelRatio, s.milkyWay, opacity);
    }
    const hidePhoto = effectOpacity < 0.15 ? undefined
      : treatment === 'barnard68' ? 'l-m8' // It would look like glowing gas inside the cloud.
      : treatment === 'sn1987a-shock' ? 'l-sn1987a' : treatment === 'ngc602-nursery' ? 'l-ngc602'
        : treatment === 'eta-homunculus' ? 'l-carina' : treatment === 'sn1885-absorption' ? 'l-sandr' : undefined;
    this.landmarkSprites.update(this.camPc, pxPerRad, this.universe.current.starId,
      (gi) => this.galaxySprites.apparent(gi).ratio, hidePhoto);
    this.nebulaClouds.update(this.camPc, pxPerRad, eng.pixelRatio, this.landmarkSprites.k,
      this.landmarkSprites.mesh.visible, hidePhoto);
    if (REACH_MODE) this.updateAlphaMarkers();
    // bottom-left credit: streamed planetary imagery first, otherwise a resolved landmark photograph
    this.ui.earthCredit = this.bodies.byId.get('earth')?.earthCredit ?? null;
    if (this.bodies.imageryCredit) this.ui.setImageryCredit(this.bodies.imageryCredit);
    else {
      this.camForward.set(0, 0, -1).applyQuaternion(this.camera.quaternion);
      const photo = this.landmarkSprites.photoCredit(this.camForward);
      this.ui.setImageryCredit(photo ? _('Fotoğraf: {source}', { source: photo }) : null, true);
    }
    // LOD hand-over between the detailed local volume and the aggregated far-universe tiers
    const dSunPc = this.camPc.length();
    this.galaxySprites.setFade(localFade(dSunPc));
    // Keep the far survey field visible while the quasar's continuum and shell are resolved.
    const farBackgroundGain = treatment === 'j0313-shell' ? 1 - 0.72 * effectOpacity
      : treatment === 'at2022tsd-flares' ? 1 - 0.78 * effectOpacity
      : treatment === 'ngc1052df2-clusters' ? 1 - 0.46 * effectOpacity : 1;
    this.farSprites.forEach((sp, k) => {
      sp.setFade(this.farUniverse.tiers[k].fade(dSunPc) * farBackgroundGain);
      sp.update(this.camPc, pxPerRad, eng.pixelRatio, this.galaxyBoost, -1);
    });
    const orbitStarted = this.arrivalTrace ? performance.now() : 0;
    const charikloLines = REACH_V18_BATCH2 ? 1 - MathUtils.smoothstep(this.bodies.byId.get('chariklo')?.apparentRadiusPx ?? 0, 6, 40) : 1;
    this.orbits.update(camPos, !(REACH_MODE && this.universe.current.starId === ALPHA_SYSTEM_ID)
      && !hideGeneratedBodies && !lmcPair && !this.cosmicFinaleRef
      && (ov.orbits ?? (s.orbits || this.backdrop || this.backdropPending)),
      ov.moonOrbits ?? s.moonOrbits, pxPerRad / craftLens, (id) => this.bodies.byId.get(id)?.apparentRadiusPx ?? 0,
      this.selected?.id ?? null, REACH_MODE && this.universe.current.starId === 'c0',
      cosmicScaleOrbitLineScale(this.cosmicFinaleRef, charikloLines));
    const orbitMs = orbitStarted ? performance.now() - orbitStarted : 0;
    this.trajectories.update(camPos, this.time.jd, this.missions.lookup, s.orbits, eng.width * eng.pixelRatio, eng.height * eng.pixelRatio);
    this.belts.update(this.time.t, sunRel, eng.pixelRatio, s.belts && !hideGeneratedBodies);

    this.cosmicFinaleRef?.sense(this);

    // Render
    const renderStarted = this.arrivalTrace ? performance.now() : 0;
    if (!this.cosmicFinaleRef?.covers) eng.render();
    this.cosmicFinaleRef?.draw(this);
    if (this.reach?.cosmicScaleActive && this.cosmicFinaleRef?.presentationError)
      this.reach.noteCosmicScaleAssetFailure();
    this.integrationFrames++;
    this.soak?.('frame', this.reach, shared, this.panoramaSync, eng, this.camera, this.cosmicFinaleRef);
    const renderMs = renderStarted ? performance.now() - renderStarted : 0;

    if (this.wantScreenshot) {
      this.wantScreenshot = false;
      this.saveScreenshot();
    }

    // Overlay & UI
    let starSel: StarSelectionScreen | null = null;
    if (this.selectedStar !== null) {
      this.starSel.name = this.universe.starName(this.selectedStar);
      this.universe.starRelative(this.selectedStar, camPos, this.starSel.dir).normalize();
      this.starSel.kind = 'star';
      this.starSel.radiusPx = 0;
      starSel = this.starSel;
    } else if (this.selectedGalaxy !== null) {
      const i = this.selectedGalaxy;
      this.starSel.name = this.universe.galaxies.name(i);
      this.galaxySprites.direction(i, this.starSel.dir);
      this.starSel.kind = 'galaxy';
      this.starSel.radiusPx = Math.min(this.galaxySprites.apparent(i).angRad * pxPerRad, eng.height);
      starSel = this.starSel;
    } else if (this.selectedLandmark !== null) {
      const i = this.selectedLandmark;
      this.starSel.name = this.universe.landmarks[i].def.name;
      this.landmarkSprites.direction(i, this.starSel.dir);
      this.starSel.kind = 'landmark';
      this.starSel.radiusPx = Math.min(this.landmarkSprites.angularRadius(i) * pxPerRad, eng.height);
      starSel = this.starSel;
    }
    const namedStars = this.procPoints.namedStars.length
      ? this.starPoints.namedStars.concat(this.procPoints.namedStars)
      : this.starPoints.namedStars;
    // tour surface pin: world point on the body, hidden when it faces away from us
    const pin = this.pinScreen;
    pin.visible = false;
    if (this.surfacePin) {
      // fade in over 0.6 s, out over 0.5 s
      this.pinAlpha = this.pinLeaving ? this.pinAlpha - dt / 0.5 : Math.min(1, this.pinAlpha + dt / 0.6);
      if (this.pinAlpha <= 0) { this.surfacePin = null; this.pinLeaving = false; this.pinAlpha = 0; }
    }
    if (this.surfacePin) {
      const b = this.universe.get(this.surfacePin.bodyId);
      if (b) {
        const sp = this.surfacePin;
        const n = this.pinDirection(b, sp.lat, sp.lon, !!sp.storm, this.camForward);
        const toCam = new Vector3().copy(camPos).sub(b.position).addScaledVector(n, -b.radius);
        pin.visible = n.dot(toCam) > 0;
        pin.dir.copy(b.position).addScaledVector(n, b.radius).sub(camPos);
        pin.label = _(sp.label);
        pin.alpha = this.pinAlpha;
      }
    }
    this.overlay.draw(this.bodies.views, eng.camera, this.selected, namedStars, starSel, this.uiVisible, s.galaxies ? this.galaxySprites.named : [], this.blackHoleMarkers(camPos), this.landmarkSprites.named, pin.visible ? pin : null,
      eng.projectionMode === 'cylindrical' ? (relative) => this.projectScenePoint(relative) : undefined);
    if (this.reachScale && this.reach?.terminalObservation
      && visualDestinationId === REACH_PREVIEW_ROUTE?.stops[1]?.id && starView)
      this.reachScale.draw(starView, eng.camera, eng.width, eng.height, this.overlay.dpr,
        eng.projectionMode === 'cylindrical' ? (relative) => this.projectScenePoint(relative) : undefined);
    const selDist = this.selected ? this.bodies.byId.get(this.selected.id)?.distance ?? 0 : 0;
    if (!REACH_MODE) this.ui.update(now, dt, selDist);
    else if (this.reach) {
      const flyby = this.reach.observation ? null : this.reach.flybyObservation;
      const observation = this.reach.observation ?? flyby;
      const target = reachInfoTarget(observation, this.panorama?.isPrimaryDisplay !== false, destinationRef);
      const targetSystem = target?.kind === 'star' ? target.starId
        : target?.kind === 'landmark' || target?.kind === 'galaxy' ? 'c0' : target?.systemId;
      const landmarkIndex = target?.kind === 'landmark'
        ? this.universe.landmarks.findIndex((entry) => entry.def.id === target.landmarkId) : -1;
      const body = targetSystem === this.universe.current.starId
        ? target?.kind === 'star' ? this.universe.current.star
          : target?.kind === 'body' ? this.universe.get(target.bodyId) : null
        : null;
      const galaxyIndex = target?.kind === 'galaxy' ? reachGalaxyIndex(this.universe.galaxies, target.galaxyId) : null;
      const spatial = this.developerEncounterView ? observation?.stop.developerEncounter : undefined;
      const motionCard = this.reach.encounterMotionCard;
      const placement = body || landmarkIndex >= 0 || galaxyIndex !== null ? (() => {
        // Let the radio shell and the rotating contact lobes clear the candidate card.
        if (motionCard && (spatial === 'halley-coma' || spatial === 'sn1993j-radio' || spatial === 'vfts352-contact'
          || spatial === 'mira' || spatial === 'taffy'
          || spatial === 'boomerang-outflow' || spatial === 'pa30' || spatial === 'snr0509' || spatial === 'magellanic-stream'
          || spatial === 'ngc4622' || spatial === 'virgo-bridge'
          || spatial === 'rbh1-wake' || spatial === 'ngc4214-cavities' || spatial === 'infinity-rings'
          || spatial === 'n44-superbubble' || spatial === 'snr0540-wind'
          || spatial === 'hh1177-disc' || spatial === 'ngc4522-stripping'
          || spatial === 'virgo-hydrogen' || spatial === 'ngc4625-uv' || spatial === 'ngc5253-radio'
          || spatial === 'fermi-bubbles' || spatial === 'ngc4631-radio-halo'
          || spatial === 'ugc3697-warp' || spatial === 'ngc6240-nuclei' || spatial === 'voorwerp-echo' || spatial === 'radioarc'
          || spatial === 'virgo-jet' || spatial === 'fornax-lobes' || spatial === 'antennae-tails')) {
          const card = reachStage1ReviewInfoPlacement(eng.width, eng.height);
          const narrow = spatial === 'halley-coma' || spatial === 'infinity-rings' || spatial === 'ngc4625-uv' || spatial === 'ngc5253-radio'
            || spatial === 'ngc4631-radio-halo' || spatial === 'virgo-jet'
            || spatial === 'fornax-lobes' || spatial === 'antennae-tails';
          const widthLimit = eng.width / (narrow ? 5 : 4);
          return { ...card, side: 'right' as const, width: Math.min(card.width, widthLimit) };
        }
        if (motionCard && (spatial === 'pds70' || spatial === 'slug' || spatial === 'j1531'
          || spatial === 'markarian-chain' || spatial === 'ngc602-nursery'
          || spatial === 'ngc5474-offset' || spatial === 'ngc247-void' || spatial === 'e0102-bands'
          || (spatial === 'tadpole-tail' && this.reach!.encounterProgress === 1))) {
          const card = reachStage1ReviewInfoPlacement(eng.width, eng.height);
          return { ...card, width: Math.min(card.width, eng.width / (spatial === 'ngc5474-offset' ? 4 : 5)) };
        }
        // A landmark radius expands as the camera closes in. These authored views reserve a fixed card area.
        if (observation?.stop.legacyMaintenance || spatial && (isReachV17Encounter(spatial) || isReachV16Stage4Encounter(spatial) || isReachV16Stage3Encounter(spatial) || isReachV16Stage2Encounter(spatial) || isReachV16Encounter(spatial) || isReachV15Encounter(spatial) || isReachV13Stage1Encounter(spatial) || isReachV13Stage2Encounter(spatial)
          || isReachV13Stage3Encounter(spatial) || isReachV13Stage4Encounter(spatial)
          || isReachV14Stage1Encounter(spatial) || isReachV14Stage2Encounter(spatial)
          || isReachV14Stage3Encounter(spatial) || isReachV14Stage4Encounter(spatial)))
          return reachStage1ReviewInfoPlacement(eng.width, eng.height);
        const landmark = landmarkIndex >= 0 ? this.universe.landmarks[landmarkIndex] : null;
        const relative = galaxyIndex !== null ? this.universe.galaxyRelative(galaxyIndex, camPos)
          : landmark ? this.universe.landmarkRelative(landmarkIndex, camPos)
          : new Vector3().subVectors(body!.position, camPos);
        const projected = this.projectScenePoint(relative);
        const radius = galaxyIndex !== null ? this.galaxySprites.apparent(galaxyIndex).angRad * pxPerRad
          : landmark ? this.landmarkSprites.angularRadius(landmarkIndex) * pxPerRad
          : this.bodies.byId.get(body!.id)?.apparentRadiusPx
            ?? Math.atan2(body!.radius, body!.position.distanceTo(camPos)) * pxPerRad;
        return reachInfoPlacement(projected.x, projected.y, radius,
          eng.width, eng.height, this.reachInfoSide);
      })() : null;
      if (placement) this.reachInfoSide = placement.side;
      const opacity = this.cosmicFinaleRef ? 0 : reachInfoOpacity(observation);
      // Catalogue scene coordinates are Sun-relative. At this scale Earth's orbit is unresolved.
      const earthLocator = placement && spatial === 'milky-way-exterior' && opacity > 0
        ? this.projectScenePoint(camPos.clone().add(this.universe.current.origin).normalize().multiplyScalar(-1e11)) : undefined;
      const wallUtcMs = Date.now();
      const solarRanges = solarEphemeris && observation
        ? solarEphemeris.cardRows(reachNavigationAnchorId(observation.stop.id), reachUtcMsToJdTdb(wallUtcMs, REACH_LONG_EPHEMERIS), wallUtcMs)
        : undefined;
      this.ui.updateReachInfo(body ?? null, target?.kind === 'star' && body ? target.starId : null,
        placement, opacity, landmarkIndex >= 0 ? landmarkIndex : null, galaxyIndex,
        observation?.stop.encounterImage, spatial,
        this.reach.encounterProgress, observation?.stop.id, observation?.stop.legacyMaintenance, earthLocator,
        solarRanges ?? ((LOCAL_171 || REACH_ASTRONOMICAL_PILOT) && observation
          ? (REACH_LONG_EPHEMERIS ? reachConsolidatedDistanceRows : reachExtendedDistanceRows)(observation.stop.id) : undefined),
        solarRanges !== undefined, motionCard ?? undefined, this.reach.encounterArtisticText, flyby !== null);
    }
    if (this.arrivalTrace && this.universe.current.starId === 'c64548') {
      const view = this.bodies.byId.get(star.id);
      const flight = this.camera.autopilot;
      this.arrivalTrace.frame({ ms: performance.now(), intervalMs, frameMs: performance.now() - frameStarted,
        cameraMs, bodiesMs, galaxyMs, orbitMs,
        visibleOrbits: this.orbits.lines.filter((line) => line.line.visible).length,
        visibleMeshes: this.bodies.views.filter((view) => view.meshVisible)
          .map((view) => view.body.id).join(','),
        eligibleMeshes,
        visiblePlanetMeshes: this.bodies.views.filter((view) => view.meshVisible && view.body.id !== star.id)
          .map((view) => view.body.id).join(','),
        geometries: eng.renderer.info.memory.geometries,
        textures: eng.renderer.info.memory.textures,
        programs: eng.renderer.info.programs?.length ?? 0,
        drawCalls: eng.renderer.info.render.calls,
        renderMs, distanceKm: view?.distance ?? 0, radiusPx: starRadiusPx,
        point: starAppearance.targetIndex !== -1,
        pointOpacity: starAppearance.targetIndex !== -1 ? starAppearance.pointOpacity : 0,
        corona: view?.corona?.visible ?? false,
        coronaIntensity: view?.coronaMat?.uniforms.uIntensity.value ?? 0,
        mesh: view?.meshVisible ?? false,
        phase: this.reach?.countdown.phase ?? 'none', flightS: flight ? flight.duration - flight.t : null,
        visibility: document.visibilityState },
      this.camera.position, this.camera.quaternion);
    }
    if (this.sgraDiagnostics && now - this.sgraLastDiagnostic >= 1000) {
      this.sgraLastDiagnostic = now;
      this.sgraDiagnostics.textContent = JSON.stringify({ ...this.reach?.sagittariusPreviewStatus,
        fps: this.sgraFrameIntervals.length
          ? 1000 * this.sgraFrameIntervals.length
            / this.sgraFrameIntervals.reduce((sum, interval) => sum + interval, 0) : null,
        viewport: [eng.width, eng.height],
        drawingBuffer: [eng.renderer.domElement.width, eng.renderer.domElement.height],
        quality: eng.blackHole.quality, lensing: eng.blackHole.enabled,
      });
    }
  };

  private get lensingStops(): ReadonlySet<string> {
    if (!this.lensingStopsCache) {
      const systems = new Set(this.universe.blackHoles.map((hole) => hole.systemStarId));
      this.lensingStopsCache = new Set(REACH_MODE
        ? REACH_ROUTE.stops.filter((stop) => systems.has(destinationSystem(stop))).map((stop) => stop.id) : []);
    }
    return this.lensingStopsCache;
  }

  /** Hand the most prominent black hole in the current system to the lensing pass. */
  private updateLensing(fovRad: number, now: number, phase?: string): void {
    const eng = this.engine;
    let best: BodyView | null = null;
    let bestScore = 0;
    for (const v of this.bodies.views) {
      if (v.body.data.type !== 'blackhole') continue;
      // Einstein angle ∝ sqrt(r_s / D)
      const score = Math.sqrt(v.body.radius / Math.max(v.distance, 1e-3));
      if (score > bestScore) { bestScore = score; best = v; }
    }
    if (!best) { eng.blackHole.enabled = false; return; }
    const eligible = eng.blackHole.target(best.body, best.relPos, this.camera.quaternion, eng.camera, fovRad, eng.height, this.time.t / 3600);
    // While the prepared program is still compiling, the pass waits a bounded time rather than
    // freezing the frame on a synchronous link; the scene keeps its cadence meanwhile.
    if (eligible && !eng.lensingUsable(now)) eng.blackHole.enabled = false;
    if (renderReadiness.enabled && eligible) this.markLensingReadiness(best, fovRad, phase);
  }

  /**
   * Development instrumentation for an approved observation dwell (Stage 03; milestones renamed and
   * resource readiness added in Stage 04A). Measures the observed subject's screen geometry (off-axis
   * angle and apparent extent, sampled once per second) and reads the existing resource subjects, so
   * `framed` (geometry) can never stand in for `resource-ready` or `visible` (renderer state).
   * Observes only: it requests nothing and never moves voyage time.
   */
  private markObservationReadiness(fovRad: number): void {
    const dwell = this.reach!.observationDwell;
    if (!dwell) return;
    const subject = 'observation:' + dwell.key;
    const target = this.universe.get(this.reach!.cameraTargetId);
    const [recipeId, revisionText] = dwell.key.split('@');
    const revision = recipeRevision({ recipeId, revision: Number(revisionText) });
    const extentPx = (() => {
      if (!target) return { offAxis: 180, px: 0 };
      const a = this.universe.get(`s${ALPHA_A_INDEX}-star`), b = this.universe.get(`s${ALPHA_B_INDEX}-star`);
      // A barycenter has no extent; the observed system is the pair it frames. A black hole is seen as
      // its disc or shadow, measured as in markLensingReadiness.
      const look = target.data.appearance;
      const extent = look.kind === 'blackhole' ? target.radius * (look.disk.brightness > 0 ? look.disk.outer : 2.6)
        : target.radius > 0 ? target.radius : a && b ? a.position.distanceTo(b.position) / 2 : 0;
      const toTarget = target.position.clone().sub(this.camera.position);
      const offAxis = toTarget.angleTo(new Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion)) / DEG;
      const pxPerRad = this.engine.height / 2 / Math.tan(fovRad / 2);
      return { offAxis, px: Math.atan2(extent, toTarget.length()) * pxPerRad };
    })();
    const fraction = dwell.elapsed / dwell.duration;
    renderReadiness.sample(subject, extentPx.offAxis, extentPx.px, fraction);
    const encounter = revision?.kind === 'spatial' ? revision.encounterId : undefined;
    const resources = revision ? observationResources({ kind: revision.kind, destinationId: revision.destinationId,
      irregularShape: target?.data.shape ?? target?.data.small,
      layerEncounter: encounter && renderReadiness.has(`layer:${encounter}`, 'requested') ? encounter : undefined }) : [];
    const { reached, unestablished } = observationMilestones(resources,
      (name, milestone) => renderReadiness.has(name, milestone), extentPx.offAxis < 30 && extentPx.px >= 12, fraction);
    for (const milestone of reached) renderReadiness.mark(subject, milestone);
    if (unestablished.length) renderReadiness.note(subject, 'unestablished', unestablished.join(','));
    renderReadiness.note(subject, 'resources', resources.map((r) => r.anyOf.join('|')).join(',') || 'none');
  }

  private markLensingReadiness(view: BodyView, fovRad: number, phase?: string): void {
    const subject = `lensing:${view.body.id}`;
    renderReadiness.mark(subject, 'eligible');
    const eng = this.engine;
    if (!eng.blackHole.enabled) {
      renderReadiness.note(subject, 'deferredFrames', ++this.lensingDeferred);
      return;
    }
    renderReadiness.mark(subject, 'first-submit');
    const a = view.body.data.appearance;
    const pxPerRad = eng.height / 2 / Math.tan(fovRad / 2);
    const D = Math.max(view.distance / view.body.radius, 1.001);
    // Einstein ring of at least one pixel; disc (or shadow) spanning at least 12 pixels.
    if (Math.sqrt(2 / D) * pxPerRad >= 1) renderReadiness.mark(subject, 'first-visible');
    const extent = a.kind === 'blackhole' && a.disk.brightness > 0 ? a.disk.outer : 2.6;
    if (extent / D * pxPerRad >= 12) renderReadiness.mark(subject, 'recognizable');
    if (phase === 'DEPART' && renderReadiness.has(subject, 'recognizable')) renderReadiness.mark(subject, 'stable');
  }

  /** Sky markers for black holes that live in other systems (the current one is a body). */
  private blackHoleMarkers(camPos: Vector3): NamedStarScreen[] {
    const u = this.universe;
    const out = this.bhMarkers;
    out.length = 0;
    for (let i = 0; i < u.blackHoles.length; i++) {
      const bh = u.blackHoles[i];
      if (bh.systemStarId === u.current.starId) continue;
      let m = this.bhMarkerPool[i];
      if (!m) { m = { index: -1, name: bh.entry.name, dir: new Vector3(), mag: 0 }; this.bhMarkerPool[i] = m; }
      u.starRelative(bh.systemStarId, camPos, m.dir).normalize();
      out.push(m);
    }
    return out;
  }

  private readonly bhMarkers: NamedStarScreen[] = [];
  private readonly bhMarkerPool: NamedStarScreen[] = [];

  private saveScreenshot(): void {
    try {
      const url = this.engine.renderer.domElement.toDataURL('image/png');
      const a = document.createElement('a');
      const stamp = this.time.formatDate().replace(/[: ]/g, '-');
      a.download = `yeits-${stamp}.png`;
      a.href = url;
      a.click();
      this.ui.showToast(_('Ekran görüntüsü kaydedildi'));
    } catch {
      this.ui.showToast(_('Ekran görüntüsü alınamadı'));
    }
  }
}

async function boot(): Promise<void> {
  if (REACH_MODE) {
    document.body.classList.add('reach-mode');
    const ui = document.getElementById('ui');
    if (ui) ui.inert = true;
  }
  const loaderText = document.querySelector('#loader .loader-text');
  try {
    if (REACH_LONG_EPHEMERIS) {
      solarEphemeris = new ReachSolarEphemeris(reachSolarData as ReachSolarData,
        await ReachKernelEphemeris.load(import.meta.env.BASE_URL));
      if (REACH_V18_BATCH2) renewV18Orbits((id, centre, jd) => solarEphemeris!.kernel!.position(id, centre, jd), reachUtcMsToJdTdb(Date.now(), true));
    }
    await initI18n();
    applyDom();
    document.title = REACH_MODE ? 'The Reach Screensaver' : _('Your Eyes In Space — Gözlemlenebilir evreni tarayıcıda gez');
    if (loaderText && !REACH_MODE) loaderText.textContent = _('Yıldız kataloğu yükleniyor…');
    const catalog = await StarCatalog.load(import.meta.env.BASE_URL);
    if (loaderText && !REACH_MODE) loaderText.textContent = _('Evren hazırlanıyor…');
    const diagnosticJourney = REACH_INSPECT_ID
      ? await fetch(`/validation/reach-v4/${REACH_INSPECT_ID}.json`).then((response) => {
        if (!response.ok) throw new Error(`Reach inspection checkpoint HTTP ${response.status}`);
        return response.json() as Promise<ReachJourneyState>;
      })
      : REACH_FLICKER
      ? await fetch('/validation/flicker/halley-to-sun-110s.json').then((response) => {
        if (!response.ok) throw new Error(`Diagnostic checkpoint HTTP ${response.status}`);
        return response.json() as Promise<ReachJourneyState>;
      }) : null;
    const timingDevelopment = reachTimingProfile && readReachPanorama()?.isPrimaryDisplay !== false
      ? await ReachTimingDevelopment.open(reachTimingMode === 'game' ? 'game' : 'screensaver',
        reachTimingProfile === 'default' ? undefined : reachTimingProfile,
        reachRecipeChannel as RecipeChannel) : undefined;
    const app = new App(catalog, diagnosticJourney, timingDevelopment);
    if (REACH_FLICKER) void import('./dev/reach-flicker').then(({ runReachFlicker }) => runReachFlicker(app));
    // Keep the interactive debug handle out of passive Reach mode.
    if (!REACH_MODE) (window as unknown as { yeits: App }).yeits = app;
  } catch (err) {
    console.error(err);
    if (REACH_MODE) document.documentElement.classList.add('reach-load-error');
    if (loaderText) loaderText.textContent = REACH_MODE
      ? `The Reach could not start: ${err instanceof Error ? err.message : String(err)}`
      : `${_('Yükleme hatası')}: ${(err as Error).message}`;
  }
}

void boot();
