import type { ReachV14Stage2Encounter } from '../ReachV14Stage2';
import type { ReachV14Stage3Encounter } from '../ReachV14Stage3';
import type { CameraObservation04C1 } from './CameraObservation04C1';

type Encounter = Extract<ReachV14Stage2Encounter | ReachV14Stage3Encounter,
  'abell3376-relics' | 'hercules-rings' | 'quasar-273'>;

export interface CameraObservation04C12 extends Omit<CameraObservation04C1, 'encounter'> {
  readonly encounter: Encounter;
}

const skyNorth = Object.freeze([0, 1, 0] as const);
function define(encounter: Encounter, maxDegrees: number, degreesPerSecond: number,
  caption: string): CameraObservation04C12 {
  return Object.freeze({ id: 'camera-observation-04c12:' + encounter, encounter, historicalEndpoint: true,
    camera: Object.freeze({ axis: skyNorth, degreesPerSecond, rampSeconds: 18, maxDegrees }),
    card: Object.freeze(['View', caption] as const) });
}

export const CAMERA_OBSERVATIONS_04C12 = Object.freeze({
  'l-v14-abell3376': define('abell3376-relics', 1.5, .011, 'Illustrative radio relics'),
  'l-v14-herculesa': define('hercules-rings', 1.15, .009, 'False-color radio lobes'),
  'l-v14-3c273': define('quasar-273', .8, .006, 'Optical jet, simulated mask'),
});

const byId = new Map(Object.values(CAMERA_OBSERVATIONS_04C12).map(motion => [motion.id, motion]));
export const cameraObservation04C12 = (id: string | undefined): CameraObservation04C12 | undefined =>
  id === undefined ? undefined : byId.get(id);
