import { ORC1_ENCOUNTER, ORC1_LANDMARK, ORC1_STOP } from './ReachV15Orc1';
import { REACH_V15_BATCH_LANDMARKS, REACH_V15_BATCH_STOPS, type ReachV15BatchEncounter } from './ReachV15Stage1Batch';
import { REACH_V15_STAGE2_LANDMARKS, REACH_V15_STAGE2_STOPS, type ReachV15Stage2Encounter } from './ReachV15Stage2';
import { REACH_V15_STAGE3_LANDMARKS, REACH_V15_STAGE3_STOPS, type ReachV15Stage3Encounter } from './ReachV15Stage3';
import { REACH_V15_STAGE4_LANDMARKS, REACH_V15_STAGE4_STOPS, type ReachV15Stage4Encounter } from './ReachV15Stage4';

export const REACH_V15_STOPS = [ORC1_STOP, ...REACH_V15_BATCH_STOPS,
  ...REACH_V15_STAGE2_STOPS, ...REACH_V15_STAGE3_STOPS, ...REACH_V15_STAGE4_STOPS];
export const REACH_V15_LANDMARKS = [ORC1_LANDMARK, ...REACH_V15_BATCH_LANDMARKS,
  ...REACH_V15_STAGE2_LANDMARKS, ...REACH_V15_STAGE3_LANDMARKS, ...REACH_V15_STAGE4_LANDMARKS];

type ReachV15Encounter = typeof ORC1_ENCOUNTER | ReachV15BatchEncounter | ReachV15Stage2Encounter
  | ReachV15Stage3Encounter | ReachV15Stage4Encounter;
const encounterKeys = new Set(REACH_V15_STOPS.map(stop => stop.developerEncounter));
export const isReachV15Encounter = (id: string): id is ReachV15Encounter =>
  encounterKeys.has(id as ReachV15Encounter);
