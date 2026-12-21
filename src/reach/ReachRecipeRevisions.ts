import type { Matrix4, Vector3 } from 'three';
import { REACH_TIMING_ROSTER as catalogue } from './ReachTimingRoster';
import { isReachV18Batch1Encounter } from './ReachV18Batch1';
import { isV18Encounter } from './ReachV18Registry';
import { ALPHA_BINARY_TOUR_R3 } from './recipes/AlphaBinaryTourR3';
import { V17_SUBJECT_MOTION_R2 } from './recipes/V17SubjectMotionR2';
import { PERIODIC_OBSERVATIONS, PERIODIC_04C25 } from './recipes/PeriodicObservation04B4';
import { CAMERA_OBSERVATIONS_04C2 } from './recipes/CameraObservation04C2';
import { CAMERA_OBSERVATIONS_04C3 } from './recipes/CameraObservation04C3';
import { CAMERA_OBSERVATIONS_04C4 } from './recipes/CameraObservation04C4';
import { CAMERA_OBSERVATIONS_04C5 } from './recipes/CameraObservation04C5';
import { CAMERA_OBSERVATIONS_04C6 } from './recipes/CameraObservation04C6';
import { CAMERA_OBSERVATIONS_04C7 } from './recipes/CameraObservation04C7';
import { CAMERA_OBSERVATIONS_04C8 } from './recipes/CameraObservation04C8';
import { CAMERA_OBSERVATIONS_04C9 } from './recipes/CameraObservation04C9';
import { CAMERA_OBSERVATIONS_04C10 } from './recipes/CameraObservation04C10';
import { CAMERA_OBSERVATIONS_04C11 } from './recipes/CameraObservation04C11';
import { CAMERA_OBSERVATIONS_04C12 } from './recipes/CameraObservation04C12';
import { CAMERA_OBSERVATIONS_04C13 } from './recipes/CameraObservation04C13';
import { CAMERA_OBSERVATIONS_04C14 } from './recipes/CameraObservation04C14';
import { CAMERA_OBSERVATIONS_04C15 } from './recipes/CameraObservation04C15';
import { CAMERA_OBSERVATIONS_04C16 } from './recipes/CameraObservation04C16';
import { CAMERA_OBSERVATIONS_04C17 } from './recipes/CameraObservation04C17';
import { CAMERA_OBSERVATIONS_04C18 } from './recipes/CameraObservation04C18';
import { CAMERA_OBSERVATIONS_04C19 } from './recipes/CameraObservation04C19';
import { CAMERA_OBSERVATIONS_04C20 } from './recipes/CameraObservation04C20';
import { CAMERA_OBSERVATIONS_04C21 } from './recipes/CameraObservation04C21';
import { CAMERA_OBSERVATIONS_04C22 } from './recipes/CameraObservation04C22';
import { CAMERA_OBSERVATIONS_04C23 } from './recipes/CameraObservation04C23';
import { CAMERA_OBSERVATIONS_04C24 } from './recipes/CameraObservation04C24';
import { CAMERA_OBSERVATIONS_04C1 } from './recipes/CameraObservation04C1';
declare const __REACH_V18_INTEGRATION_CANDIDATE__: boolean | undefined;
declare const __REACH_V18_PRODUCTION_SUCCESSOR__: boolean | undefined;
declare const __REACH_V18_INTEGRATION_COMA__: boolean | undefined;
const REACH_V18_INTEGRATION_CANDIDATE: boolean =
  typeof __REACH_V18_INTEGRATION_CANDIDATE__ !== 'undefined' && __REACH_V18_INTEGRATION_CANDIDATE__;
const REACH_V18_PRODUCTION_SUCCESSOR: boolean =
  typeof __REACH_V18_PRODUCTION_SUCCESSOR__ !== 'undefined' && __REACH_V18_PRODUCTION_SUCCESSOR__;
const REACH_V18_SUCCESSOR_RUNTIME: boolean = REACH_V18_INTEGRATION_CANDIDATE || REACH_V18_PRODUCTION_SUCCESSOR;
const REACH_V18_INTEGRATION_COMA: boolean =
  typeof __REACH_V18_INTEGRATION_COMA__ !== 'undefined' && __REACH_V18_INTEGRATION_COMA__;
const V18_BATCH_RECIPE_IDS = ['l-v18-trappist1', 'l-v18-wd1856', 'l-v18-kepler16', 'hyperion', 'didymos', 'chariklo', 'atlas3i'] as const;
/** The revision every production visit of these recipes uses. Every other recipe keeps its V17.1 production revision. */
export const PRODUCTION_SUCCESSOR_ACCEPTED: Readonly<Record<string, number>> = REACH_V18_PRODUCTION_SUCCESSOR
  ? Object.freeze({
    'l-v14-bootes': 3,
    ...(REACH_V18_INTEGRATION_COMA ? { 'l-v18-coma': 1, 'saturn-rings': 1 } : {}),
    ...Object.fromEntries(V18_BATCH_RECIPE_IDS.map((id) => [id, 1])),
    sun: 2,
    'star:c80155': 2,
    'star:c15247': 1,
    'star:c29786': 1,
  }) : Object.freeze({});
import { SURVEY_BOOTES_LEAVING_CROWD_ID } from './survey/SurveyBootesMotion';
import { SURVEY_COMA_INSIDE_CROWD_ID } from './survey/SurveyComaMotion';
import { INTEGRATED_STELLAR_DESTINATIONS, integrationStellarRecipeRevision } from './ReachStellarRevisions';
import { SPECIALIZED_OBSERVATIONS } from './recipes/SpecializedObservation04B5';
import { TRANSIENT_OBSERVATIONS } from './recipes/TransientObservation04B3';
import { V17_SUBJECT_MOTION_04B2 } from './recipes/V17SubjectMotion04B2';

/**
 * Executable authored-recipe revisions (Remediation 04 Stage 03, Gate A).
 *
 * A saved authored visit records `recipeId@revision`. Restoration dispatches on that pair to the
 * executable definition registered here; it never substitutes the newest revision. Revision 1 of
 * every recipe is the accepted historical behavior: Alpha Centauri's shot table and Sagittarius A*'s
 * segment constants are moved here verbatim from the accepted sources (unchanged since Universe
 * 17e4616 and earlier), and spatial encounters execute the accepted encounter pose code, whose output
 * is pinned by the golden fixture in Screensaver
 * `development/remediation04-stage03/numeric/recipe-golden-3b946ea.json` (`DeveloperTools/test-reach-recipes.mjs`).
 *
 * A change to any restoration-relevant behavior (clocks, cues, shot or segment semantics, restored
 * poses, or the observation composition) must add a new revision with its own frozen definition and
 * keep every earlier revision executable. Appearance-only changes need no revision.
 *
 * Revision identity is independent of timing-profile identity: profiles choose durations; recipe
 * channels choose which revision a new visit uses. Endpoint approval is per `recipeId@revision`.
 */
export interface TimingRecipe { recipeId: string; revision: number }

export type AlphaCinematicStage = 'establish' | 'approach-a' | 'observe-a'
  | 'retract-a' | 'cross-to-b' | 'approach-b' | 'observe-b'
  | 'retract-b' | 'final-overview';
export interface AlphaShotDefinition { readonly stage: AlphaCinematicStage; readonly seconds: number; readonly label: string }
export interface SagittariusShotDefinition {
  readonly name: string; readonly radius: number; readonly latitude: number; readonly azimuth: number;
}
export interface SagittariusSequenceDefinition {
  readonly shots: readonly SagittariusShotDefinition[];
  readonly holdSeconds: number;
  readonly moveSeconds: number;
}

/**
 * What follows a completed demonstration when its endpoint is approved.
 * - `hold`: the accepted revision 1 behavior. The camera keeps the final authored pose.
 * - `orbit`: the camera starts from rest at the final pose and turns about `axis` through `center`,
 *   easing in and out over `rampSeconds`, and ends at rest so the departure inherits no motion.
 * - `body-turn`: the camera stays where the demonstration left it while the visited body keeps
 *   turning on the demonstration's own presentation clock. The turn is a whole number of rotations,
 *   so the body reaches departure in the orientation the demonstration completed with.
 * - `binary-tour` (Stage 04A, Alpha Centauri revision 3 candidate): a versioned multi-shot tour of the
 *   binary defined in its own frozen module (`tour` names it). Camera only; true radii and separation.
 * - `body-spin` (Stage 04A-R, 67P revision 3 candidate): like `body-turn`, but the body keeps the nominal
 *   rate `degreesPerSecond` for the whole dwell, easing in from rest and out to rest over `rampSeconds`.
 *   The total angle is whatever that rate covers; it is never rounded to whole rotations and the rate is
 *   never rescaled. The departure keeps the final angle (the optional checkpoint field `bodyTurn`).
 * - `encounter-motion` (Stage 04B-1, six V17 layer encounters, revision 2 candidates): the encounter's own
 *   subject clock keeps running at the demonstration's rate through the dwell and the departure, with an
 *   optional slow camera orbit. Defined per encounter in its own frozen module (`motion` names it,
 *   src/reach/recipes/V17SubjectMotionR2.ts). The departure keeps the dwell length it continues from (the
 *   optional checkpoint field `encounterMotion`). Stage 04B-2 adds five more revision 2 candidates of the same
 *   kind, defined in their own frozen module (src/reach/recipes/V17SubjectMotion04B2.ts); one resolver
 *   (src/reach/recipes/V17SubjectMotion.ts) looks up either module's ids.
 * All are functions of the dwell clock only, so a restore anywhere in a dwell is exact.
 */
export type ObservationComposition =
  | { readonly kind: 'hold' }
  | { readonly kind: 'orbit'; readonly center: 'camera-target' | 'destination';
      readonly axis: 'camera-up' | 'destination-pole'; readonly degreesPerSecond: number;
      readonly rampSeconds: number; readonly maxDegrees?: number }
  | { readonly kind: 'body-turn'; readonly degreesPerSecond: number; readonly rampSeconds: number }
  | { readonly kind: 'body-spin'; readonly degreesPerSecond: number; readonly rampSeconds: number }
  | { readonly kind: 'binary-tour'; readonly tour: typeof ALPHA_BINARY_TOUR_R3.id }
  | { readonly kind: 'encounter-motion'; readonly motion: string };

interface RevisionBase extends TimingRecipe {
  readonly destinationId: string;
  readonly demonstrationSeconds: number;
  readonly observation: ObservationComposition;
  /** accepted: historical behavior. candidate: implemented, awaiting owner and Aster visual review. */
  readonly status: 'accepted' | 'candidate';
  readonly provenance: string;
}
/** Inputs the director supplies to a spatial camera: scene geometry only, never a clock or route state. */
export interface SpatialCameraInput {
  readonly encounterId: string;
  /** Destination centre in parsecs, relative to the absolute origin. */
  readonly center: Vector3;
  /** Destination radius in kilometres. */
  readonly radius: number;
  readonly verticalFovRad: number;
  /** Demonstration progress, 0 to 1, from the voyage clock. */
  readonly progress: number;
  readonly inbound: boolean;
  readonly pole?: Vector3;
}
export interface SpatialCameraPose { offset: Vector3; up: Vector3; aim?: Vector3; orientation: Matrix4 }
/**
 * A spatial revision's own executable camera. Revision 1 of every spatial recipe has none and runs
 * the accepted encounter pose code (`reachDeveloperPose`), which is shared, version-unaware code
 * pinned only by the golden fixture. A later spatial revision that changes camera behavior must
 * carry its camera here, with its own constants and pose function in a module of its own, so that
 * neither revision depends on the other's definition. Editing the shared encounter pose code
 * changes revision 1 and is forbidden (Remediation 04 Stage 03 closeout).
 */
export interface SpatialCameraDefinition {
  readonly id: string;
  readonly pose: (input: SpatialCameraInput) => SpatialCameraPose;
}
export type RecipeRevision = RevisionBase & (
  | { readonly kind: 'spatial'; readonly encounterId: string; readonly camera?: SpatialCameraDefinition }
  | { readonly kind: 'alpha-binary'; readonly shots: readonly AlphaShotDefinition[] }
  | { readonly kind: 'sagittarius'; readonly sequence: SagittariusSequenceDefinition });

const HOLD: ObservationComposition = Object.freeze({ kind: 'hold' });
const freeze = <T>(rows: readonly T[]): readonly T[] => Object.freeze(rows.map(row => Object.freeze({ ...row })));

/** Accepted Alpha Centauri shot table (ReachAlphaCentauri.ts, unchanged since 8b5e621). 88 s. */
export const ALPHA_BINARY_SHOTS_R1: readonly AlphaShotDefinition[] = freeze([
  { stage: 'establish', seconds: 9, label: 'BINARY OVERVIEW' },
  { stage: 'approach-a', seconds: 10, label: 'APPROACH ALPHA A' },
  { stage: 'observe-a', seconds: 8, label: 'OBSERVE ALPHA A' },
  { stage: 'retract-a', seconds: 9, label: 'PULL BACK FROM A' },
  { stage: 'cross-to-b', seconds: 14, label: 'CROSS TO ALPHA B' },
  { stage: 'approach-b', seconds: 10, label: 'APPROACH ALPHA B' },
  { stage: 'observe-b', seconds: 8, label: 'OBSERVE ALPHA B' },
  { stage: 'retract-b', seconds: 10, label: 'PULL BACK FROM B' },
  { stage: 'final-overview', seconds: 10, label: 'BINARY OVERVIEW' },
]);

/**
 * Accepted Sagittarius A* segments (ReachSagittariusPreview.ts, unchanged since 5ed8418). Distances
 * are multiples of the catalogue Schwarzschild radius, all outside the 14 r_s outer disc edge.
 * Eight reversible legs of 5 s hold + 12 s move: 136 s.
 */
export const SAGITTARIUS_SEQUENCE_R1: SagittariusSequenceDefinition = Object.freeze({
  shots: freeze([
    { name: 'establish', radius: 80, latitude: 42, azimuth: -35 },
    { name: 'face-on', radius: 65, latitude: 82, azimuth: -15 },
    { name: 'oblique', radius: 45, latitude: 38, azimuth: 20 },
    { name: 'edge-on', radius: 36, latitude: 8, azimuth: 55 },
    { name: 'strong lensing', radius: 20, latitude: 25, azimuth: 85 },
  ]),
  holdSeconds: 5,
  moveSeconds: 12,
});
export const sagittariusSequenceSeconds = (s: SagittariusSequenceDefinition): number =>
  (s.shots.length - 1) * 2 * (s.holdSeconds + s.moveSeconds);

const destinations = catalogue.destinations as unknown as Record<string, [string, string, number, ...unknown[]]>;
const encounters = catalogue.authoredEncounters as Record<string, string>;
const registry = new Map<string, Map<number, RecipeRevision>>();
function register(revision: RecipeRevision): void {
  const revisions = registry.get(revision.recipeId) ?? new Map<number, RecipeRevision>();
  if (revisions.has(revision.revision)) throw new Error('Duplicate recipe revision ' + recipeKey(revision));
  revisions.set(revision.revision, Object.freeze(revision));
  registry.set(revision.recipeId, revisions);
}
export const recipeKey = (recipe: TimingRecipe): string => recipe.recipeId + '@' + recipe.revision;

/**
 * Recipe identity for a destination; independent of revision. A destination has a recipe when it has an
 * authored demonstration or a registered presentation-only revision (the integrated stellar photospheres).
 */
export function recipeIdFor(destinationId: string): string | undefined {
  if (!Object.hasOwn(destinations, destinationId)) return undefined;
  const recipeId = destinationId === 'alpha-centauri-ab' ? 'alpha-binary' : destinationId === 'sgra' ? 'sagittarius-a' : destinationId;
  return hasAuthoredDemonstration(destinationId) || registry.has(recipeId) ? recipeId : undefined;
}
/** Whether a visit opens with an authored demonstration. Never decides which recipe a destination uses. */
export function hasAuthoredDemonstration(destinationId: string): boolean {
  return Object.hasOwn(destinations, destinationId) && destinations[destinationId][2] > 0;
}

const historical = 'Accepted V17 behavior; restored by checkpoints written before Stage 03.';
for (const [destinationId, row] of Object.entries(destinations)) {
  const seconds = row[2];
  if (!seconds) continue;
  const recipeId = recipeIdFor(destinationId)!;
  if (destinationId === 'l-v18-coma') {
    if (!REACH_V18_INTEGRATION_COMA) continue;
    register({ recipeId, revision: 1, destinationId, demonstrationSeconds: seconds,
      observation: Object.freeze({ kind: 'encounter-motion', motion: SURVEY_COMA_INSIDE_CROWD_ID }),
      status: 'candidate',
      provenance: 'V18 integration Stage 03B: DESI-only Coma population and Inside the Crowd choreography '
        + '(src/reach/survey/). Pending owner visual review.',
      kind: 'spatial', encounterId: 'coma-inside-crowd' });
    continue;
  }
  // V18 scenes run one clock and one camera path through the demonstration, observation and departure.
  if (isV18Encounter(encounters[destinationId])) register({ recipeId, revision: 1, destinationId,
    demonstrationSeconds: seconds, observation: Object.freeze({ kind: 'encounter-motion', motion: 'v18-system:' + encounters[destinationId] }),
    status: 'candidate', provenance: `V18 Batch ${isReachV18Batch1Encounter(encounters[destinationId]) ? 1 : encounters[destinationId] === 'atlas3i' ? 3 : 2} candidate. Pending owner and Aster review.`, kind: 'spatial',
    encounterId: encounters[destinationId] });
  else if (recipeId === 'alpha-binary') register({ recipeId, revision: 1, destinationId, demonstrationSeconds: seconds,
    observation: HOLD, status: 'accepted', provenance: historical, kind: 'alpha-binary', shots: ALPHA_BINARY_SHOTS_R1 });
  else if (recipeId === 'sagittarius-a') register({ recipeId, revision: 1, destinationId, demonstrationSeconds: seconds,
    observation: HOLD, status: 'accepted', provenance: historical, kind: 'sagittarius', sequence: SAGITTARIUS_SEQUENCE_R1 });
  else register({ recipeId, revision: 1, destinationId, demonstrationSeconds: seconds, observation: HOLD,
    status: 'accepted', provenance: historical, kind: 'spatial', encounterId: encounters[destinationId] });
}

// Stage 03 candidates. Each keeps its revision 1 demonstration unchanged (same definition object,
// duration and cues) and adds a sustained observation composition. Candidates are not approvals.
const candidate = 'Stage 03 candidate: revision 1 demonstration plus a sustained observation composition. '
  + 'Pending owner and Aster visual review.';
register({ ...registry.get('comet-67p')!.get(1)!, revision: 2, status: 'candidate', provenance: candidate,
  // The demonstration turns the nucleus 3.5/12.4041 of a rotation in 52 s with a 0.14 ease at each end:
  // a held rate of 101.58 deg / (52 s * 0.86) = 2.2715 deg/s, eased over 0.14 * 52 = 7.28 s.
  observation: Object.freeze({ kind: 'body-turn', degreesPerSecond: 2.2715, rampSeconds: 7.28 }) } as RecipeRevision);
register({ ...registry.get('alpha-binary')!.get(1)!, revision: 2, status: 'candidate', provenance: candidate,
  // A slow arc about the barycenter in the final overview's own plane. Capped so A and B stay apart.
  observation: Object.freeze({ kind: 'orbit', center: 'camera-target', axis: 'camera-up',
    degreesPerSecond: 0.06, rampSeconds: 12, maxDegrees: 24 }) } as RecipeRevision);
register({ ...registry.get('sagittarius-a')!.get(1)!, revision: 2, status: 'candidate', provenance: candidate,
  // Continue the final leg's direction of travel (decreasing azimuth) at the establishing radius and
  // latitude, so the disc and lensing keep their accepted geometry while the view slowly turns.
  observation: Object.freeze({ kind: 'orbit', center: 'destination', axis: 'destination-pole',
    degreesPerSecond: -0.2, rampSeconds: 12 }) } as RecipeRevision);

// Stage 04A candidate. Revision 1's nine shots unchanged (the same frozen table, 88 s), then a tour of
// the binary from its own versioned module. Revision 2 stays registered and executable.
register({ ...registry.get('alpha-binary')!.get(1)!, revision: 3, status: 'candidate',
  provenance: 'Stage 04A candidate: revision 1 demonstration plus a constant-rate tour of both stars '
    + '(src/reach/recipes/AlphaBinaryTourR3.ts). Pending owner and Aster visual review.',
  observation: Object.freeze({ kind: 'binary-tour', tour: ALPHA_BINARY_TOUR_R3.id }) } as RecipeRevision);

// Stage 04A-R candidate. Revision 1's demonstration unchanged, then the nucleus keeps the demonstration's
// held rate (2.2715 deg/s, see revision 2) for the whole dwell. Revision 2 stays registered and executable.
register({ ...registry.get('comet-67p')!.get(1)!, revision: 3, status: 'candidate',
  provenance: 'Stage 04A-R candidate: revision 1 demonstration plus a constant nominal-rate turn of the nucleus; '
    + 'the departure keeps the final angle (checkpoint bodyTurn). Pending owner and Aster visual review.',
  observation: Object.freeze({ kind: 'body-spin', degreesPerSecond: 2.2715, rampSeconds: 7.28 }) } as RecipeRevision);

// Stage 04B-1 candidates. Revision 1's demonstration unchanged (the same definition object, duration and
// cues), then the encounter's subject clock keeps running through the observation and departure. Revision 1
// stays the accepted, executable behaviour.
for (const motion of Object.values(V17_SUBJECT_MOTION_R2)) {
  const recipeId = 'l-v17-' + motion.encounter;
  const accepted = registry.get(recipeId)!.get(1)!;
  if (accepted.kind !== 'spatial' || accepted.encounterId !== motion.encounter
    || accepted.demonstrationSeconds !== motion.demonstrationSeconds)
    throw new Error('Stage 04B-1 motion does not match the accepted demonstration of ' + recipeId);
  register({ ...accepted, revision: 2, status: 'candidate',
    provenance: 'Stage 04B-1 candidate: revision 1 demonstration plus a continued subject clock '
      + '(src/reach/recipes/V17SubjectMotionR2.ts). Pending owner and Aster visual review.',
    observation: Object.freeze({ kind: 'encounter-motion', motion: motion.id }) } as RecipeRevision);
}

// Stage 04B-2 candidates, built exactly like the Stage 04B-1 ones from their own frozen module. Each subject
// continues, cycles, flows or holds its finite sequence's endpoint (V17SubjectMotion04B2.ts).
for (const motion of Object.values(V17_SUBJECT_MOTION_04B2)) {
  const recipeId = 'l-v17-' + motion.encounter;
  const accepted = registry.get(recipeId)!.get(1)!;
  if (accepted.kind !== 'spatial' || accepted.encounterId !== motion.encounter
    || accepted.demonstrationSeconds !== motion.demonstrationSeconds || registry.get(recipeId)!.has(2))
    throw new Error('Stage 04B-2 motion does not match the accepted demonstration of ' + recipeId);
  register({ ...accepted, revision: 2, status: 'candidate',
    provenance: 'Stage 04B-2 candidate: revision 1 demonstration plus a continued subject clock '
      + '(src/reach/recipes/V17SubjectMotion04B2.ts). Pending owner and Aster visual review.',
    observation: Object.freeze({ kind: 'encounter-motion', motion: motion.id }) } as RecipeRevision);
}

// Dated transients hold the existing finite subject endpoint, with their own observation framing and card.
for (const [recipeId, motion] of Object.entries(TRANSIENT_OBSERVATIONS)) {
  const accepted = registry.get(recipeId)?.get(1);
  if (accepted?.kind !== 'spatial' || accepted.encounterId !== motion.encounter || registry.get(recipeId)?.has(2))
    throw new Error('Stage 04B-3 observation does not match the accepted demonstration of ' + recipeId);
  register({ ...accepted, revision: 2, status: 'candidate',
    provenance: 'Stage 04B-3 candidate: held historical endpoint and authored observation composition.',
    observation: Object.freeze({ kind: 'encounter-motion', motion: motion.id }) });
}

// The periodic candidates reuse the accepted demonstration and run its phase law through dwell.
for (const [recipeId, motion] of Object.entries(PERIODIC_OBSERVATIONS)) {
  const accepted = registry.get(recipeId)?.get(1);
  if (accepted?.kind !== 'spatial' || accepted.encounterId !== motion.encounter
    || accepted.demonstrationSeconds !== motion.demonstrationSeconds || registry.get(recipeId)?.has(2))
    throw new Error('Stage 04B-4 motion does not match the accepted demonstration of ' + recipeId);
  register({ ...accepted, revision: 2, status: 'candidate',
    provenance: 'Stage 04B-4 candidate: sustained periodic motion with the accepted spatial demonstration.',
    observation: Object.freeze({ kind: 'encounter-motion', motion: motion.id }) });
}

for (const [recipeId, motion] of Object.entries(PERIODIC_04C25)) {
  const accepted = registry.get(recipeId)?.get(1);
  if (accepted?.kind !== 'spatial' || accepted.encounterId !== motion.encounter
    || accepted.demonstrationSeconds !== motion.demonstrationSeconds || registry.get(recipeId)?.has(2))
    throw new Error('Stage 04C-25 motion does not match the accepted demonstration of ' + recipeId);
  register({ ...accepted, revision: 2, status: 'candidate',
    provenance: 'Stage 04C-25 candidate: sustained periodic motion with the accepted spatial demonstration.',
    observation: Object.freeze({ kind: 'encounter-motion', motion: motion.id }) });
}

// Resume the same eight modeled hours per 48 s with the original 14 percent ramps.
register({ ...registry.get('arrokoth')!.get(1)!, revision: 2, status: 'candidate',
  provenance: 'Stage 04C-25 candidate: accelerated rotation, final orientation retained on departure.',
  observation: Object.freeze({ kind: 'body-spin', degreesPerSecond: 360 * 8 / (15.4453 * 48 * .86), rampSeconds: 48 * .14 }) } as RecipeRevision);

// Finite reconstructions and the static radio scene keep their accepted demonstration clocks.
for (const [recipeId, motion] of Object.entries(SPECIALIZED_OBSERVATIONS)) {
  const accepted = registry.get(recipeId)?.get(1);
  if (accepted?.kind !== 'spatial' || accepted.encounterId !== motion.encounter || registry.get(recipeId)?.has(2))
    throw new Error('Stage 04B-5 observation does not match the accepted demonstration of ' + recipeId);
  register({ ...accepted, revision: 2, status: 'candidate',
    provenance: 'Stage 04B-5 candidate: held reconstruction with a revision-specific observation composition.',
    observation: Object.freeze({ kind: 'encounter-motion', motion: motion.id }) });
}

// Camera-led candidates retain the accepted demonstration and the terminal subject state.
for (const [recipeId, motion] of Object.entries(CAMERA_OBSERVATIONS_04C1)) {
  const accepted = registry.get(recipeId)?.get(1);
  if (accepted?.kind !== 'spatial' || accepted.encounterId !== motion.encounter || registry.get(recipeId)?.has(2))
    throw new Error('Stage 04C-1 observation does not match the accepted demonstration of ' + recipeId);
  register({ ...accepted, revision: 2, status: 'candidate',
    provenance: 'Stage 04C-1 candidate: bounded observation camera arc on fixed reconstructed morphology.',
    observation: Object.freeze({ kind: 'encounter-motion', motion: motion.id }) });
}

// The V16 five-shot point scenes retain their demonstrations and fixed subject geometry.
for (const [recipeId, motion] of Object.entries(CAMERA_OBSERVATIONS_04C2)) {
  const accepted = registry.get(recipeId)?.get(1);
  if (accepted?.kind !== 'spatial' || accepted.encounterId !== motion.encounter || registry.get(recipeId)?.has(2))
    throw new Error('Stage 04C-2 observation does not match the accepted demonstration of ' + recipeId);
  register({ ...accepted, revision: 2, status: 'candidate',
    provenance: 'Stage 04C-2 candidate: bounded viewing arc over a fixed historical reconstruction.',
    observation: Object.freeze({ kind: 'encounter-motion', motion: motion.id }) });
}

// The V15 five-shot point scenes retain their demonstrations and fixed subject geometry.
for (const [recipeId, motion] of Object.entries(CAMERA_OBSERVATIONS_04C3)) {
  const accepted = registry.get(recipeId)?.get(1);
  if (accepted?.kind !== 'spatial' || accepted.encounterId !== motion.encounter || registry.get(recipeId)?.has(2))
    throw new Error('Stage 04C-3 observation does not match the accepted demonstration of ' + recipeId);
  register({ ...accepted, revision: 2, status: 'candidate',
    provenance: 'Stage 04C-3 candidate: bounded viewing arc over a fixed historical reconstruction.',
    observation: Object.freeze({ kind: 'encounter-motion', motion: motion.id }) });
}

// The V15 five-shot point scenes retain their demonstrations and fixed subject geometry.
for (const [recipeId, motion] of Object.entries(CAMERA_OBSERVATIONS_04C4)) {
  const accepted = registry.get(recipeId)?.get(1);
  if (accepted?.kind !== 'spatial' || accepted.encounterId !== motion.encounter || registry.get(recipeId)?.has(2))
    throw new Error('Stage 04C-4 observation does not match the accepted demonstration of ' + recipeId);
  register({ ...accepted, revision: 2, status: 'candidate',
    provenance: 'Stage 04C-4 candidate: bounded viewing arc over a fixed historical reconstruction.',
    observation: Object.freeze({ kind: 'encounter-motion', motion: motion.id }) });
}

// V12 landmarks use the authored camera endpoint and the existing scene visibility envelope.
for (const [recipeId, motion] of Object.entries(CAMERA_OBSERVATIONS_04C5)) {
  const accepted = registry.get(recipeId)?.get(1);
  if (accepted?.kind !== 'spatial' || accepted.encounterId !== motion.encounter || registry.get(recipeId)?.has(2))
    throw new Error('Stage 04C-5 observation does not match the accepted demonstration of ' + recipeId);
  register({ ...accepted, revision: 2, status: 'candidate',
    provenance: 'Stage 04C-5 candidate: bounded observation arc on the established V12 landmark scene.',
    observation: Object.freeze({ kind: 'encounter-motion', motion: motion.id }) });
}

// V13 landmarks retain their established endpoint and the fixed authored geometry.
for (const [recipeId, motion] of Object.entries(CAMERA_OBSERVATIONS_04C6)) {
  const accepted = registry.get(recipeId)?.get(1);
  if (accepted?.kind !== 'spatial' || accepted.encounterId !== motion.encounter || registry.get(recipeId)?.has(2))
    throw new Error('Stage 04C-6 observation does not match the accepted demonstration of ' + recipeId);
  register({ ...accepted, revision: 2, status: 'candidate',
    provenance: 'Stage 04C-6 candidate: bounded observation arc on the established V13 landmark scene.',
    observation: Object.freeze({ kind: 'encounter-motion', motion: motion.id }) });
}

// V14 survey views keep their fixed tracers and historical camera demonstrations.
for (const [recipeId, motion] of Object.entries(CAMERA_OBSERVATIONS_04C7)) {
  const accepted = registry.get(recipeId)?.get(1);
  if (accepted?.kind !== 'spatial' || accepted.encounterId !== motion.encounter || registry.get(recipeId)?.has(2))
    throw new Error('Stage 04C-7 observation does not match the accepted demonstration of ' + recipeId);
  register({ ...accepted, revision: 2, status: 'candidate',
    provenance: 'Stage 04C-7 candidate: bounded observation arc on the established V14 survey scene.',
    observation: Object.freeze({ kind: 'encounter-motion', motion: motion.id }) });
}

// V12 reveals finish once. The director holds progress at one through observation and departure.
for (const [recipeId, motion] of Object.entries(CAMERA_OBSERVATIONS_04C8)) {
  const accepted = registry.get(recipeId)?.get(1);
  if (accepted?.kind !== 'spatial' || accepted.encounterId !== motion.encounter || registry.get(recipeId)?.has(2))
    throw new Error('Stage 04C-8 observation does not match the accepted demonstration of ' + recipeId);
  register({ ...accepted, revision: 2, status: 'candidate',
    provenance: 'Stage 04C-8 candidate: bounded observation arc from the authored V12 terminal band composition.',
    observation: Object.freeze({ kind: 'encounter-motion', motion: motion.id }) });
}

// V13 reveals finish once. The director holds progress at one through observation and departure.
for (const [recipeId, motion] of Object.entries(CAMERA_OBSERVATIONS_04C9)) {
  const accepted = registry.get(recipeId)?.get(1);
  if (accepted?.kind !== 'spatial' || accepted.encounterId !== motion.encounter || registry.get(recipeId)?.has(2))
    throw new Error('Stage 04C-9 observation does not match the accepted demonstration of ' + recipeId);
  register({ ...accepted, revision: 2, status: 'candidate',
    provenance: 'Stage 04C-9 candidate: bounded observation arc from the authored V13 terminal band composition.',
    observation: Object.freeze({ kind: 'encounter-motion', motion: motion.id }) });
}

// Keep the full V14 morphology at the authored end of each demonstration.
for (const [recipeId, motion] of Object.entries(CAMERA_OBSERVATIONS_04C10)) {
  const accepted = registry.get(recipeId)?.get(1);
  if (accepted?.kind !== 'spatial' || accepted.encounterId !== motion.encounter || registry.get(recipeId)?.has(2))
    throw new Error('Stage 04C-10 observation does not match the accepted demonstration of ' + recipeId);
  register({ ...accepted, revision: 2, status: 'candidate',
    provenance: 'Stage 04C-10 candidate: bounded observation arc from the authored V14 terminal composition.',
    observation: Object.freeze({ kind: 'encounter-motion', motion: motion.id }) });
}

// Keep the V14 gas and its surroundings at the authored end of each demonstration.
for (const [recipeId, motion] of Object.entries(CAMERA_OBSERVATIONS_04C11)) {
  const accepted = registry.get(recipeId)?.get(1);
  if (accepted?.kind !== 'spatial' || accepted.encounterId !== motion.encounter || registry.get(recipeId)?.has(2))
    throw new Error('Stage 04C-11 observation does not match the accepted demonstration of ' + recipeId);
  register({ ...accepted, revision: 2, status: 'candidate',
    provenance: 'Stage 04C-11 candidate: bounded observation arc from the authored V14 terminal composition.',
    observation: Object.freeze({ kind: 'encounter-motion', motion: motion.id }) });
}

// Keep the relics, radio lobes and masked optical jet at the authored end of each demonstration.
for (const [recipeId, motion] of Object.entries(CAMERA_OBSERVATIONS_04C12)) {
  const accepted = registry.get(recipeId)?.get(1);
  if (accepted?.kind !== 'spatial' || accepted.encounterId !== motion.encounter || registry.get(recipeId)?.has(2))
    throw new Error('Stage 04C-12 observation does not match the accepted demonstration of ' + recipeId);
  register({ ...accepted, revision: 2, status: 'candidate',
    provenance: 'Stage 04C-12 candidate: bounded observation arc from the authored V14 terminal composition.',
    observation: Object.freeze({ kind: 'encounter-motion', motion: motion.id }) });
}

// Keep both V14 lens fields at the authored end of each demonstration.
for (const [recipeId, motion] of Object.entries(CAMERA_OBSERVATIONS_04C13)) {
  const accepted = registry.get(recipeId)?.get(1);
  if (accepted?.kind !== 'spatial' || accepted.encounterId !== motion.encounter || registry.get(recipeId)?.has(2))
    throw new Error('Stage 04C-13 observation does not match the accepted demonstration of ' + recipeId);
  register({ ...accepted, revision: 2, status: 'candidate',
    provenance: 'Stage 04C-13 candidate: bounded observation arc from the authored V14 terminal composition.',
    observation: Object.freeze({ kind: 'encounter-motion', motion: motion.id }) });
}

for (const [recipeId, motion] of Object.entries(CAMERA_OBSERVATIONS_04C14)) {
  const accepted = registry.get(recipeId)?.get(1);
  if (accepted?.kind !== 'spatial' || accepted.encounterId !== motion.encounter || registry.get(recipeId)?.has(2))
    throw new Error('Stage 04C-14 observation does not match the accepted demonstration of ' + recipeId);
  register({ ...accepted, revision: 2, status: 'candidate',
    provenance: 'Stage 04C-14 candidate: bounded observation arc from the authored V17 terminal band.',
    observation: Object.freeze({ kind: 'encounter-motion', motion: motion.id }) });
}

for (const [recipeId, motion] of Object.entries(CAMERA_OBSERVATIONS_04C15)) {
  const accepted = registry.get(recipeId)?.get(1);
  if (accepted?.kind !== 'spatial' || accepted.encounterId !== motion.encounter || registry.get(recipeId)?.has(2))
    throw new Error('Stage 04C-15 observation does not match the accepted demonstration of ' + recipeId);
  register({ ...accepted, revision: 2, status: 'candidate',
    provenance: 'Stage 04C-15 candidate: bounded observation arc from the authored Stage 3 galaxy endpoint.',
    observation: Object.freeze({ kind: 'encounter-motion', motion: motion.id }) });
}

for (const [recipeId, motion] of Object.entries(CAMERA_OBSERVATIONS_04C16)) {
  const accepted = registry.get(recipeId)?.get(1);
  if (accepted?.kind !== 'spatial' || accepted.encounterId !== motion.encounter || registry.get(recipeId)?.has(2))
    throw new Error('Stage 04C-16 observation does not match the accepted demonstration of ' + recipeId);
  register({ ...accepted, revision: 2, status: 'candidate',
    provenance: 'Stage 04C-16 candidate: bounded observation arc from the authored Stage 3 endpoint.',
    observation: Object.freeze({ kind: 'encounter-motion', motion: motion.id }) });
}

for (const [recipeId, motion] of Object.entries(CAMERA_OBSERVATIONS_04C17)) {
  const accepted = registry.get(recipeId)?.get(1);
  if (accepted?.kind !== 'spatial' || accepted.encounterId !== motion.encounter || registry.get(recipeId)?.has(2))
    throw new Error('Stage 04C-17 observation does not match the accepted demonstration of ' + recipeId);
  register({ ...accepted, revision: 2, status: 'candidate',
    provenance: 'Stage 04C-17 candidate: bounded observation from the legacy endpoint.',
    observation: Object.freeze({ kind: 'encounter-motion', motion: motion.id }) });
}

for (const [recipeId, motion] of Object.entries(CAMERA_OBSERVATIONS_04C18)) {
  const accepted = registry.get(recipeId)?.get(1);
  if (accepted?.kind !== 'spatial' || accepted.encounterId !== motion.encounter || registry.get(recipeId)?.has(2))
    throw new Error('Stage 04C-18 observation does not match the accepted demonstration of ' + recipeId);
  register({ ...accepted, revision: 2, status: 'candidate',
    provenance: 'Stage 04C-18 candidate: bounded observation from the historical V17 endpoint.',
    observation: Object.freeze({ kind: 'encounter-motion', motion: motion.id }) });
}

for (const [recipeId, motion] of Object.entries(CAMERA_OBSERVATIONS_04C19)) {
  const accepted = registry.get(recipeId)?.get(1);
  if (accepted?.kind !== 'spatial' || accepted.encounterId !== motion.encounter || registry.get(recipeId)?.has(2))
    throw new Error('Stage 04C-19 observation does not match the accepted demonstration of ' + recipeId);
  register({ ...accepted, revision: 2, status: 'candidate',
    provenance: 'Stage 04C-19 candidate: bounded observation from the historical V15 endpoint.',
    observation: Object.freeze({ kind: 'encounter-motion', motion: motion.id }) });
}

for (const [recipeId, motion] of Object.entries(CAMERA_OBSERVATIONS_04C20)) {
  const accepted = registry.get(recipeId)?.get(1);
  if (accepted?.kind !== 'spatial' || accepted.encounterId !== motion.encounter || registry.get(recipeId)?.has(2))
    throw new Error('Stage 04C-20 observation does not match the accepted demonstration of ' + recipeId);
  register({ ...accepted, revision: 2, status: 'candidate',
    provenance: 'Stage 04C-20 candidate: bounded observation from the historical V13 endpoint.',
    observation: Object.freeze({ kind: 'encounter-motion', motion: motion.id }) });
}

for (const [recipeId, motion] of Object.entries(CAMERA_OBSERVATIONS_04C21)) {
  const accepted = registry.get(recipeId)?.get(1);
  if (accepted?.kind !== 'spatial' || accepted.encounterId !== motion.encounter || registry.get(recipeId)?.has(2))
    throw new Error('Stage 04C-21 observation does not match the accepted demonstration of ' + recipeId);
  register({ ...accepted, revision: 2, status: 'candidate',
    provenance: 'Stage 04C-21 candidate: bounded observation from the historical shared shot endpoint.',
    observation: Object.freeze({ kind: 'encounter-motion', motion: motion.id }) });
}

for (const [recipeId, motion] of Object.entries(CAMERA_OBSERVATIONS_04C22)) {
  const accepted = registry.get(recipeId)?.get(1);
  if (accepted?.kind !== 'spatial' || accepted.encounterId !== motion.encounter || registry.get(recipeId)?.has(2))
    throw new Error('Stage 04C-22 observation does not match the accepted demonstration of ' + recipeId);
  register({ ...accepted, revision: 2, status: 'candidate',
    provenance: 'Stage 04C-22 candidate: bounded observation from the historical shared shot endpoint.',
    observation: Object.freeze({ kind: 'encounter-motion', motion: motion.id }) });
}

for (const [recipeId, motion] of Object.entries(CAMERA_OBSERVATIONS_04C23)) {
  const accepted = registry.get(recipeId)?.get(1);
  if (accepted?.kind !== 'spatial' || accepted.encounterId !== motion.encounter || registry.get(recipeId)?.has(2))
    throw new Error('Stage 04C-23 observation does not match the accepted demonstration of ' + recipeId);
  register({ ...accepted, revision: 2, status: 'candidate',
    provenance: 'Stage 04C-23 candidate: bounded observation from the historical field transition endpoint.',
    observation: Object.freeze({ kind: 'encounter-motion', motion: motion.id }) });
}

for (const [recipeId, motion] of Object.entries(CAMERA_OBSERVATIONS_04C24)) {
  const accepted = registry.get(recipeId)?.get(1);
  if (accepted?.kind !== 'spatial' || accepted.encounterId !== motion.encounter || registry.get(recipeId)?.has(2))
    throw new Error('Stage 04C-24 observation does not match the accepted demonstration of ' + recipeId);
  register({ ...accepted, revision: 2, status: 'candidate',
    provenance: 'Stage 04C-24 candidate: bounded observation from the historical lens or radio endpoint.',
    observation: Object.freeze({ kind: 'encounter-motion', motion: motion.id }) });
}

if (REACH_V18_SUCCESSOR_RUNTIME) {
  const accepted = registry.get('l-v14-bootes')?.get(1);
  if (accepted?.kind !== 'spatial' || accepted.encounterId !== 'bootes-void' || registry.get('l-v14-bootes')?.has(3))
    throw new Error('Boötes survey revision 3 does not match the accepted demonstration');
  register({ ...accepted, revision: 3, status: REACH_V18_PRODUCTION_SUCCESSOR ? 'accepted' : 'candidate',
    provenance: 'V18 integration Stage 03B: revision 1 demonstration plus DESI population and Leaving the Crowd choreography '
      + '(src/reach/survey/). Pending owner visual review.',
    observation: Object.freeze({ kind: 'encounter-motion', motion: SURVEY_BOOTES_LEAVING_CROWD_ID }) });
  if (REACH_V18_INTEGRATION_COMA) {
    const coma = registry.get('l-v18-coma')?.get(1);
    if (coma?.kind !== 'spatial' || coma.encounterId !== 'coma-inside-crowd'
      || coma.observation.kind !== 'encounter-motion' || coma.observation.motion !== SURVEY_COMA_INSIDE_CROWD_ID)
      throw new Error('Coma survey revision 1 does not match the Stage 03B registration');
  }
  for (const destinationId of INTEGRATED_STELLAR_DESTINATIONS) {
    const revision = integrationStellarRecipeRevision(destinationId, 'accepted');
    if (revision === undefined || registry.get(destinationId)?.has(revision)) continue;
    const accepted = registry.get(destinationId)?.get(1);
    if (accepted) {
      register({ ...accepted, revision, status: REACH_V18_PRODUCTION_SUCCESSOR || revision === 1 ? 'accepted' : 'candidate',
        provenance: 'V18 integration Stage 03C: stellar photosphere S2 revision ' + revision
          + ' (presentation only; timing unchanged).',
        observation: accepted.observation });
      continue;
    }
    // Presentation only: no demonstration, so the visit keeps its whole configured observation.
    register({
      recipeId: destinationId,
      revision,
      destinationId,
      demonstrationSeconds: 0,
      observation: HOLD,
      status: REACH_V18_PRODUCTION_SUCCESSOR || revision === 1 ? 'accepted' : 'candidate',
      provenance: 'V18 integration Stage 03C: stellar photosphere S2 revision ' + revision
        + ' (observation hold; catalogue timing).',
      kind: 'spatial',
      encounterId: encounters[destinationId] ?? destinationId,
    });
  }
}

if (REACH_V18_PRODUCTION_SUCCESSOR) {
  const promoteRevision = (recipeId: string, revision: number) => {
    const revisions = registry.get(recipeId);
    const rev = revisions?.get(revision);
    if (!rev || rev.status === 'accepted') return;
    revisions!.set(revision, Object.freeze({ ...rev, status: 'accepted',
      provenance: rev.provenance + ' Promoted for V18 production successor (STABILIZATION-03).' }));
  };
  for (const id of V18_BATCH_RECIPE_IDS) promoteRevision(id, 1);
  promoteRevision('l-v14-bootes', 3);
  if (REACH_V18_INTEGRATION_COMA) {
    promoteRevision('l-v18-coma', 1);
    promoteRevision('saturn-rings', 1);
  }
  for (const destinationId of INTEGRATED_STELLAR_DESTINATIONS) {
    const revision = integrationStellarRecipeRevision(destinationId, 'accepted');
    const recipeId = recipeIdFor(destinationId);
    if (revision !== undefined && recipeId) promoteRevision(recipeId, revision);
  }
}

/** Read-only view of every executable revision. Tests may add clearly synthetic revisions and remove them. */
export const REACH_RECIPE_REVISIONS: ReadonlyMap<string, ReadonlyMap<number, RecipeRevision>> = registry;

/** The executable definition for a saved reference, or undefined. Never falls back to another revision. */
export function recipeRevision(recipe: TimingRecipe | undefined, destinationId?: string): RecipeRevision | undefined {
  if (!recipe || typeof recipe.recipeId !== 'string' || !Number.isSafeInteger(recipe.revision)) return undefined;
  const found = registry.get(recipe.recipeId)?.get(recipe.revision);
  return found && (destinationId === undefined || found.destinationId === destinationId) ? found : undefined;
}

/**
 * Which revision a new visit uses. `accepted` keeps every recipe on its accepted historical
 * revision. `candidate` selects the Stage 03 pilot candidates and is available only in isolated
 * development. A channel never affects restoration: a saved visit always uses its saved revision.
 */
export type RecipeChannel = 'accepted' | 'candidate' | 'candidate-04a' | 'candidate-04a-r' | 'candidate-04b-1' | 'candidate-04b-2' | 'candidate-04b-3' | 'candidate-04b-4' | 'candidate-04b-5' | 'candidate-04c-1' | 'candidate-04c-2' | 'candidate-04c-3' | 'candidate-04c-4' | 'candidate-04c-5' | 'candidate-04c-6' | 'candidate-04c-7' | 'candidate-04c-8' | 'candidate-04c-9' | 'candidate-04c-10' | 'candidate-04c-11' | 'candidate-04c-12' | 'candidate-04c-13' | 'candidate-04c-14' | 'candidate-04c-15' | 'candidate-04c-16' | 'candidate-04c-17' | 'candidate-04c-18' | 'candidate-04c-19' | 'candidate-04c-20' | 'candidate-04c-21' | 'candidate-04c-22' | 'candidate-04c-23' | 'candidate-04c-24' | 'candidate-04c-25' | 'integration-candidate-planner';
const PRIOR_CHANNELS = {
  accepted: Object.freeze({}),
  candidate: Object.freeze({ 'comet-67p': 2, 'alpha-binary': 2, 'sagittarius-a': 2 }),
  // Stage 04A review (development only): the current candidate of each pilot.
  'candidate-04a': Object.freeze({ 'comet-67p': 2, 'alpha-binary': 3, 'sagittarius-a': 2 }),
  // Stage 04A-R review (development only): 04A plus the constant-rate 67P candidate.
  'candidate-04a-r': Object.freeze({ 'comet-67p': 3, 'alpha-binary': 3, 'sagittarius-a': 2 }),
  // Stage 04B-1 review (development only): 04A-R plus the six revision 2 layer-encounter candidates.
  'candidate-04b-1': Object.freeze({ 'comet-67p': 3, 'alpha-binary': 3, 'sagittarius-a': 2,
    ...Object.fromEntries(Object.keys(V17_SUBJECT_MOTION_R2).map(id => ['l-v17-' + id, 2])) }),
  // Stage 04B-2 review (development only, cumulative): 04B-1 plus the five revision 2 candidates of 04B-2.
  'candidate-04b-2': Object.freeze({ 'comet-67p': 3, 'alpha-binary': 3, 'sagittarius-a': 2,
    ...Object.fromEntries([...Object.keys(V17_SUBJECT_MOTION_R2), ...Object.keys(V17_SUBJECT_MOTION_04B2)]
      .map(id => ['l-v17-' + id, 2])) }),
};
const CANDIDATE_04B3 = Object.freeze({ ...PRIOR_CHANNELS['candidate-04b-2'],
  ...Object.fromEntries(Object.keys(TRANSIENT_OBSERVATIONS).map(id => [id, 2])) });
const CANDIDATE_04B4 = Object.freeze({ ...CANDIDATE_04B3,
  ...Object.fromEntries(Object.keys(PERIODIC_OBSERVATIONS).map(id => [id, 2])) });
const CANDIDATE_04B5 = Object.freeze({ ...CANDIDATE_04B4,
  ...Object.fromEntries(Object.keys(SPECIALIZED_OBSERVATIONS).map(id => [id, 2])) });
const CANDIDATE_04C1 = Object.freeze({ ...CANDIDATE_04B5,
  ...Object.fromEntries(Object.keys(CAMERA_OBSERVATIONS_04C1).map(id => [id, 2])) });
const CANDIDATE_04C2 = Object.freeze({ ...CANDIDATE_04C1,
  ...Object.fromEntries(Object.keys(CAMERA_OBSERVATIONS_04C2).map(id => [id, 2])) });
const CANDIDATE_04C3 = Object.freeze({ ...CANDIDATE_04C2,
  ...Object.fromEntries(Object.keys(CAMERA_OBSERVATIONS_04C3).map(id => [id, 2])) });
const CANDIDATE_04C4 = Object.freeze({ ...CANDIDATE_04C3,
  ...Object.fromEntries(Object.keys(CAMERA_OBSERVATIONS_04C4).map(id => [id, 2])) });
const CANDIDATE_04C5 = Object.freeze({ ...CANDIDATE_04C4,
  ...Object.fromEntries(Object.keys(CAMERA_OBSERVATIONS_04C5).map(id => [id, 2])) });
const CANDIDATE_04C6 = Object.freeze({ ...CANDIDATE_04C5,
  ...Object.fromEntries(Object.keys(CAMERA_OBSERVATIONS_04C6).map(id => [id, 2])) });
const CANDIDATE_04C7 = Object.freeze({ ...CANDIDATE_04C6,
  ...Object.fromEntries(Object.keys(CAMERA_OBSERVATIONS_04C7).map(id => [id, 2])) });
const CANDIDATE_04C8 = Object.freeze({ ...CANDIDATE_04C7,
  ...Object.fromEntries(Object.keys(CAMERA_OBSERVATIONS_04C8).map(id => [id, 2])) });
const CANDIDATE_04C9 = Object.freeze({ ...CANDIDATE_04C8,
  ...Object.fromEntries(Object.keys(CAMERA_OBSERVATIONS_04C9).map(id => [id, 2])) });
const CANDIDATE_04C10 = Object.freeze({ ...CANDIDATE_04C9,
  ...Object.fromEntries(Object.keys(CAMERA_OBSERVATIONS_04C10).map(id => [id, 2])) });
const CANDIDATE_04C11 = Object.freeze({ ...CANDIDATE_04C10,
    ...Object.fromEntries(Object.keys(CAMERA_OBSERVATIONS_04C11).map(id => [id, 2])) });
const CANDIDATE_04C12 = Object.freeze({ ...CANDIDATE_04C11,
  ...Object.fromEntries(Object.keys(CAMERA_OBSERVATIONS_04C12).map(id => [id, 2])) });
const CANDIDATE_04C13 = Object.freeze({ ...CANDIDATE_04C12,
  ...Object.fromEntries(Object.keys(CAMERA_OBSERVATIONS_04C13).map(id => [id, 2])) });
const CANDIDATE_04C14 = Object.freeze({ ...CANDIDATE_04C13,
  ...Object.fromEntries(Object.keys(CAMERA_OBSERVATIONS_04C14).map(id => [id, 2])) });
const CANDIDATE_04C15 = Object.freeze({ ...CANDIDATE_04C14,
  ...Object.fromEntries(Object.keys(CAMERA_OBSERVATIONS_04C15).map(id => [id, 2])) });
const CANDIDATE_04C16 = Object.freeze({ ...CANDIDATE_04C15,
  ...Object.fromEntries(Object.keys(CAMERA_OBSERVATIONS_04C16).map(id => [id, 2])) });
const CANDIDATE_04C17 = Object.freeze({ ...CANDIDATE_04C16,
    ...Object.fromEntries(Object.keys(CAMERA_OBSERVATIONS_04C17).map(id => [id, 2])) });
const CANDIDATE_04C18 = Object.freeze({ ...CANDIDATE_04C17,
    ...Object.fromEntries(Object.keys(CAMERA_OBSERVATIONS_04C18).map(id => [id, 2])) });
const CANDIDATE_04C19 = Object.freeze({ ...CANDIDATE_04C18,
    ...Object.fromEntries(Object.keys(CAMERA_OBSERVATIONS_04C19).map(id => [id, 2])) });
const CANDIDATE_04C20 = Object.freeze({ ...CANDIDATE_04C19,
    ...Object.fromEntries(Object.keys(CAMERA_OBSERVATIONS_04C20).map(id => [id, 2])) });
const CANDIDATE_04C21 = Object.freeze({ ...CANDIDATE_04C20,
    ...Object.fromEntries(Object.keys(CAMERA_OBSERVATIONS_04C21).map(id => [id, 2])) });
const CANDIDATE_04C22 = Object.freeze({ ...CANDIDATE_04C21,
    ...Object.fromEntries(Object.keys(CAMERA_OBSERVATIONS_04C22).map(id => [id, 2])) });
const CANDIDATE_04C23 = Object.freeze({ ...CANDIDATE_04C22,
    ...Object.fromEntries(Object.keys(CAMERA_OBSERVATIONS_04C23).map(id => [id, 2])) });
const CANDIDATE_04C24 = Object.freeze({ ...CANDIDATE_04C23,
    ...Object.fromEntries(Object.keys(CAMERA_OBSERVATIONS_04C24).map(id => [id, 2])) });
const CHANNELS: Record<RecipeChannel, Readonly<Record<string, number>>> = {
  ...PRIOR_CHANNELS,
  'candidate-04b-3': CANDIDATE_04B3,
  'candidate-04b-4': CANDIDATE_04B4,
  'candidate-04b-5': CANDIDATE_04B5,
  'candidate-04c-1': CANDIDATE_04C1,
  'candidate-04c-2': CANDIDATE_04C2,
  'candidate-04c-3': CANDIDATE_04C3,
  'candidate-04c-4': CANDIDATE_04C4,
  'candidate-04c-5': CANDIDATE_04C5,
  'candidate-04c-6': CANDIDATE_04C6,
  'candidate-04c-7': CANDIDATE_04C7,
  'candidate-04c-8': CANDIDATE_04C8,
  'candidate-04c-9': CANDIDATE_04C9,
  'candidate-04c-10': CANDIDATE_04C10,
  'candidate-04c-11': CANDIDATE_04C11,
  'candidate-04c-12': CANDIDATE_04C12,
  'candidate-04c-13': CANDIDATE_04C13,
  'candidate-04c-14': CANDIDATE_04C14,
  'candidate-04c-15': CANDIDATE_04C15,
  'candidate-04c-16': CANDIDATE_04C16,
  'candidate-04c-17': CANDIDATE_04C17,
  'candidate-04c-18': CANDIDATE_04C18,
  'candidate-04c-19': CANDIDATE_04C19,
  'candidate-04c-20': CANDIDATE_04C20,
  'candidate-04c-21': CANDIDATE_04C21,
  'candidate-04c-22': CANDIDATE_04C22,
  'candidate-04c-23': CANDIDATE_04C23,
  'candidate-04c-24': CANDIDATE_04C24,
  'candidate-04c-25': Object.freeze({ ...CANDIDATE_04C24, arrokoth: 2,
    ...Object.fromEntries(Object.keys(PERIODIC_04C25).map(id => [id, 2])) }),
  // Isolated V18 integration planner and timing fixtures only.
  'integration-candidate-planner': Object.freeze({}),
};
export const RECIPE_CHANNELS: readonly RecipeChannel[] = Object.freeze(Object.keys(CHANNELS) as RecipeChannel[]);

/** The channel V17.1 Local RC3 shipped with, which V18 continues (PRODUCTION-RECIPE-POLICY, category A). */
export const V171_PRODUCTION_CHANNEL = 'candidate-04c-25' satisfies RecipeChannel;

/** Preferred executable revision for a new visit on the integration-candidate planner. */
export function integrationPreferredTimingRecipe(destinationId: string): TimingRecipe | undefined {
  if (!REACH_V18_INTEGRATION_CANDIDATE) return undefined;
  const stellarRev = integrationStellarRecipeRevision(destinationId, 'accepted');
  if (stellarRev !== undefined) {
    const stellarRecipeId = recipeIdFor(destinationId) ?? destinationId;
    if (registry.get(stellarRecipeId)?.has(stellarRev))
      return { recipeId: stellarRecipeId, revision: stellarRev };
  }
  const recipeId = recipeIdFor(destinationId);
  if (!recipeId) return undefined;
  const accepted = selectRecipe(destinationId, 'accepted');
  const candidate = selectRecipe(destinationId, 'candidate');
  const acceptedKey = accepted ? recipeKey(accepted) : undefined;
  const candidateKey = candidate ? recipeKey(candidate) : undefined;
  const chosen = candidateKey && candidateKey !== acceptedKey ? candidate : accepted;
  return chosen && { recipeId: chosen.recipeId, revision: chosen.revision };
}

export function selectRecipe(destinationId: string, channel: RecipeChannel = 'accepted'): RecipeRevision | undefined {
  if (REACH_V18_PRODUCTION_SUCCESSOR && channel === 'accepted') {
    const recipeId = recipeIdFor(destinationId);
    return recipeId === undefined ? undefined : registry.get(recipeId)?.get(
      PRODUCTION_SUCCESSOR_ACCEPTED[recipeId] ?? CHANNELS[V171_PRODUCTION_CHANNEL][recipeId] ?? 1);
  }
  if (REACH_V18_INTEGRATION_CANDIDATE && channel === 'integration-candidate-planner') {
    const preferred = integrationPreferredTimingRecipe(destinationId);
    return preferred ? recipeRevision(preferred, destinationId) : undefined;
  }
  const recipeId = recipeIdFor(destinationId);
  if (!recipeId) return undefined;
  const stellarRev = integrationStellarRecipeRevision(destinationId, channel);
  if (stellarRev !== undefined && registry.get(recipeId)?.has(stellarRev))
    return registry.get(recipeId)!.get(stellarRev);
  if (REACH_V18_SUCCESSOR_RUNTIME && recipeId === 'l-v14-bootes' && channel !== 'accepted')
    return registry.get(recipeId)?.get(3) ?? registry.get(recipeId)?.get(CHANNELS[channel][recipeId] ?? 1);
  if (REACH_V18_SUCCESSOR_RUNTIME && REACH_V18_INTEGRATION_COMA && recipeId === 'l-v18-coma' && channel !== 'accepted')
    return registry.get(recipeId)?.get(1);
  return registry.get(recipeId)?.get(CHANNELS[channel][recipeId] ?? 1);
}

/** Absolute observation angle in degrees at `elapsed` of a dwell lasting `duration`. */
export function observationDegrees(observation: ObservationComposition, elapsed: number, duration: number): number {
  if (observation.kind === 'hold' || observation.kind === 'binary-tour' || observation.kind === 'encounter-motion'
    || !(duration > 0)) return 0;
  const ramp = Math.min(observation.rampSeconds, duration / 2);
  const travel = duration - ramp;
  if (travel <= 0) return 0;
  const t = Math.min(duration, Math.max(0, elapsed));
  const covered = t < ramp ? t * t / (2 * ramp)
    : t > duration - ramp ? travel - (duration - t) ** 2 / (2 * ramp) : t - ramp / 2;
  const rate = observation.degreesPerSecond;
  const total = observation.kind === 'body-turn'
    ? 360 * Math.round(Math.abs(rate) * travel / 360) * Math.sign(rate)
    : observation.kind === 'body-spin' ? rate * travel
    : Math.sign(rate) * Math.min(Math.abs(rate) * travel, observation.maxDegrees ?? Infinity);
  return total * covered / travel;
}
