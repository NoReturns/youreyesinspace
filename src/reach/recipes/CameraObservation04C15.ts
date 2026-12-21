import type { ReachStage3Encounter } from '../ReachStage3';
import type { CameraObservation04C1 } from './CameraObservation04C1';

type Encounter = Extract<ReachStage3Encounter,
  'centaurus-outflow' | 'virgo-jet' | 'fornax-lobes' | 'antennae-tails' | 'tadpole-tail' | 'hoag-ring'>;

export interface CameraObservation04C15 extends Omit<CameraObservation04C1, 'encounter'> {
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
  caption: string, settle?: CameraObservation04C15['overview']): CameraObservation04C15 {
  return Object.freeze({ id: 'camera-observation-04c15:' + encounter, encounter, historicalEndpoint: true, ...(settle ? { overview: settle } : {}),
    camera: Object.freeze({ axis: skyNorth, degreesPerSecond, rampSeconds: 18, maxDegrees }),
    card: Object.freeze(['View', caption] as const) });
}

export const CAMERA_OBSERVATIONS_04C15 = Object.freeze({
  'galaxy:g17': define('centaurus-outflow', 0.7, 0.005, 'Illustrative outflows and dust lane'),
  'galaxy:g25': define('virgo-jet', 0.5, 0.004, 'Illustrative jet and knots'),
  'galaxy:g51': define('fornax-lobes', 0.8, 0.006, 'Illustrative radio lobes, false colour'),
  'galaxy:g54': define('antennae-tails', 0.6, 0.004, 'Illustrative tidal streams',
    overview([0, -.18, .29], [-.1, -.5, .29])),
  'l-tadpole': define('tadpole-tail', 0.45, 0.003, 'Illustrative tidal tail',
    overview([.57, 0, 0], [.72, 0, 2.4])),
  'l-hoag': define('hoag-ring', 1, 0.007, 'Illustrative ring and nucleus'),
});

const byId = new Map(Object.values(CAMERA_OBSERVATIONS_04C15).map(motion => [motion.id, motion]));
export const cameraObservation04C15 = (id: string | undefined): CameraObservation04C15 | undefined =>
  id === undefined ? undefined : byId.get(id);
