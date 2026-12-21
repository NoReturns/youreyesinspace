import type { CameraObservation04C1 } from './CameraObservation04C1';

type Encounter = 'llpegasi' | 'pa30';
export interface CameraObservation04C18 extends Omit<CameraObservation04C1, 'encounter'> {
  readonly encounter: Encounter;
}

function define(encounter: Encounter, maxDegrees: number, degreesPerSecond: number,
  caption: string): CameraObservation04C18 {
  return Object.freeze({ id: 'camera-observation-04c18:' + encounter, encounter, historicalEndpoint: true,
    camera: Object.freeze({ axis: Object.freeze([0, 1, 0] as const), degreesPerSecond, rampSeconds: 18, maxDegrees }),
    card: Object.freeze(['View', caption] as const) });
}

// Keep the Earth-facing spiral slice near its terminal gain on both approaches.
// The fixed filament reconstruction admits a wider depth comparison.
export const CAMERA_OBSERVATIONS_04C18 = Object.freeze({
  'l-v17-llpegasi': define('llpegasi', .8, .006, 'Reconstructed spiral shell'),
  'l-v17-pa30': define('pa30', 2.4, .018, 'Reconstructed filament depth'),
});

const byId = new Map(Object.values(CAMERA_OBSERVATIONS_04C18).map(motion => [motion.id, motion]));
export const cameraObservation04C18 = (id: string | undefined): CameraObservation04C18 | undefined =>
  id === undefined ? undefined : byId.get(id);
