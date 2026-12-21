import type { Mesh, ShaderMaterial } from 'three';
import type { Rng } from '../gen/SystemGenerator';
import type { ReachV17Encounter } from './ReachV17';
import { isReachV17Stage1Encounter } from './ReachV17Stage1';
import { makeReachV17Materials, makeReachV17Meshes, updateReachV17Materials } from './ReachV17Stage1Layers';
import { reachV17Stage1Samples } from './ReachV17Stage1Samples';
import { makeReachV17Stage2Materials, makeReachV17Stage2Meshes, reachV17Stage2Samples, updateReachV17Stage2Materials } from './ReachV17Stage2Layers';

import { isReachV17Stage3Encounter } from './ReachV17Stage3';
import { isReachBodyEncounter } from './ReachV18Registry';
import { makeReachV17Stage3Materials, makeReachV17Stage3Meshes, updateReachV17Stage3Materials } from './ReachV17Stage3Layers';
import { isReachV17Stage4Encounter } from './ReachV17Stage4';
import { isReachV18Batch1Encounter, REACH_V18_BATCH1_INFO } from './ReachV18Batch1';
import { makeReachV18Batch1Materials, makeReachV18Batch1Meshes, updateReachV18Batch1Materials } from './ReachV18Batch1Layers';
import { makeReachV17Stage4Materials, makeReachV17Stage4Meshes, updateReachV17Stage4Materials } from './ReachV17Stage4Layers';

type FrameUniforms = Parameters<typeof makeReachV17Materials>[1];
type Append = (x: number, y: number, z: number, size: number, weight: number,
  red: number, green: number, blue: number, channel: number) => void;

/** Scenes traced on one screen use no points, but the layer needs one. Bodies never reach this code. */
const empty = (add: Append) => add(0, 0, 0, .0001, 0, 0, 0, 0, 0);
export const reachV17Samples: Record<ReachV17Encounter, (add: Append, rng: Rng) => void> =
  { ...reachV17Stage1Samples, ...reachV17Stage2Samples, hh211: empty, ss433: empty, epsaur: empty, arrokoth: empty, comet67p: empty,
    radcliffe: empty, threec75: empty, j1531: empty, africa: empty, slug: empty,
    wd1856: empty, trappist1: empty, kepler16: empty, didymos: empty, hyperion: empty, chariklo: empty, atlas3i: empty, 'saturn-rings': empty };
export const makeReachV17Layers = (id: ReachV17Encounter, shared: FrameUniforms): ShaderMaterial[] =>
  isReachV18Batch1Encounter(id) ? makeReachV18Batch1Materials(id, shared) : isReachV17Stage1Encounter(id) ? makeReachV17Materials(id, shared) : isReachBodyEncounter(id) ? []
    : isReachV17Stage3Encounter(id) ? makeReachV17Stage3Materials(id, shared)
    : isReachV17Stage4Encounter(id) ? makeReachV17Stage4Materials(id, shared) : makeReachV17Stage2Materials(id, shared);
export const makeReachV17LayerMeshes = (id: ReachV17Encounter, materials: readonly ShaderMaterial[]): Mesh[] =>
  isReachV18Batch1Encounter(id) ? makeReachV18Batch1Meshes(id, materials) : isReachV17Stage1Encounter(id) ? makeReachV17Meshes(id, materials) : isReachBodyEncounter(id) ? []
    : isReachV17Stage3Encounter(id) ? makeReachV17Stage3Meshes(id, materials)
    : isReachV17Stage4Encounter(id) ? makeReachV17Stage4Meshes(id, materials) : makeReachV17Stage2Meshes(id, materials);
export function updateReachV17Layers(id: ReachV17Encounter, materials: readonly ShaderMaterial[],
  progress: number, earthward: number): void {
  if (isReachV18Batch1Encounter(id)) updateReachV18Batch1Materials(id, materials, progress * REACH_V18_BATCH1_INFO[id].hold);
  else if (isReachV17Stage1Encounter(id)) updateReachV17Materials(id, materials, progress, earthward);
  else if (isReachBodyEncounter(id)) return;
  else if (isReachV17Stage3Encounter(id)) updateReachV17Stage3Materials(id, materials, progress);
  else if (isReachV17Stage4Encounter(id)) updateReachV17Stage4Materials(id, materials, progress);
  else updateReachV17Stage2Materials(id, materials, progress);
}
