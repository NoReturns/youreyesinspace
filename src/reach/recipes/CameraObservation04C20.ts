import type { ReachDeveloperEncounter } from '../ReachStage1';
import type { CameraObservation04C1 } from './CameraObservation04C1';

type Encounter = Extract<ReachDeveloperEncounter,
  'boomerang-outflow' | 'circinus-masers' | 'frb-cluster'>;

export interface CameraObservation04C20 extends Omit<CameraObservation04C1, 'encounter'> {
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
  caption: string, settle?: CameraObservation04C20['overview']): CameraObservation04C20 {
  return Object.freeze({ id: 'camera-observation-04c20:' + encounter, encounter, historicalEndpoint: true, ...(settle ? { overview: settle } : {}),
    camera: Object.freeze({ axis: skyNorth, degreesPerSecond, rampSeconds: 18, maxDegrees }),
    card: Object.freeze(['View', caption] as const) });
}

export const CAMERA_OBSERVATIONS_04C20 = Object.freeze({
  'l-v13-boomerang': define('boomerang-outflow', 2.4, .018, 'False-colour CO envelope',
    overview([-.05, -.25, -.62], [-.05, -.25, -.62])),
  'l-v13-circinusmasers': define('circinus-masers', 1.4, .010, 'Schematic Doppler spots',
    overview([-.04, -.15, -.66], [-.04, -.15, -.66])),
  'l-v13-frb20200120e': define('frb-cluster', 1.6, .012, 'Finite radio cue replay',
    overview([.11, -.18, -1.12], [.11, -.18, -1.12])),
});

const byId = new Map(Object.values(CAMERA_OBSERVATIONS_04C20).map(motion => [motion.id, motion]));
export const cameraObservation04C20 = (id: string | undefined): CameraObservation04C20 | undefined =>
  id === undefined ? undefined : byId.get(id);
