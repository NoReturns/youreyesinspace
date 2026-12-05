import type { Vector3 } from 'three';
import {
  isReachV17Stage1Encounter, REACH_V17_STAGE1_INFO, REACH_V17_STAGE1_LANDMARKS, reachV17BandMix, reachV17Stage1Hold,
  reachV17Stage1Pose, reachV17Stage1Visibility, reachV17ViewLabel, type ReachV17Stage1Encounter,
} from './ReachV17Stage1';
import {
  isReachV17Stage2Encounter, REACH_V17_STAGE2_INFO, REACH_V17_STAGE2_LANDMARKS, reachV17Stage2Label,
  reachV17Stage2Pose, type ReachV17Stage2Encounter,
} from './ReachV17Stage2';
import {
  isReachV17Body, isReachV17Stage3Encounter, REACH_V17_STAGE3_INFO, REACH_V17_STAGE3_LANDMARKS, reachV17Stage3Pose,
  type ReachV17Stage3Encounter,
} from './ReachV17Stage3';
import {
  isReachV17Stage4Encounter, REACH_V17_STAGE4_INFO, REACH_V17_STAGE4_LANDMARKS, reachV17Stage4Label, reachV17Stage4Pose,
  type ReachV17Stage4Encounter,
} from './ReachV17Stage4';

/** One registry for the V17 stages. */
export type ReachV17Encounter = ReachV17Stage1Encounter | ReachV17Stage2Encounter | ReachV17Stage3Encounter | ReachV17Stage4Encounter;
export const isReachV17Encounter = (id: string): id is ReachV17Encounter =>
  isReachV17Stage1Encounter(id) || isReachV17Stage2Encounter(id) || isReachV17Stage3Encounter(id) || isReachV17Stage4Encounter(id);
export const REACH_V17_INFO = { ...REACH_V17_STAGE1_INFO, ...REACH_V17_STAGE2_INFO, ...REACH_V17_STAGE3_INFO, ...REACH_V17_STAGE4_INFO };
export const REACH_V17_LANDMARKS = [...REACH_V17_STAGE1_LANDMARKS, ...REACH_V17_STAGE2_LANDMARKS, ...REACH_V17_STAGE3_LANDMARKS, ...REACH_V17_STAGE4_LANDMARKS];

export const reachV17Hold = (id: ReachV17Encounter) =>
  isReachV17Stage1Encounter(id) ? reachV17Stage1Hold(id) : REACH_V17_INFO[id].hold;
export const reachV17Visibility = (id: ReachV17Encounter) =>
  isReachV17Stage1Encounter(id) ? reachV17Stage1Visibility(id) : isReachV17Body(id) ? 0 : REACH_V17_INFO[id].visibility;
export const reachV17Label = (id: ReachV17Encounter, progress: number) =>
  isReachV17Stage1Encounter(id) ? reachV17ViewLabel(id, progress)
    : isReachV17Stage3Encounter(id) ? ['Time shown', REACH_V17_STAGE3_INFO[id].time] as [string, string]
    : isReachV17Stage4Encounter(id) ? reachV17Stage4Label(id, progress) : reachV17Stage2Label(id);
export const reachV17Pose = (id: ReachV17Encounter, center: Vector3, radius: number, fov: number,
  progress: number, inbound: boolean) => isReachV17Stage1Encounter(id)
  ? reachV17Stage1Pose(id, center, radius, fov, progress, inbound)
  : isReachV17Stage3Encounter(id) ? reachV17Stage3Pose(id, center, radius, fov, progress, inbound)
  : isReachV17Stage4Encounter(id) ? reachV17Stage4Pose(id, center, radius, fov, progress)
  : reachV17Stage2Pose(id, center, radius, fov, progress, inbound);

/** Share of the Milky Way glow hidden during a scene. The Radio Arc's visible-light beat restores it. */
export function reachV17Quiet(id: ReachV17Encounter, progress: number): number {
  if (id === 'radioarc') return .93 * (1 - reachV17BandMix(id, progress));
  if (id === 'barnard68') return .975;
  if (id === 'radcliffe') return .90;
  return isReachV17Stage1Encounter(id) ? .86 : .80;
}
