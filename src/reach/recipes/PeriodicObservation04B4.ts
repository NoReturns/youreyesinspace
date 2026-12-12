import type { ReachDeveloperEncounter } from '../ReachStage1';
import type { V17SubjectMotion } from './V17SubjectMotionR2';

export interface PeriodicObservation extends Pick<V17SubjectMotion, 'camera' | 'reframe'> {
  readonly id: string;
  readonly encounter: ReachDeveloperEncounter;
  readonly demonstrationSeconds: number;
  /** Radians covered in the historical demonstration. A differentially rotating field has no common period. */
  readonly radiansPerDemo: number | undefined;
  readonly card: readonly [string, string];
}

function define(encounter: ReachDeveloperEncounter, demonstrationSeconds: number, card: string,
  radiansPerDemo?: number, camera?: PeriodicObservation['camera']): PeriodicObservation {
  return Object.freeze({ id: 'periodic-observation-04b4:' + encounter, encounter, demonstrationSeconds,
    radiansPerDemo, card: Object.freeze(['Motion', card] as const), camera });
}

export const PERIODIC_OBSERVATIONS = Object.freeze({
  'l-v16-double-pulsar': define('double-pulsar', 36, 'Modeled 2.45 h orbit (36 s playback)', 2 * Math.PI),
  'l-v14-vfts352': define('vfts352-contact', 42, 'Modeled synchronized 1.12 d orbit', 2.63),
  'l-v13-smcx1': define('smcx1-warp', 38, 'Modeled 3.89 d orbit and donor eclipse', 4.3),
  'm33x7': define('m33-eclipse', 24, 'Modeled 3.45 d orbit and donor eclipse', 4),
  'l-v13-ngc4550': define('ngc4550-counterrotation', 40, 'Illustrative accelerated counter-rotation', undefined,
    Object.freeze({ axis: Object.freeze([1, 0, 0] as const), degreesPerSecond: -0.95, rampSeconds: 7, maxDegrees: 18 })),
});

// Separate inventory so the historical 04B-4 channel never selects these visits.
export const PERIODIC_04C25 = Object.freeze({
  'l-v16-ar-scorpii': define('ar-scorpii', 44, 'Illustrative 118 s beat in 8.8 s', 10 * Math.PI),
  'l-v13-ngc300ulx1': define('ngc300-ulx-funnel', 36, 'Illustrative spin-up, then steady pulses', 62),
});

const byId = new Map(Object.values({ ...PERIODIC_OBSERVATIONS, ...PERIODIC_04C25 }).map(motion => [motion.id, motion]));
export const periodicObservation = (id: string | undefined): PeriodicObservation | undefined =>
  id === undefined ? undefined : byId.get(id);

/** Extend the original phase law in demonstration-length units from authoritative elapsed dwell. */
export function periodicProgress(motion: PeriodicObservation, seconds: number): number {
  // Effect 23 reaches 50 radians at p=1 with slope 62. Keep only the terminal rate.
  if (motion.encounter === 'ngc300-ulx-funnel') return 1 + (seconds / motion.demonstrationSeconds) % (2 * Math.PI / 62);
  const progress = 1 + seconds / motion.demonstrationSeconds;
  // Reduce periodic arguments before uploading them. Differential rotation is reduced per
  // particle in the shader, since each radius has its own rate.
  return motion.radiansPerDemo === undefined ? progress : progress % (2 * Math.PI / motion.radiansPerDemo);
}
