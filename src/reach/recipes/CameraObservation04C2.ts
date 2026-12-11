import type { ReachV16Stage2Encounter } from '../ReachV16Stage2';
import type { ReachV16Stage3Encounter } from '../ReachV16Stage3';
import type { ReachV16Stage4Encounter } from '../ReachV16Stage4';
import type { CameraObservation04C1 } from './CameraObservation04C1';

type Encounter = Extract<ReachV16Stage2Encounter, 'penguin-egg' | 'snr0509' | 'r-aquarii' | 'magellanic-stream'>
  | Extract<ReachV16Stage3Encounter, 'spaghetti' | 'fleming1' | 'sn1006' | 'ngc4622'>
  | Extract<ReachV16Stage4Encounter, 'virgo-bridge' | 'ck-vul'>;

export interface CameraObservation04C2 extends Omit<CameraObservation04C1, 'encounter'> {
  readonly encounter: Encounter;
}

const skyNorth = Object.freeze([0, 1, 0] as const);
function define(encounter: Encounter, maxDegrees: number, degreesPerSecond: number,
  caption: string): CameraObservation04C2 {
  return Object.freeze({ id: 'camera-observation-04c2:' + encounter, encounter, historicalEndpoint: true,
    camera: Object.freeze({ axis: skyNorth, degreesPerSecond, rampSeconds: 18, maxDegrees }),
    card: Object.freeze(['View', caption] as const) });
}

export const CAMERA_OBSERVATIONS_04C2 = Object.freeze({
  'l-v16-penguin-egg': define('penguin-egg', 6, .04, 'Reconstructed spiral and elliptical across the gap'),
  'l-v16-snr0509': define('snr0509', 4, .03, 'Reconstructed shock rim and inner calcium layers'),
  'l-v16-r-aquarii': define('r-aquarii', 4, .03, 'Reconstructed outflows and unresolved central light'),
  'l-v16-magellanic-stream': define('magellanic-stream', 4, .028, 'Reconstructed neutral-hydrogen filaments'),
  'l-v16-spaghetti': define('spaghetti', 5, .035, 'Reconstructed optical shock filaments'),
  'l-v16-fleming1': define('fleming1', 5, .035, 'Reconstructed knot chains and unresolved centre'),
  'l-v16-sn1006': define('sn1006', 4, .03, 'Reconstructed shock rim and opposing X-ray limbs'),
  'l-v16-ngc4622': define('ngc4622', 4, .028, 'Reconstructed oppositely winding spiral arms'),
  'l-v16-virgo-bridge': define('virgo-bridge', 4, .028, 'Reconstructed projected line-emission bridge'),
  'l-v16-ck-vul': define('ck-vul', 5, .035, 'Reconstructed optical and molecular outflows'),
});

const byId = new Map(Object.values(CAMERA_OBSERVATIONS_04C2).map(motion => [motion.id, motion]));
export const cameraObservation04C2 = (id: string | undefined): CameraObservation04C2 | undefined =>
  id === undefined ? undefined : byId.get(id);
