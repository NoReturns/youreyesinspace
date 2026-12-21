import type { ReachDeveloperEncounter } from '../ReachStage1';
import type { CameraObservation04C1 } from './CameraObservation04C1';

type Encounter = Extract<ReachDeveloperEncounter,
  'holmberg2x1-knots' | 'at2022cmc-beamed' | 'at2018cow-decay'>;

export interface CameraObservation04C19 extends Omit<CameraObservation04C1, 'encounter'> {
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
  caption: string, settle?: CameraObservation04C19['overview']): CameraObservation04C19 {
  return Object.freeze({ id: 'camera-observation-04c19:' + encounter, encounter, historicalEndpoint: true, ...(settle ? { overview: settle } : {}),
    camera: Object.freeze({ axis: skyNorth, degreesPerSecond, rampSeconds: 18, maxDegrees }),
    card: Object.freeze(['View', caption] as const) });
}

export const CAMERA_OBSERVATIONS_04C19 = Object.freeze({
  'l-v15-holmberg2x1': define('holmberg2x1-knots', 2.4, .018, 'Illustrative radio spacing',
    overview([-.22, -.64, -1.75], [-.22, -.64, -1.75])),
  'l-v15-at2022cmc': define('at2022cmc-beamed', 1.2, .009, 'Schematic beamed jet',
    overview([-.07, -.60, -2.05], [-.07, -.60, -2.05])),
  'l-v15-at2018cow': define('at2018cow-decay', 2, .015, 'Reconstructed decline ends',
    overview([-.78, -.55, -2.05], [-.78, -.55, -2.05])),
});

const byId = new Map(Object.values(CAMERA_OBSERVATIONS_04C19).map(motion => [motion.id, motion]));
export const cameraObservation04C19 = (id: string | undefined): CameraObservation04C19 | undefined =>
  id === undefined ? undefined : byId.get(id);
