import type { ReachV16Encounter } from '../ReachV16Stage1';
import type { V17SubjectMotion } from './V17SubjectMotionR2';

export interface CameraObservation04C1 extends Pick<V17SubjectMotion, 'reframe'> {
  readonly id: string;
  readonly encounter: ReachV16Encounter;
  readonly historicalEndpoint: true;
  readonly camera: NonNullable<V17SubjectMotion['camera']>;
  readonly card: readonly [string, string];
}

const skyNorth = Object.freeze([0, 1, 0] as const);
function define(encounter: ReachV16Encounter, maxDegrees: number, degreesPerSecond: number,
  caption: string): CameraObservation04C1 {
  return Object.freeze({ id: 'camera-observation-04c1:' + encounter, encounter, historicalEndpoint: true,
    camera: Object.freeze({ axis: skyNorth, degreesPerSecond, rampSeconds: 18, maxDegrees }),
    card: Object.freeze(['View', caption] as const) });
}

export const CAMERA_OBSERVATIONS_04C1 = Object.freeze({
  'l-v16-guitar-nebula': define('guitar-nebula', 5, .035, 'Reconstructed bow and X-ray filament'),
  'l-v16-red-rectangle': define('red-rectangle', 3, .025, 'Reconstructed walls, rungs and obscured waist'),
  'l-v16-mira': define('mira', 5, .035, 'Reconstructed bow and ultraviolet wake'),
  'l-v16-taffy': define('taffy', 7, .045, 'Reconstructed discs and molecular bridge'),
  'l-v16-3c321': define('3c321', 5, .035, 'Reconstructed jet bend and companion'),
});

export const MIRA_CAMERA_MOTION = CAMERA_OBSERVATIONS_04C1['l-v16-mira'].id;
const byId = new Map(Object.values(CAMERA_OBSERVATIONS_04C1).map(motion => [motion.id, motion]));
export const cameraObservation04C1 = (id: string | undefined): CameraObservation04C1 | undefined =>
  id === undefined ? undefined : byId.get(id);
