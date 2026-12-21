import type { ReachDeveloperEncounter } from '../ReachStage1';
import type { CameraObservation04C1 } from './CameraObservation04C1';

type Encounter = Extract<ReachDeveloperEncounter,
  'quipu-survey' | 'bullet-cluster' | 'ngc1052df2-clusters' | 'j0313-shell' | 'cloud9-hi'>;

export interface CameraObservation04C21 extends Omit<CameraObservation04C1, 'encounter'> {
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
  caption: string, settle?: CameraObservation04C21['overview']): CameraObservation04C21 {
  return Object.freeze({ id: 'camera-observation-04c21:' + encounter, encounter, historicalEndpoint: true, ...(settle ? { overview: settle } : {}),
    camera: Object.freeze({ axis: skyNorth, degreesPerSecond, rampSeconds: 18, maxDegrees }),
    card: Object.freeze(['View', caption] as const) });
}

export const CAMERA_OBSERVATIONS_04C21 = Object.freeze({
  'l-v14-quipu': define('quipu-survey', 1.8, .013, 'Schematic survey network',
    overview([-.12, -.10, -.78], [-.12, -.10, -.78])),
  'l-v14-bullet': define('bullet-cluster', 1.2, .009, 'Cyan inferred mass',
    overview([.04, -.12, -.65], [.04, -.12, -.65])),
  'l-v14-df2': define('ngc1052df2-clusters', 2.4, .018, 'Reconstructed globulars',
    overview([-.25, -.36, -1.66], [-.25, -.36, -1.66])),
  'l-v14-j0313': define('j0313-shell', 1.5, .011, 'Reconstructed H-beta shell',
    overview([-.08, -.45, -1.12], [-.08, -.45, -1.12])),
  'l-v15-cloud9': define('cloud9-hi', 2, .015, 'Reconstructed H I map',
    overview([.18, -.58, -1.32], [.18, -.58, -1.32])),
});

const byId = new Map(Object.values(CAMERA_OBSERVATIONS_04C21).map(motion => [motion.id, motion]));
export const cameraObservation04C21 = (id: string | undefined): CameraObservation04C21 | undefined =>
  id === undefined ? undefined : byId.get(id);
