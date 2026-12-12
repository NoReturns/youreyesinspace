import type { ReachV13Stage1Encounter } from '../ReachV13Stage1';
import type { ReachV13Stage3Encounter } from '../ReachV13Stage3';
import type { ReachV13Stage4Encounter } from '../ReachV13Stage4';
import type { CameraObservation04C1 } from './CameraObservation04C1';

type Encounter = Extract<ReachV13Stage1Encounter, 'e0102-bands'>
  | Extract<ReachV13Stage4Encounter, 'fermi-bubbles'>
  | Extract<ReachV13Stage3Encounter, 'ngc4631-radio-halo'>;

export interface CameraObservation04C9 extends Omit<CameraObservation04C1, 'encounter'> {
  readonly encounter: Encounter;
}

const skyNorth = Object.freeze([0, 1, 0] as const);
function define(encounter: Encounter, maxDegrees: number, degreesPerSecond: number,
  caption: string): CameraObservation04C9 {
  return Object.freeze({ id: 'camera-observation-04c9:' + encounter, encounter, historicalEndpoint: true,
    camera: Object.freeze({ axis: skyNorth, degreesPerSecond, rampSeconds: 18, maxDegrees }),
    card: Object.freeze(['View', caption] as const) });
}

export const CAMERA_OBSERVATIONS_04C9 = Object.freeze({
  // Effect 17 returns to optical emphasis after the temporary X-ray pass.
  'l-v13-e0102': define('e0102-bands', 1.5, .011, 'False color: optical, X-ray, then optical'),
  'l-v13-fermi': define('fermi-bubbles', 1, .008, 'Illustrative gamma-ray lobes'),
  'l-v13-ngc4631': define('ngc4631-radio-halo', 1, .008, 'Schematic radio halo and reversals'),
});

const byId = new Map(Object.values(CAMERA_OBSERVATIONS_04C9).map(motion => [motion.id, motion]));
export const cameraObservation04C9 = (id: string | undefined): CameraObservation04C9 | undefined =>
  id === undefined ? undefined : byId.get(id);
