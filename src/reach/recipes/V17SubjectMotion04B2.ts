import { Vector3 } from 'three';
import { reachV12Axes } from '../ReachV12Stage1';
import { reachV17Stage2Axes } from '../ReachV17Stage2';
import { reachV17Stage4Axes } from '../ReachV17Stage4';

/**
 * Stage 04B-2 observation compositions for five V17 layer encounters, revision 2 candidates
 * (Remediation 04 Stage 04B-2).
 *
 * A frozen, versioned module of its own, beside the Stage 04B-1 module (`V17SubjectMotionR2.ts`), which is
 * unchanged. It uses the same `encounter-motion` composition: revision 1's demonstration is kept exactly and
 * the subject's presentation clock continues at the demonstration's own rate (`subjectRate`, 1 / demonstration
 * seconds, never budget-dependent) through the dwell and the departure. What that clock drives differs per
 * encounter, because each finite scientific sequence ends differently (`subject`):
 *
 * - `continue`: the accepted timeline extended. Used only where the accepted model is already a repeating
 *   cycle in a fixed geometry (HR 8799's resonant orbits in a uniformly turning frame).
 * - `cycle`: the accepted timeline is exactly periodic in its clock with period `period` (WR 140: one dust
 *   shell per 7.9-year orbit). The clock is wrapped so the scene repeats seamlessly instead of drifting out
 *   of the instanced shell set.
 * - `flow`: an illustrative flow along fixed geometry (3C 75's jets). Two copies of the accepted flow, each kept
 *   inside the accepted clock range [0, 2], are cross-blended with complementary weights over `period`, so
 *   the texture keeps streaming outward forever without leaving the range where it was authored.
 * - `hold`: the accepted timeline ends at a finite horizon (the Radcliffe Wave's 40-million-year model limit,
 *   the Africa Nebula's 2025 observation). The subject holds that endpoint; the observation is carried by
 *   the camera.
 *
 * `camera` and `reframe` have exactly the Stage 04B-1 meaning (`V17SubjectMotionR2.ts`), and the same
 * functions evaluate them. `card` is the single motion entry replacing the accepted "Time shown" row; null
 * keeps the accepted row, which for a `hold` subject already states the endpoint shown (and its dated or
 * model status) correctly at every moment of the visit.
 *
 * Everything is a function of the dwell clock (and, in departure, of the held dwell length plus the departure
 * clock), so every display and every restore agree. No navigation anchor, scene geometry or scale changes.
 */
export type V17MotionEncounter04B2 = 'hr8799' | 'wr140' | 'radcliffe' | 'threec75' | 'africa';
export interface V17SubjectMotion04B2 {
  readonly id: string;
  readonly encounter: V17MotionEncounter04B2;
  readonly demonstrationSeconds: number;
  readonly subjectRate: number;
  readonly subject: 'continue' | 'cycle' | 'flow' | 'hold';
  /** For `cycle` and `flow`: the period in demonstration-progress units. */
  readonly period?: number;
  readonly camera?: { readonly axis: readonly [number, number, number]; readonly degreesPerSecond: number;
    readonly rampSeconds: number; readonly maxDegrees: number };
  readonly reframe?: { readonly degrees: number; readonly seconds: number };
  readonly card: readonly [string, string] | null;
  readonly artistic?: string;
  readonly motion: 'modeled' | 'illustrative' | 'observed';
}

const define = (m: V17SubjectMotion04B2): V17SubjectMotion04B2 => Object.freeze({ ...m,
  ...(m.camera ? { camera: Object.freeze({ ...m.camera, axis: Object.freeze([...m.camera.axis]) as unknown as
    readonly [number, number, number] }) } : {}), ...(m.reframe ? { reframe: Object.freeze({ ...m.reframe }) } : {}),
  card: m.card ? Object.freeze([...m.card]) as unknown as readonly [string, string] : null });

export const V17_SUBJECT_MOTION_04B2: Readonly<Record<V17MotionEncounter04B2, V17SubjectMotion04B2>> = Object.freeze({
  // Four planets on the fitted 1:2:4:8 resonant orbits (Gozdziewski and Migaszewski 2020), which also turn
  // slowly backward together (-0.125 deg a year, from the fitted mean period ratios on the sky). That model is
  // a periodic configuration in a uniformly turning frame: extending it repeats the same resonant cycle in the
  // same plane, with the same orbit sizes and shapes; nothing grows or drifts out of the scene. Shown at the
  // demonstration's 230 years per 48 s, about 150 million times faster. No date is shown: continued positions
  // illustrate the model's cycle, not a forecast of where the planets will be.
  hr8799: define({ id: 'v17-motion-04b2:hr8799', encounter: 'hr8799', demonstrationSeconds: 48, subjectRate: 1 / 48,
    subject: 'continue', card: ['Motion shown', 'Modeled orbits sped up about 150 million times'], motion: 'modeled' }),
  // One 7.9-year orbit makes one dust shell. The accepted scene is exactly periodic in its clock: after one
  // orbit every shell has moved out to where the next one was, the newest has formed at the centre and the
  // oldest has faded past the observed edge. Wrapping the clock repeats that cycle with no visible reset,
  // instead of emptying the centre as the instanced shells run out. About 5.2 million times faster. The camera
  // holds the final overview; a 12-degree reframe moves the shells clear of the card, which stays up.
  wr140: define({ id: 'v17-motion-04b2:wr140', encounter: 'wr140', demonstrationSeconds: 48, subjectRate: 1 / 48,
    subject: 'cycle', period: 1, reframe: { degrees: 12, seconds: 14 },
    card: ['Motion shown', 'Orbit and dust cycle sped up about 5 million times'],
    artistic: 'Repeating orbital and dust-shell cycle', motion: 'modeled' }),
  // The demonstration caps the oscillation inspired by Konietzka et al. 2024 at 40 million years.
  // The clouds hold that modeled state, which the
  // accepted card row keeps labelling as a model, and a slow turn about Galactic north shows the wave's depth.
  // A 6-degree reframe moves the wave's western end clear of the card.
  radcliffe: define({ id: 'v17-motion-04b2:radcliffe', encounter: 'radcliffe', demonstrationSeconds: 56, subjectRate: 1 / 56,
    subject: 'hold', camera: { axis: [0, 1, 0], degreesPerSecond: 0.06, rampSeconds: 20, maxDegrees: 36 },
    reframe: { degrees: 6, seconds: 12 },
    card: null, motion: 'modeled' }),
  // Gas keeps streaming out along both fixed jet paths at the assumed 0.1 c (100,000 years in 54 s, about
  // 1,900 years each second). The flow is illustrative; jet lengths, bends and the meeting point do not change.
  // A slow turn about the sky's north gives the two jet systems some parallax.
  threec75: define({ id: 'v17-motion-04b2:threec75', encounter: 'threec75', demonstrationSeconds: 54, subjectRate: 1 / 54,
    subject: 'flow', period: 2, camera: { axis: [0, 1, 0], degreesPerSecond: 0.05, rampSeconds: 20, maxDegrees: 24 },
    card: ['Motion shown', 'Illustrative jet flow, about 1,900 years each second'], motion: 'illustrative' }),
  // The radio images run from 2001 to 2025 and nothing is shown beyond them. The remnant holds its 2025
  // state, which the accepted card row labels as observed, and a slow turn shows the shell and fronts. A 6-degree
  // reframe keeps the south-eastern bubble clear of the card.
  africa: define({ id: 'v17-motion-04b2:africa', encounter: 'africa', demonstrationSeconds: 58, subjectRate: 1 / 58,
    subject: 'hold', camera: { axis: [0, 1, 0], degreesPerSecond: 0.06, rampSeconds: 20, maxDegrees: 30 },
    reframe: { degrees: 6, seconds: 12 },
    card: null, motion: 'observed' }),
});

const byId = new Map(Object.values(V17_SUBJECT_MOTION_04B2).map(m => [m.id, m]));
export const v17SubjectMotion04B2 = (id: string | undefined): V17SubjectMotion04B2 | undefined =>
  id === undefined ? undefined : byId.get(id);

/** Demonstration-progress units the subject clock has advanced `seconds` after the demonstration ended. */
export const v17Clock04B2 = (motion: V17SubjectMotion04B2, seconds: number): number => 1 + motion.subjectRate * Math.max(0, seconds);

/**
 * WR 140's wrapped shell clock in (0, 1]. Equal to the continued clock at the join (1); one period later it is
 * 1 again. The accepted scene at clock u + 1 equals the scene at u (every shell one spacing further out), so
 * the wrap from just above 1 back to just above 0 is invisible.
 */
export function v17CycleClock(clock: number, period = 1): number {
  const k = Math.ceil((clock - 1) / period);
  return k <= 0 ? clock : clock - k * period;
}

/**
 * 3C 75's two flow phases `seconds` after the join: the primary copy's clock, the second copy's clock and the
 * second copy's weight. Each copy's clock stays in [0, 2] (the accepted range) and wraps only while its weight
 * is zero. At the join the primary copy is exactly the accepted progress-1 state and the second is unused.
 */
export function v17FlowPhases(motion: V17SubjectMotion04B2, seconds: number): { primary: number; second: number; weight: number } {
  const period = motion.period ?? 2, t = motion.subjectRate * Math.max(0, seconds);
  const wrap = (x: number) => x - period * Math.floor(x / period);
  const a = wrap(t + period / 2), b = wrap(t);
  return { primary: 1 + a - period / 2, second: 1 + b - period / 2, weight: 1 - Math.abs(2 * b / period - 1) };
}

/** The camera orbit axis in scene coordinates for a scene centred at `centerPc` (parsecs, absolute). */
export function v17CameraAxis04B2(motion: V17SubjectMotion04B2, centerPc: Vector3): Vector3 {
  const id = motion.encounter;
  // WR 140's accepted camera uses the plain sky axes (its scene has no roll).
  const axes = id === 'wr140' ? reachV12Axes(centerPc) : id === 'hr8799' ? reachV17Stage2Axes(id, centerPc)
    : reachV17Stage4Axes(id, centerPc);
  const [x, y, z] = motion.camera?.axis ?? [0, 1, 0];
  return new Vector3().addScaledVector(axes.right, x).addScaledVector(axes.up, y).addScaledVector(axes.direction, z).normalize();
}
