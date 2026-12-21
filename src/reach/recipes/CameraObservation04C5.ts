import type { ReachV12Encounter } from '../ReachV12Stage1';
import type { ReachV12Stage2Encounter } from '../ReachV12Stage2';
import type { ReachV12Stage3Encounter } from '../ReachV12Stage3';
import type { ReachV12Stage4Encounter } from '../ReachV12Stage4';
import type { CameraObservation04C1 } from './CameraObservation04C1';

type Encounter = Extract<ReachV12Encounter, 'n44-superbubble' | 'm77-cone'>
  | Extract<ReachV12Stage2Encounter, 'wlm-sparse' | 'm60-ucd1'>
  | Extract<ReachV12Stage3Encounter, 'n49-shock' | 'barnard-dust' | 'ngc5474-offset'>
  | Extract<ReachV12Stage4Encounter, 'ngc4449-starburst'>;

export interface CameraObservation04C5 extends Omit<CameraObservation04C1, 'encounter'> {
  readonly encounter: Encounter;
}

const skyNorth = Object.freeze([0, 1, 0] as const);
function define(encounter: Encounter, maxDegrees: number, degreesPerSecond: number,
  caption: string): CameraObservation04C5 {
  return Object.freeze({ id: 'camera-observation-04c5:' + encounter, encounter, historicalEndpoint: true,
    camera: Object.freeze({ axis: skyNorth, degreesPerSecond, rampSeconds: 18, maxDegrees }),
    card: Object.freeze(['View', caption] as const) });
}

export const CAMERA_OBSERVATIONS_04C5 = Object.freeze({
  'l-v12-n44': define('n44-superbubble', 3, .022, 'Reconstructed cavity and shell rims'),
  'l-v12-m77': define('m77-cone', 2, .014, 'Illustrated ionization cone'),
  'l-v12-wlm': define('wlm-sparse', 3, .022, 'Reconstructed tilted stellar field'),
  'l-v12-m60ucd1': define('m60-ucd1', 1.25, .009, 'Illustrated host and compact companion'),
  'l-v12-n49': define('n49-shock', 2.5, .018, 'Reconstructed broken shock front'),
  'l-v12-ngc6822': define('barnard-dust', 2.5, .018, 'Illustrated gas, dust and stellar field'),
  'l-v12-ngc5474': define('ngc5474-offset', 1.5, .011, 'Reconstructed offset disc and M101 context'),
  'l-v12-ngc4449': define('ngc4449-starburst', 3, .022, 'Reconstructed star-forming network'),
});

export const M60_UCD1_CAMERA_MOTION = CAMERA_OBSERVATIONS_04C5['l-v12-m60ucd1'].id;
const byId = new Map(Object.values(CAMERA_OBSERVATIONS_04C5).map(motion => [motion.id, motion]));
export const cameraObservation04C5 = (id: string | undefined): CameraObservation04C5 | undefined =>
  id === undefined ? undefined : byId.get(id);
