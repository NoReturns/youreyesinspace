import type { ReachV14Stage1Encounter } from '../ReachV14Stage1';
import type { ReachV14Stage2Encounter } from '../ReachV14Stage2';
import type { ReachV14Stage3Encounter } from '../ReachV14Stage3';
import type { CameraObservation04C1 } from './CameraObservation04C1';

type Encounter = Extract<ReachV14Stage1Encounter | ReachV14Stage2Encounter | ReachV14Stage3Encounter,
  'perseus-filaments' | 'voorwerp-echo' | 'abell1367-cloud'>;

export interface CameraObservation04C11 extends Omit<CameraObservation04C1, 'encounter'> {
  readonly encounter: Encounter;
}

const skyNorth = Object.freeze([0, 1, 0] as const);
function define(encounter: Encounter, maxDegrees: number, degreesPerSecond: number,
  caption: string): CameraObservation04C11 {
  return Object.freeze({ id: 'camera-observation-04c11:' + encounter, encounter, historicalEndpoint: true,
    camera: Object.freeze({ axis: skyNorth, degreesPerSecond, rampSeconds: 18, maxDegrees }),
    card: Object.freeze(['View', caption] as const) });
}

export const CAMERA_OBSERVATIONS_04C11 = Object.freeze({
  'l-v14-ngc1275': define('perseus-filaments', 1.5, .011, 'Illustrative optical filaments'),
  'l-v14-hannysvoorwerp': define('voorwerp-echo', 1, .008, 'Illustrative oxygen emission'),
  'l-v14-abell1367': define('abell1367-cloud', 1.25, .009, 'False-color H-alpha and X-rays'),
});

const byId = new Map(Object.values(CAMERA_OBSERVATIONS_04C11).map(motion => [motion.id, motion]));
export const cameraObservation04C11 = (id: string | undefined): CameraObservation04C11 | undefined =>
  id === undefined ? undefined : byId.get(id);
