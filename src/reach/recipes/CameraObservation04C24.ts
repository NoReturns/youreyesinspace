import type { ReachDeveloperEncounter } from '../ReachStage1';
import type { CameraObservation04C1 } from './CameraObservation04C1';

type Encounter = Extract<ReachDeveloperEncounter,
  'dragon-arc' | 'zigzag' | '3c236' | '3c279'>;

export interface CameraObservation04C24 extends Omit<CameraObservation04C1, 'encounter'> {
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
  caption: string, settle?: CameraObservation04C24['overview']): CameraObservation04C24 {
  return Object.freeze({ id: 'camera-observation-04c24:' + encounter, encounter, historicalEndpoint: true, ...(settle ? { overview: settle } : {}),
    camera: Object.freeze({ axis: skyNorth, degreesPerSecond, rampSeconds: 18, maxDegrees }),
    card: Object.freeze(['View', caption] as const) });
}

export const CAMERA_OBSERVATIONS_04C24 = Object.freeze({
  // Retain the second epoch and the common apparent lens plane.
  'l-v16-dragon-arc': define('dragon-arc', 1.2, .009, 'Near-IR, two epochs reconstructed',
    overview([-.48, -.08, -1.25])),
  'l-v16-zigzag': define('zigzag', .6, .005, 'Six views of one quasar',
    overview([0, -.25, -1.55])),
  // Both historical dollies return to the large-scale context.
  'l-v16-3c236': define('3c236', 1.8, .013, 'Giant lobes, radio reconstruction',
    overview([0, -.14, -1.75])),
  'l-v16-3c279': define('3c279', 1.2, .009, '43 GHz context after 230 GHz',
    overview([.22, -.56, -1.85])),
});

const byId = new Map(Object.values(CAMERA_OBSERVATIONS_04C24).map(motion => [motion.id, motion]));
export const cameraObservation04C24 = (id: string | undefined): CameraObservation04C24 | undefined =>
  id === undefined ? undefined : byId.get(id);
