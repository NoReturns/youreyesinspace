import { Vector3 } from 'three';
import { reachV17Stage2Axes } from '../ReachV17Stage2';
import { reachV17Stage3Axes } from '../ReachV17Stage3';

/**
 * Stage 04B-1 observation compositions for six V17 layer encounters, revision 2 candidates
 * (Remediation 04 Stage 04B-1).
 *
 * A frozen, versioned module of its own. Revision 1 of each encounter is untouched: its demonstration
 * runs the accepted shot table and layer timeline, which stop at progress 1, so its dwell is a still
 * frame. Each revision 2 keeps that demonstration exactly and lets the subject's own presentation clock
 * keep running through the observation and the departure that follows:
 *
 * - `subjectRate` is the clock rate in demonstration-progress units per second. It equals the
 *   demonstration's own rate (1 / demonstration seconds), so the motion continues across the
 *   demonstration-to-dwell join with no change of speed. It never depends on the observation budget.
 * - `restSeconds`, when set, brings the named component of the subject (`rest`) smoothly to rest over
 *   that many seconds of dwell while the rest of the clock keeps running. Used where continuing the
 *   demonstration's linear motion would carry the subject out of its reconstructed geometry.
 * - `camera`, when set, is a slow orbit of the camera about the scene centre around a scene-fixed axis,
 *   eased in from rest at the join and out to rest at the end of the dwell (so the departure inherits no
 *   camera motion). It is bounded by `maxDegrees`. Absent means the camera holds the demonstration's final
 *   pose: intentional stillness, with the subject's own motion as the content.
 * - `reframe`, when set, pans the view once at the start of the dwell, turning the camera in place by `degrees`
 *   about the scene's vertical axis (the orbit axis when there is one) over `seconds`, from rest to rest, so
 *   the subject moves clear of the information card, which stays visible through the observation. The final
 *   demonstration pose was authored for a card that had faded out; a sustained observation keeps it.
 * - `card` is the single motion entry that replaces the revision 1 "Time shown" row, which described a
 *   fixed-length visit. It states the represented rate, never a budget-dependent span.
 *
 * Everything is a function of the dwell clock (and, in departure, of the held dwell length plus the
 * departure clock), so every display and every restore agree. No navigation anchor, scene geometry or
 * scale is changed; the presentation clock is independent of the voyage's navigation.
 */
export type V17MotionEncounter = 'luhman16' | 'gworionis' | 'wasp121' | 'hh211' | 'epsaur' | 'ss433';
export interface V17SubjectMotion {
  readonly id: string;
  readonly encounter: V17MotionEncounter;
  readonly demonstrationSeconds: number;
  readonly subjectRate: number;
  readonly rest?: 'translation' | 'zonal-shear' | 'bow-shocks';
  readonly restSeconds?: number;
  readonly camera?: { readonly axis: readonly [number, number, number]; readonly degreesPerSecond: number;
    readonly rampSeconds: number; readonly maxDegrees: number };
  readonly reframe?: { readonly degrees: number; readonly seconds: number };
  readonly card: readonly [string, string];
  readonly motion: 'modeled' | 'illustrative';
}

const define = (m: V17SubjectMotion): V17SubjectMotion => Object.freeze({ ...m,
  ...(m.camera ? { camera: Object.freeze({ ...m.camera, axis: Object.freeze([...m.camera.axis]) as unknown as
    readonly [number, number, number] }) } : {}), ...(m.reframe ? { reframe: Object.freeze({ ...m.reframe }) } : {}), card: Object.freeze([...m.card]) as unknown as readonly [string, string] });

export const V17_SUBJECT_MOTION_R2: Readonly<Record<V17MotionEncounter, V17SubjectMotion>> = Object.freeze({
  // Two spinning brown dwarfs. Rotation periods 7.0 h (A) and 5.28 h (B) from photometric monitoring, shown
  // about 736 times faster (9 h in the 44 s demonstration). The globes keep turning; the camera holds the
  // final two-globe overview. The illustrative zonal drift between neighbouring cloud bands is eased to
  // rest over 40 s of dwell: extended linearly it winds the clouds into ever finer stripes over a long
  // observation, which no observation supports. Rotation is unaffected.
  luhman16: define({ id: 'v17-motion-r2:luhman16', encounter: 'luhman16', demonstrationSeconds: 44, subjectRate: 1 / 44,
    rest: 'zonal-shear', restSeconds: 40,
    card: ['Motion shown', 'Rotation sped up about 740 times'], motion: 'modeled' }),
  // Three stars on their fitted inner (241.6 d) and outer (4,217 d) orbits inside the observed rings, shown
  // about 2.5 million times faster (4 years in the 50 s demonstration). The orbital motion is tiny at the
  // ring scale, so the camera also turns slowly about the outer disc's pole to show the tilted inner ring
  // and its shadows from changing directions.
  gworionis: define({ id: 'v17-motion-r2:gworionis', encounter: 'gworionis', demonstrationSeconds: 50, subjectRate: 1 / 50,
    camera: { axis: [0, 1, 0], degreesPerSecond: 0.12, rampSeconds: 20, maxDegrees: 50 },
    reframe: { degrees: 4, seconds: 10 }, card: ['Motion shown', 'Star orbits sped up about 2.5 million times'], motion: 'modeled' }),
  // The planet keeps circling on its 30.6 h orbit, shown about 500 times faster (one orbit in 216 s), with
  // both helium streams carried with it. Transits recur at the orbital period. Camera holds.
  wasp121: define({ id: 'v17-motion-r2:wasp121', encounter: 'wasp121', demonstrationSeconds: 48, subjectRate: 1 / 48,
    reframe: { degrees: 5, seconds: 10 }, card: ['Motion shown', 'Orbit sped up about 500 times'], motion: 'modeled' }),
  // Knots keep moving out along both jets at the demonstration's rate (100 years in 52 s); the knot pattern is
  // illustrative. The large bow shocks advance during the demonstration and then ease to rest over 12 s:
  // extended linearly they would run off the ends of the jets within minutes, which is the jets' future
  // growth, not an observation. Jet geometry is unchanged. The reframe moves the outflow clear of the card.
  hh211: define({ id: 'v17-motion-r2:hh211', encounter: 'hh211', demonstrationSeconds: 52, subjectRate: 1 / 52,
    rest: 'bow-shocks', restSeconds: 12,
    reframe: { degrees: 10, seconds: 12 }, card: ['Motion shown', 'Illustrative jet flow, about two years each second'], motion: 'illustrative' }),
  // The 2009-2011 eclipse is the reconstructed event. Its straight-line approximation of the disc's orbit
  // holds only for a few years, so after the demonstration the disc comes to rest beside the star over
  // 16 s rather than drifting out of the reconstructed geometry, while its dust keeps turning. The camera
  // turns slowly about the disc's pole to show its thickness and edge.
  epsaur: define({ id: 'v17-motion-r2:epsaur', encounter: 'epsaur', demonstrationSeconds: 52, subjectRate: 1 / 52,
    rest: 'translation', restSeconds: 16,
    camera: { axis: [0, 1, 0], degreesPerSecond: 0.08, rampSeconds: 20, maxDegrees: 36 },
    reframe: { degrees: 6, seconds: 10 }, card: ['Motion shown', 'Eclipse of 2009-11 sped up about 2 million times'], motion: 'modeled' }),
  // The precessing jets keep turning at 162 d per turn shown about 750,000 times faster, but at the final
  // whole-remnant scale they are far below a pixel. The camera therefore turns slowly about the jet axis to
  // show the remnant's elongated shell and X-ray lances from changing sides.
  ss433: define({ id: 'v17-motion-r2:ss433', encounter: 'ss433', demonstrationSeconds: 56, subjectRate: 1 / 56,
    camera: { axis: [1, 0, 0], degreesPerSecond: 0.1, rampSeconds: 20, maxDegrees: 60 },
    card: ['Motion shown', 'Jet precession sped up about 750,000 times'], motion: 'modeled' }),
});

const byId = new Map(Object.values(V17_SUBJECT_MOTION_R2).map(m => [m.id, m]));
export const v17SubjectMotion = (id: string | undefined): V17SubjectMotion | undefined => id === undefined ? undefined : byId.get(id);
export const isV17MotionEncounter = (id: string | undefined): id is V17MotionEncounter =>
  id !== undefined && Object.hasOwn(V17_SUBJECT_MOTION_R2, id);

/** Demonstration-progress units the subject clock has advanced `seconds` after the demonstration ended. */
export function v17SubjectClock(motion: V17SubjectMotion, seconds: number): number {
  return 1 + motion.subjectRate * Math.max(0, seconds);
}
/** The progress of the component brought to rest (`rest`), `seconds` after the demonstration ended. */
export function v17SubjectRestClock(motion: V17SubjectMotion, seconds: number): number {
  const s = Math.max(0, seconds), r = motion.restSeconds ?? 0;
  if (!motion.rest || !(r > 0)) return v17SubjectClock(motion, s);
  return 1 + motion.subjectRate * (s < r ? s - s * s / (2 * r) : r / 2);
}

/** Camera orbit angle, degrees, at `elapsed` of a dwell lasting `duration`; eased from and to rest. */
export function v17CameraDegrees(motion: V17SubjectMotion, elapsed: number, duration: number): number {
  const c = motion.camera;
  if (!c || !(duration > 0)) return 0;
  const ramp = Math.min(c.rampSeconds, duration / 2), travel = duration - ramp;
  if (travel <= 0) return 0;
  const t = Math.min(duration, Math.max(0, elapsed));
  const covered = t < ramp ? t * t / (2 * ramp) : t > duration - ramp ? travel - (duration - t) ** 2 / (2 * ramp) : t - ramp / 2;
  const total = Math.sign(c.degreesPerSecond) * Math.min(Math.abs(c.degreesPerSecond) * travel, c.maxDegrees);
  return total * covered / travel;
}

/** Reframing pan, degrees, at `elapsed` seconds of a dwell lasting `duration`: rest to rest, then held. */
export function v17ReframeDegrees(motion: V17SubjectMotion, elapsed: number, duration: number): number {
  const r = motion.reframe;
  if (!r || !(duration > 0)) return 0;
  // A dwell shorter than the pan completes it proportionally faster, still from rest to rest.
  const seconds = Math.min(r.seconds, duration);
  const u = Math.min(1, Math.max(0, elapsed / seconds));
  return r.degrees * u * u * (3 - 2 * u);
}

/** The camera orbit axis in scene coordinates for a scene centred at `centerPc` (parsecs, absolute). */
export function v17CameraAxis(motion: V17SubjectMotion, centerPc: Vector3): Vector3 {
  const id = motion.encounter;
  const axes = id === 'hh211' || id === 'epsaur' || id === 'ss433' ? reachV17Stage3Axes(id, centerPc) : reachV17Stage2Axes(id, centerPc);
  const [x, y, z] = motion.camera?.axis ?? [0, 1, 0];
  return new Vector3().addScaledVector(axes.right, x).addScaledVector(axes.up, y).addScaledVector(axes.direction, z).normalize();
}
