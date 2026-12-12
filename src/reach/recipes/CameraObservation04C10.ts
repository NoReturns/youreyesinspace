import type { ReachV14Stage4Encounter } from '../ReachV14Stage4';
import type { CameraObservation04C1 } from './CameraObservation04C1';

type Encounter = Extract<ReachV14Stage4Encounter, 'ugc3697-warp' | 'ngc5291-debris' | 'ngc6240-nuclei'>;

export interface CameraObservation04C10 extends Omit<CameraObservation04C1, 'encounter'> {
  readonly encounter: Encounter;
}

const skyNorth = Object.freeze([0, 1, 0] as const);
function define(encounter: Encounter, maxDegrees: number, degreesPerSecond: number,
  caption: string): CameraObservation04C10 {
  return Object.freeze({ id: 'camera-observation-04c10:' + encounter, encounter, historicalEndpoint: true,
    camera: Object.freeze({ axis: skyNorth, degreesPerSecond, rampSeconds: 18, maxDegrees }),
    card: Object.freeze(['View', caption] as const) });
}

export const CAMERA_OBSERVATIONS_04C10 = Object.freeze({
  'l-v14-ugc3697': define('ugc3697-warp', 1, .008, 'Illustrative gas and stellar warp'),
  'l-v14-ngc5291': define('ngc5291-debris', 1.5, .011, 'Illustrative debris and tidal dwarfs'),
  'l-v14-ngc6240': define('ngc6240-nuclei', 1, .008, 'False-color nuclei and shocked gas'),
});

const byId = new Map(Object.values(CAMERA_OBSERVATIONS_04C10).map(motion => [motion.id, motion]));
export const cameraObservation04C10 = (id: string | undefined): CameraObservation04C10 | undefined =>
  id === undefined ? undefined : byId.get(id);
