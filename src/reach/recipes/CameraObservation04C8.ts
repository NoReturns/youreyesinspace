import type { ReachV12Encounter } from '../ReachV12Stage1';
import type { ReachV12Stage2Encounter } from '../ReachV12Stage2';
import type { ReachV12Stage3Encounter } from '../ReachV12Stage3';
import type { CameraObservation04C1 } from './CameraObservation04C1';

type Encounter = Extract<ReachV12Encounter, 'virgo-hydrogen'>
  | Extract<ReachV12Stage2Encounter, 'ngc4625-uv' | 'ic342-infrared'>
  | Extract<ReachV12Stage3Encounter, 'ngc5253-radio'>;

export interface CameraObservation04C8 extends Omit<CameraObservation04C1, 'encounter'> {
  readonly encounter: Encounter;
}

const skyNorth = Object.freeze([0, 1, 0] as const);
function define(encounter: Encounter, maxDegrees: number, degreesPerSecond: number,
  caption: string): CameraObservation04C8 {
  return Object.freeze({ id: 'camera-observation-04c8:' + encounter, encounter, historicalEndpoint: true,
    camera: Object.freeze({ axis: skyNorth, degreesPerSecond, rampSeconds: 18, maxDegrees }),
    card: Object.freeze(['View', caption] as const) });
}

export const CAMERA_OBSERVATIONS_04C8 = Object.freeze({
  'l-v12-ngc4625': define('ngc4625-uv', 1.5, .011, 'Illustrated UV arms and optical disc'),
  'l-v12-ic342': define('ic342-infrared', 1.5, .011, 'Illustrated infrared spiral and foreground dust'),
  // The authored radio close-up returns to the dusty host. Keep the distance gate intact.
  'l-v12-ngc5253': define('ngc5253-radio', 1, .008, 'Illustrated radio close-up, then host galaxy'),
  'l-v12-ngc4532': define('virgo-hydrogen', 1, .008, 'Illustrated 21 cm bridge and compressed tail'),
});

const byId = new Map(Object.values(CAMERA_OBSERVATIONS_04C8).map(motion => [motion.id, motion]));
export const cameraObservation04C8 = (id: string | undefined): CameraObservation04C8 | undefined =>
  id === undefined ? undefined : byId.get(id);
