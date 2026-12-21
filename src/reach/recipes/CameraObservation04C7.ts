import type { ReachV14Stage3Encounter } from '../ReachV14Stage3';
import type { CameraObservation04C1 } from './CameraObservation04C1';

type Encounter = Extract<ReachV14Stage3Encounter, 'bootes-void' | 'sloan-wall'>;
export interface CameraObservation04C7 extends Omit<CameraObservation04C1, 'encounter'> {
  readonly encounter: Encounter;
}

function define(encounter: Encounter, caption: string): CameraObservation04C7 {
  return Object.freeze({ id: 'camera-observation-04c7:' + encounter, encounter, historicalEndpoint: true,
    camera: Object.freeze({ axis: Object.freeze([0, 1, 0] as const), degreesPerSecond: .014,
      rampSeconds: 18, maxDegrees: 2 }),
    card: Object.freeze(['View', caption] as const) });
}

export const CAMERA_OBSERVATIONS_04C7 = Object.freeze({
  'l-v14-bootes': define('bootes-void', 'Illustrative survey: sparse interior and populated rim'),
  'l-v14-sloan': define('sloan-wall', 'Illustrative survey: extended galaxy sheet'),
});

const byId = new Map(Object.values(CAMERA_OBSERVATIONS_04C7).map(motion => [motion.id, motion]));
export const cameraObservation04C7 = (id: string | undefined): CameraObservation04C7 | undefined =>
  id === undefined ? undefined : byId.get(id);
