import type { ReachV14Stage2Encounter } from '../ReachV14Stage2';
import type { CameraObservation04C1 } from './CameraObservation04C1';

type Encounter = Extract<ReachV14Stage2Encounter,
  'einstein-cross' | 'sunburst-arcs'>;

export interface CameraObservation04C13 extends Omit<CameraObservation04C1, 'encounter'> {
  readonly encounter: Encounter;
}

const skyNorth = Object.freeze([0, 1, 0] as const);
function define(encounter: Encounter, maxDegrees: number, degreesPerSecond: number,
  caption: string): CameraObservation04C13 {
  return Object.freeze({ id: 'camera-observation-04c13:' + encounter, encounter, historicalEndpoint: true,
    camera: Object.freeze({ axis: skyNorth, degreesPerSecond, rampSeconds: 18, maxDegrees }),
    card: Object.freeze(['View', caption] as const) });
}

export const CAMERA_OBSERVATIONS_04C13 = Object.freeze({
  'l-v14-einsteincross': define('einstein-cross', .4, .003, 'Reconstructed image positions'),
  'l-v14-sunburst': define('sunburst-arcs', .7, .005, 'Illustrative arc geometry'),
});

const byId = new Map(Object.values(CAMERA_OBSERVATIONS_04C13).map(motion => [motion.id, motion]));
export const cameraObservation04C13 = (id: string | undefined): CameraObservation04C13 | undefined =>
  id === undefined ? undefined : byId.get(id);
