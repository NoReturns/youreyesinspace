import type { ReachV13Stage1Encounter } from '../ReachV13Stage1';
import type { ReachV13Stage2Encounter } from '../ReachV13Stage2';
import type { ReachV13Stage3Encounter } from '../ReachV13Stage3';
import type { CameraObservation04C1 } from './CameraObservation04C1';

type Encounter = Exclude<ReachV13Stage1Encounter, 'e0102-bands'>
  | Extract<ReachV13Stage2Encounter, 'hh1177-disc' | 'mrk71-channel'>
  | Extract<ReachV13Stage3Encounter, 's26-cocoon' | 'ngc4522-stripping' | 'm49-shells'>;

export interface CameraObservation04C6 extends Omit<CameraObservation04C1, 'encounter'> {
  readonly encounter: Encounter;
}

const skyNorth = Object.freeze([0, 1, 0] as const);
function define(encounter: Encounter, maxDegrees: number, degreesPerSecond: number,
  caption: string): CameraObservation04C6 {
  return Object.freeze({ id: 'camera-observation-04c6:' + encounter, encounter, historicalEndpoint: true,
    camera: Object.freeze({ axis: skyNorth, degreesPerSecond, rampSeconds: 18, maxDegrees }),
    card: Object.freeze(['View', caption] as const) });
}

export const CAMERA_OBSERVATIONS_04C6 = Object.freeze({
  'l-v13-snr0540': define('snr0540-wind', 2.5, .018, 'Illustrated wind nebula and ejecta'),
  'l-v13-hh1177': define('hh1177-disc', 1.5, .011, 'Reconstructed disc and polar jets'),
  'l-v13-fornax5': define('fornax5-nested', 1.5, .011, 'Illustrated host and offset cluster'),
  'l-v13-ngc185': define('ngc185-dust', 2.5, .018, 'Illustrated central dust clouds'),
  'l-v13-s26': define('s26-cocoon', 2.5, .018, 'Reconstructed cocoon and terminal shocks'),
  'l-v13-ngc247': define('ngc247-void', 3, .022, 'Illustrated stellar underdensity'),
  'l-v13-ngc4522': define('ngc4522-stripping', 2, .014, 'Reconstructed disc and stripped gas'),
  'l-v13-m49': define('m49-shells', 2, .014, 'Reconstructed tidal shells'),
  'l-v13-mrk71': define('mrk71-channel', 1.5, .011, 'Illustrated ionizing escape channel'),
});

export const M49_CAMERA_MOTION = CAMERA_OBSERVATIONS_04C6['l-v13-m49'].id;
const byId = new Map(Object.values(CAMERA_OBSERVATIONS_04C6).map(motion => [motion.id, motion]));
export const cameraObservation04C6 = (id: string | undefined): CameraObservation04C6 | undefined =>
  id === undefined ? undefined : byId.get(id);
