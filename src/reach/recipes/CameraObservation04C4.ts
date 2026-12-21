import type { ReachV15Stage3Encounter } from '../ReachV15Stage3';
import type { ReachV15Stage4Encounter } from '../ReachV15Stage4';
import type { CameraObservation04C1 } from './CameraObservation04C1';

type Encounter = Extract<ReachV15Stage3Encounter, 'ngc3079-bubbles' | 'pictora-hotspot'>
  | Exclude<ReachV15Stage4Encounter, 'n6946bh1-fade'>;

export interface CameraObservation04C4 extends Omit<CameraObservation04C1, 'encounter'> {
  readonly encounter: Encounter;
}

const skyNorth = Object.freeze([0, 1, 0] as const);
function define(encounter: Encounter, maxDegrees: number, degreesPerSecond: number,
  caption: string): CameraObservation04C4 {
  return Object.freeze({ id: 'camera-observation-04c4:' + encounter, encounter, historicalEndpoint: true,
    camera: Object.freeze({ axis: skyNorth, degreesPerSecond, rampSeconds: 18, maxDegrees }),
    card: Object.freeze(['View', caption] as const) });
}

export const CAMERA_OBSERVATIONS_04C4 = Object.freeze({
  'l-v15-ngc3079': define('ngc3079-bubbles', 3, .022, 'Reconstructed disc and X-ray bubble rims'),
  'l-v15-pictora': define('pictora-hotspot', 2, .014, 'Reconstructed radio lobes and X-ray jet'),
  'l-v15-leda074886': define('leda074886-box', 2, .014, 'Reconstructed boxy envelope and tilted disc'),
  'l-v15-rbh1': define('rbh1-wake', 1.5, .011, 'Reconstructed emission streak and gas knot'),
  'l-v15-ngc4214': define('ngc4214-cavities', 3, .022, 'Reconstructed cavities and ionized rims'),
  'l-v15-ngc1569': define('ngc1569-clusters', 2.5, .018, 'Reconstructed star clusters and gas threads'),
  'l-v15-infinity': define('infinity-rings', 2, .014, 'Reconstructed twin rings and merging front'),
});

const byId = new Map(Object.values(CAMERA_OBSERVATIONS_04C4).map(motion => [motion.id, motion]));
export const cameraObservation04C4 = (id: string | undefined): CameraObservation04C4 | undefined =>
  id === undefined ? undefined : byId.get(id);
