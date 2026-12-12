import { reachV17ViewLabel, type ReachV17Stage1Encounter } from '../ReachV17Stage1';
import type { CameraObservation04C1 } from './CameraObservation04C1';

type Encounter = Extract<ReachV17Stage1Encounter,
  'barnard68' | 'radioarc'>;

export interface CameraObservation04C14 extends Omit<CameraObservation04C1, 'encounter' | 'card'> {
  readonly encounter: Encounter;
  readonly card: (progress: number) => readonly [string, string];
}

const skyNorth = Object.freeze([0, 1, 0] as const);
function define(encounter: Encounter, maxDegrees: number, degreesPerSecond: number): CameraObservation04C14 {
  return Object.freeze({ id: 'camera-observation-04c14:' + encounter, encounter, historicalEndpoint: true,
    camera: Object.freeze({ axis: skyNorth, degreesPerSecond, rampSeconds: 18, maxDegrees }),
    card: (progress: number) => reachV17ViewLabel(encounter, progress)! });
}

export const CAMERA_OBSERVATIONS_04C14 = Object.freeze({
  'l-v17-barnard68': define('barnard68', .8, .006),
  'l-v17-radioarc': define('radioarc', .5, .004),
});

const byId = new Map(Object.values(CAMERA_OBSERVATIONS_04C14).map(motion => [motion.id, motion]));
export const cameraObservation04C14 = (id: string | undefined): CameraObservation04C14 | undefined =>
  id === undefined ? undefined : byId.get(id);
