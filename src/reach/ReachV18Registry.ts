import type { Vector3 } from 'three';
import { isReachV17Body, type ReachV17Body } from './ReachV17Stage3';
import { isReachV18Batch1Encounter, REACH_V18_BATCH1_STOPS, V18_CLOCK_LEAD, v18Placements, v18SystemMotion, type ReachV18Batch1Encounter,
  type V18SystemMotion } from './ReachV18Batch1';
import { REACH_V18_BATCH1 } from './ReachV18Batch1Flag';
import { isReachV18Batch2Encounter, REACH_V18_BATCH2_IDS, REACH_V18_BATCH2_INFO, REACH_V18_BATCH2_STOPS, v18Batch2Placements, v18BodyPose,
  type ReachV18Batch2Encounter } from './ReachV18Batch2';
import { REACH_V18_BATCH2 } from './ReachV18Batch2Flag';
import { REACH_V18_COMA_PLACEMENTS, REACH_V18_COMA_STOP } from './ReachV18Coma';
import { REACH_V18_SATURN_STOP, SATURN_RINGS_ENCOUNTER, saturnRingsTurnRate } from './ReachV18Saturn';

/** What the isolated V18 batches and optional Coma add to the voyage. Empty in an ordinary build. */
export const V18_STOPS = [
  ...(REACH_V18_BATCH1 ? REACH_V18_BATCH1_STOPS : []),
  ...(REACH_V18_BATCH2 ? REACH_V18_BATCH2_STOPS : []),
  ...(REACH_V18_COMA_STOP ? [REACH_V18_COMA_STOP] : []),
  ...(REACH_V18_BATCH2 && REACH_V18_SATURN_STOP ? [REACH_V18_SATURN_STOP] : []),
];
export const V18_PLACEMENTS = [
  ...(REACH_V18_BATCH1 ? v18Placements : []),
  ...(REACH_V18_BATCH2 ? v18Batch2Placements : []),
  ...REACH_V18_COMA_PLACEMENTS,
];
/** New stops that follow a stop on the way out. */
export const v18StopsAfter = (id: string) => (V18_PLACEMENTS.find(place => place.before === id)?.ids ?? [])
  .map(added => V18_STOPS.find(stop => stop.id === added)!);

/** Encounters whose subject is a body of the Solar System, drawn by the body renderer and not by an encounter layer. */
export const isReachBodyEncounter = (id: string | undefined): id is ReachV17Body | ReachV18Batch2Encounter =>
  isReachV17Body(id) || isReachV18Batch2Encounter(id);
/** Encounters with one clock through approach, visit and departure. */
export type V18Encounter = ReachV18Batch1Encounter | ReachV18Batch2Encounter;
export const isV18Encounter = (id: string | undefined): id is V18Encounter =>
  id !== undefined && (isReachV18Batch1Encounter(id) || isReachV18Batch2Encounter(id));

export type V18BodyMotion = Omit<V18SystemMotion, 'encounter'> & { readonly encounter: ReachV18Batch2Encounter };
const bodyMotions = new Map(REACH_V18_BATCH2_IDS.map((id): [string, V18BodyMotion] => ['v18-system:' + id, Object.freeze({
  id: 'v18-system:' + id, encounter: id, demonstrationSeconds: REACH_V18_BATCH2_INFO[id].hold, system: true as const,
  card: REACH_V18_BATCH2_INFO[id].motion })]));
export const v18Motion = (id: string | undefined): V18SystemMotion | V18BodyMotion | undefined =>
  v18SystemMotion(id) ?? (id === undefined ? undefined : bodyMotions.get(id));

/** The body scene a subject clock belongs to, with seconds counted from arrival. */
export function v18BodyClock(motion: string | undefined, seconds: number | undefined): { id: ReachV18Batch2Encounter; seconds: number } | null {
  const body = motion === undefined ? undefined : bodyMotions.get(motion);
  return body ? { id: body.encounter, seconds: (seconds ?? 0) - V18_CLOCK_LEAD } : null;
}
/** How fast the camera turns about the pole, in radians per second, so a departure can ease it out. */
export function v18BodyTurnRate(id: ReachV18Batch2Encounter, toSun: Vector3, toParent: Vector3, seconds: number): number {
  if (id === SATURN_RINGS_ENCOUNTER) return saturnRingsTurnRate(toSun, seconds);
  const a = v18BodyPose(id, toSun, toParent, seconds).eye, b = v18BodyPose(id, toSun, toParent, seconds + .05).eye;
  return Math.atan2(b.x * a.z - b.z * a.x, b.x * a.x + b.z * a.z) / .05;
}
