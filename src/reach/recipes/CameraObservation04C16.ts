import type { ReachStage3Encounter } from '../ReachStage3';
import type { CameraObservation04C1 } from './CameraObservation04C1';

type Encounter = Extract<ReachStage3Encounter,
  'halley-coma' | 'eta-homunculus' | 'ngc602-nursery'>;

export interface CameraObservation04C16 extends Omit<CameraObservation04C1, 'encounter'> {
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
  caption: string, settle?: CameraObservation04C16['overview']): CameraObservation04C16 {
  return Object.freeze({ id: 'camera-observation-04c16:' + encounter, encounter, historicalEndpoint: true, ...(settle ? { overview: settle } : {}),
    camera: Object.freeze({ axis: skyNorth, degreesPerSecond, rampSeconds: 18, maxDegrees }),
    card: Object.freeze(['View', caption] as const) });
}

export const CAMERA_OBSERVATIONS_04C16 = Object.freeze({
  'halley': define('halley-coma', 0.7, 0.005, 'Illustrative active apparition',
    overview([.99, .1, .84], [.6, .12, 1.15])),
  'star:l3': define('eta-homunculus', 1, 0.007, 'Reconstructed bipolar shells'),
  'l-ngc602': define('ngc602-nursery', 0.8, 0.006, 'Illustrative young stars and gas',
    overview([-.43, -.21, 1.04], [-.52, -.29, 1.06])),
});

const byId = new Map(Object.values(CAMERA_OBSERVATIONS_04C16).map(motion => [motion.id, motion]));
export const cameraObservation04C16 = (id: string | undefined): CameraObservation04C16 | undefined =>
  id === undefined ? undefined : byId.get(id);
