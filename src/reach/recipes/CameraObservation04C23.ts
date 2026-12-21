import type { ReachDeveloperEncounter } from '../ReachStage1';
import type { CameraObservation04C1 } from './CameraObservation04C1';

type Encounter = Extract<ReachDeveloperEncounter,
  'm31-recurrent-nova' | 'sn1885-absorption' | 'mirach-depth' | 'milky-way-exterior'>;

export interface CameraObservation04C23 extends Omit<CameraObservation04C1, 'encounter'> {
  readonly encounter: Encounter;
  readonly overview?: ReturnType<typeof overview>;
}

// Camera-local displacement in presentation radii, starting at the historical
// endpoint. Settle once with zero endpoint velocity on the existing dwell clock.
type Shift = readonly [number, number, number];
function overview(shift: Shift) {
  return (_returning: boolean, elapsed: number, duration: number) => {
    const t = duration > 0 ? Math.min(1, elapsed / Math.min(24, duration)) : 0;
    return shift.map(x => x * t * t * (3 - 2 * t));
  };
}

const skyNorth = Object.freeze([0, 1, 0] as const);
function define(encounter: Encounter, maxDegrees: number, degreesPerSecond: number,
  caption: string, settle?: CameraObservation04C23['overview']): CameraObservation04C23 {
  return Object.freeze({ id: 'camera-observation-04c23:' + encounter, encounter, historicalEndpoint: true, ...(settle ? { overview: settle } : {}),
    camera: Object.freeze({ axis: skyNorth, degreesPerSecond, rampSeconds: 18, maxDegrees }),
    card: Object.freeze(['View', caption] as const) });
}

export const CAMERA_OBSERVATIONS_04C23 = Object.freeze({
  // Leave the eruption and absorption switch on the historical timeline.
  'l-v12-m31nova': define('m31-recurrent-nova', 1.8, .013, 'Illustrative flash, fixed shell',
    overview([-.04, -.28, -.98])),
  'l-v13-sn1885a': define('sn1885-absorption', 1.2, .009, 'Schematic calcium to iron',
    overview([-.28, -.20, -1.60])),
  'l-v12-ngc404': define('mirach-depth', 1.8, .013, 'Foreground star, distant galaxy',
    overview([0, -.37, -1.42])),
  // Retain exterior range and Solar locator registration after the rise.
  'galaxy:g0': define('milky-way-exterior', 1.2, .009, 'Reconstructed exterior',
    overview([0, -.52, 0])),
});

const byId = new Map(Object.values(CAMERA_OBSERVATIONS_04C23).map(motion => [motion.id, motion]));
export const cameraObservation04C23 = (id: string | undefined): CameraObservation04C23 | undefined =>
  id === undefined ? undefined : byId.get(id);
