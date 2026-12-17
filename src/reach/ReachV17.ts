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
import {
  isReachV18Batch1Encounter, REACH_V18_BATCH1_INFO, REACH_V18_BATCH1_LANDMARKS, reachV18Batch1Label, reachV18Batch1Pose,
  type ReachV18Batch1Encounter,
} from './ReachV18Batch1';
import { isReachV18Batch2Encounter, REACH_V18_BATCH2_INFO, type ReachV18Batch2Encounter } from './ReachV18Batch2';
import { REACH_V18_COMA_LANDMARK } from './ReachV18Coma';

/** One registry for the V17 stages and the isolated V18 batches, which only an isolated build can visit. */
export type ReachV17Encounter = ReachV17Stage1Encounter | ReachV17Stage2Encounter | ReachV17Stage3Encounter | ReachV17Stage4Encounter | ReachV18Batch1Encounter | ReachV18Batch2Encounter;
export const isReachV17Encounter = (id: string): id is ReachV17Encounter =>
  isReachV17Stage1Encounter(id) || isReachV17Stage2Encounter(id) || isReachV17Stage3Encounter(id) || isReachV17Stage4Encounter(id) || isReachV18Batch1Encounter(id) || isReachV18Batch2Encounter(id);
export const REACH_V17_INFO = { ...REACH_V17_STAGE1_INFO, ...REACH_V17_STAGE2_INFO, ...REACH_V17_STAGE3_INFO, ...REACH_V17_STAGE4_INFO, ...REACH_V18_BATCH1_INFO, ...REACH_V18_BATCH2_INFO };
export const REACH_V17_LANDMARKS = [...REACH_V17_STAGE1_LANDMARKS, ...REACH_V17_STAGE2_LANDMARKS, ...REACH_V17_STAGE3_LANDMARKS, ...REACH_V17_STAGE4_LANDMARKS, ...REACH_V18_BATCH1_LANDMARKS,
  ...(REACH_V18_COMA_LANDMARK ? [REACH_V18_COMA_LANDMARK] : [])];

export const reachV17Hold = (id: ReachV17Encounter) =>
  isReachV17Stage1Encounter(id) ? reachV17Stage1Hold(id) : REACH_V17_INFO[id].hold;
export const reachV17Visibility = (id: ReachV17Encounter) =>
  isReachV17Stage1Encounter(id) ? reachV17Stage1Visibility(id) : isReachV17Body(id) || isReachV18Batch2Encounter(id) ? 0 : REACH_V17_INFO[id].visibility;
export const reachV17Label = (id: ReachV17Encounter, progress: number) =>
  isReachV18Batch1Encounter(id) ? reachV18Batch1Label(id) : isReachV18Batch2Encounter(id) ? [...REACH_V18_BATCH2_INFO[id].motion] as [string, string]
    : isReachV17Stage1Encounter(id) ? reachV17ViewLabel(id, progress)
    : isReachV17Stage3Encounter(id) ? ['Time shown', REACH_V17_STAGE3_INFO[id].time] as [string, string]
    : isReachV17Stage4Encounter(id) ? reachV17Stage4Label(id, progress) : reachV17Stage2Label(id);
/** Batch 2 scenes are posed by the director, from where their body stands. */
export const reachV17Pose = (id: Exclude<ReachV17Encounter, ReachV18Batch2Encounter>, center: Vector3, radius: number, fov: number,
  progress: number, inbound: boolean) => isReachV18Batch1Encounter(id)
  ? reachV18Batch1Pose(id, center, radius, progress) : isReachV17Stage1Encounter(id)
  ? reachV17Stage1Pose(id, center, radius, fov, progress, inbound)
  : isReachV17Stage3Encounter(id) ? reachV17Stage3Pose(id, center, radius, fov, progress, inbound)
  : isReachV17Stage4Encounter(id) ? reachV17Stage4Pose(id, center, radius, fov, progress)
  : reachV17Stage2Pose(id, center, radius, fov, progress, inbound);

/** Share of the Milky Way glow hidden during a scene. The Radio Arc's visible-light beat restores it. */
export function reachV17Quiet(id: ReachV17Encounter, progress: number): number {
  if (id === 'radioarc') return .93 * (1 - reachV17BandMix(id, progress));
  if (id === 'barnard68') return .975;
  if (id === 'radcliffe') return .90;
  if (isReachV18Batch1Encounter(id)) return .45;
  return isReachV17Stage1Encounter(id) ? .86 : .80;
}
