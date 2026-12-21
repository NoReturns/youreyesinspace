import type { ReachDeveloperEncounter } from '../ReachStage1';
import type { CameraObservation04C1 } from './CameraObservation04C1';

type Encounter = Extract<ReachDeveloperEncounter,
  'pds70' | 'slug' | 'j1531'>;

export interface CameraObservation04C22 extends Omit<CameraObservation04C1, 'encounter'> {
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
  caption: string, settle?: CameraObservation04C22['overview']): CameraObservation04C22 {
  return Object.freeze({ id: 'camera-observation-04c22:' + encounter, encounter, historicalEndpoint: true, ...(settle ? { overview: settle } : {}),
    camera: Object.freeze({ axis: skyNorth, degreesPerSecond, rampSeconds: 18, maxDegrees }),
    card: Object.freeze(['View', caption] as const) });
}

export const CAMERA_OBSERVATIONS_04C22 = Object.freeze({
  // Both directions use the same authored side. Keep the original approach and close passes.
  'l-v17-pds70': define('pds70', 2.4, .018, 'Fixed July 2019 planet offsets',
    overview([-.46, -.62, -1.88])),
  'l-v17-slug': define('slug', 1.5, .011, 'Hydrogen, assumed depth',
    overview([-1.22, -.46, -1.10])),
  'l-v17-j1531': define('j1531', 1.6, .012, '19 clusters, assumed depth',
    overview([-.26, -.53, -1.69])),
});

const byId = new Map(Object.values(CAMERA_OBSERVATIONS_04C22).map(motion => [motion.id, motion]));
export const cameraObservation04C22 = (id: string | undefined): CameraObservation04C22 | undefined =>
  id === undefined ? undefined : byId.get(id);
