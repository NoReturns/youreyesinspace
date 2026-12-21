import type { ReachDeveloperEncounter } from '../ReachStage1';
import type { CameraObservation04C1 } from './CameraObservation04C1';

type Encounter = Extract<ReachDeveloperEncounter,
  'sagittarius-stream' | 'markarian-chain' | 'm82-wind' | 'ngc4650a-polar-ring'>;

export interface CameraObservation04C17 extends Omit<CameraObservation04C1, 'encounter'> {
  readonly encounter: Encounter;
  readonly overview?: ReturnType<typeof overview>;
}

// Camera-local displacement in presentation radii, starting at the historical
// endpoint. Settle once with zero endpoint velocity on the existing dwell clock.
type Shift = readonly [number, number, number];
function overview(outbound: Shift, inbound: Shift) {
  return (returning: boolean, elapsed: number, duration: number) => {
    const t = duration > 0 ? Math.min(1, elapsed / Math.min(24, duration)) : 0;
    return (returning ? inbound : outbound).map(x => x * t * t * (3 - 2 * t));
  };
}

const skyNorth = Object.freeze([0, 1, 0] as const);
function define(encounter: Encounter, maxDegrees: number, degreesPerSecond: number,
  caption: string, settle?: CameraObservation04C17['overview']): CameraObservation04C17 {
  return Object.freeze({ id: 'camera-observation-04c17:' + encounter, encounter, historicalEndpoint: true, ...(settle ? { overview: settle } : {}),
    camera: Object.freeze({ axis: skyNorth, degreesPerSecond, rampSeconds: 18, maxDegrees }),
    card: Object.freeze(['View', caption] as const) });
}

export const CAMERA_OBSERVATIONS_04C17 = Object.freeze({
  'l-sgr-stream': define('sagittarius-stream', 0.65, 0.0045, 'Illustrative tidal debris'),
  'l-markarian-chain': define('markarian-chain', 0.55, 0.004, 'Compressed galaxy field',
    overview([-.28, -.08, 0], [-.38, -.12, 0])),
  'galaxy:g20': define('m82-wind', 0.8, 0.006, 'Reconstructed bipolar wind',
    overview([0, -.32, 0], [0, -.32, 0])),
  'l-ngc4650a': define('ngc4650a-polar-ring', 1.1, 0.008, 'Reconstructed inclined ring'),
});

const byId = new Map(Object.values(CAMERA_OBSERVATIONS_04C17).map(motion => [motion.id, motion]));
export const cameraObservation04C17 = (id: string | undefined): CameraObservation04C17 | undefined =>
  id === undefined ? undefined : byId.get(id);
