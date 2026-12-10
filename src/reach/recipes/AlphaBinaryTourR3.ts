import { Matrix4, Quaternion, Vector3 } from 'three';

/**
 * Alpha Centauri observation composition, revision 3 candidate (Remediation 04 Stage 04A).
 *
 * A frozen, versioned module of its own: it imports no shared encounter pose code and no mutable
 * table, so later edits elsewhere cannot change it, and it cannot change revisions 1 or 2.
 *
 * The composition is a tour of the binary that keeps the true stellar radii, separation and orbit
 * (only the camera moves):
 *   overview -> Alpha A with B beside it -> cross to Alpha B with A beside it -> overview,
 * repeated for long dwells. Throughout, the whole rig turns slowly about the A-B axis (psi), so each
 * star is seen from a changing vantage and later cycles never repeat earlier views exactly.
 *
 * Every pose is a pure function of (dwell time, dwell duration, current star positions and radii,
 * and one rig frame fixed at the dwell start). The rig frame is recovered exactly from the camera's
 * own orientation at any dwell time, so the composition needs no checkpoint field: a restore anywhere
 * in the dwell continues from the saved camera pose exactly, as the Stage 03 `orbit` composition does.
 *
 * Rates are constant: dwell length changes only how long the camera stays at each star, never the
 * speed of a move or of the rig turn. The dwell starts from the revision 1 final-overview pose with no
 * step and ends at rest in an overview, so the departure inherits no motion.
 */
export const ALPHA_BINARY_TOUR_R3 = Object.freeze({
  id: 'alpha-binary-tour-r3',
  /** Rig turn about the A-B axis, degrees per second, eased in and out over `psiRampSeconds`. */
  psiDegreesPerSecond: 0.2,
  psiRampSeconds: 12,
  /** Seconds for overview -> star, star -> star, star -> overview. */
  toStarSeconds: 42,
  crossSeconds: 72,
  toOverviewSeconds: 42,
  overviewHoldSeconds: 16,
  /** Nominal cycle length; a dwell holds floor(dwell / cycle) cycles, at least one. */
  nominalCycleSeconds: 380,
  minimumStarHoldSeconds: 30,
  /** Camera distance at each star, in Alpha A radii for both stars (true relative sizes are shown). */
  starDistanceRadiiA: 8,
  /** Tilt of the view toward the companion: it appears (90 - tilt) degrees from the view axis. */
  tiltDegrees: 64,
  /** Overview distances in A-B separations: the revision 1 final pose, and the dwell overview. */
  joinOverviewSeparations: 1.6,
  overviewSeparations: 2.2,
  /** Highest point of the star-to-star cross, in separations (clears the information card). */
  crossSeparations: 2.2,
  /** Roll from the arriving overview to the tour's own horizon, eased over this many seconds. */
  rollSeconds: 42,
});

type Focus = 'bary' | 'a' | 'b';
interface Anchor { readonly focus: Focus; readonly distance: 'join' | 'overview' | 'star'; readonly tilt: -1 | 0 | 1 }
export interface TourSegment {
  readonly name: string; readonly start: number; readonly end: number;
  readonly from: Anchor; readonly to: Anchor; readonly move: 'approach' | 'retreat' | 'cross' | 'hold';
}
export interface BinaryTourScene {
  readonly a: Vector3; readonly b: Vector3; readonly barycenter: Vector3; readonly radiusA: number;
}

const P = ALPHA_BINARY_TOUR_R3;
const JOIN: Anchor = Object.freeze({ focus: 'bary', distance: 'join', tilt: 0 });
const OVERVIEW: Anchor = Object.freeze({ focus: 'bary', distance: 'overview', tilt: 0 });
const AT_A: Anchor = Object.freeze({ focus: 'a', distance: 'star', tilt: 1 });
const AT_B: Anchor = Object.freeze({ focus: 'b', distance: 'star', tilt: -1 });
const ease = (t: number): number => { const u = Math.min(1, Math.max(0, t)); return u * u * (3 - 2 * u); };
const DEG = Math.PI / 180;

/** The segment plan for a dwell of `duration` seconds. Deterministic; depends on nothing else. */
export function alphaTourPlan(duration: number): readonly TourSegment[] {
  const out: TourSegment[] = [];
  let t = 0;
  const push = (name: string, seconds: number, from: Anchor, to: Anchor, move: TourSegment['move']) => {
    out.push(Object.freeze({ name, start: t, end: t + seconds, from, to, move })); t += seconds;
  };
  if (!(duration > 0)) return out;
  const moves = P.toStarSeconds + P.crossSeconds + P.toOverviewSeconds + P.overviewHoldSeconds;
  const single = P.toStarSeconds + P.toOverviewSeconds + P.overviewHoldSeconds + P.minimumStarHoldSeconds;
  if (duration >= moves + 2 * P.minimumStarHoldSeconds) {
    const cycles = Math.max(1, Math.floor(duration / P.nominalCycleSeconds));
    const hold = (duration / cycles - moves) / 2;
    for (let k = 0; k < cycles; k++) {
      push('to-a', P.toStarSeconds, k === 0 ? JOIN : OVERVIEW, AT_A, 'approach');
      push('alpha-a', hold, AT_A, AT_A, 'hold');
      push('cross-to-b', P.crossSeconds, AT_A, AT_B, 'cross');
      push('alpha-b', hold, AT_B, AT_B, 'hold');
      push('to-overview', P.toOverviewSeconds, AT_B, OVERVIEW, 'retreat');
      // The last hold ends exactly at the dwell end, absorbing floating-point remainders.
      push('overview', k === cycles - 1 ? duration - t : P.overviewHoldSeconds, OVERVIEW, OVERVIEW, 'hold');
    }
  } else if (duration >= single) {
    push('to-a', P.toStarSeconds, JOIN, AT_A, 'approach');
    push('alpha-a', duration - single + P.minimumStarHoldSeconds, AT_A, AT_A, 'hold');
    push('to-overview', P.toOverviewSeconds, AT_A, OVERVIEW, 'retreat');
    push('overview', duration - t, OVERVIEW, OVERVIEW, 'hold');
  } else {
    // Short dwell: a slow widening overview with the rig turn only.
    push('overview', duration, JOIN, OVERVIEW, 'retreat');
  }
  return out;
}

/** Rig turn in degrees at `t` of a dwell lasting `duration`: constant rate, eased at both ends. */
export function alphaTourPsi(t: number, duration: number): number {
  if (!(duration > 0)) return 0;
  const ramp = Math.min(P.psiRampSeconds, duration / 2);
  const u = Math.min(duration, Math.max(0, t));
  const covered = u < ramp ? u * u / (2 * ramp) : u > duration - ramp
    ? duration - ramp - (duration - u) ** 2 / (2 * ramp) : u - ramp / 2;
  return P.psiDegreesPerSecond * covered;
}

/** Fraction of the arriving roll still applied at `t` (1 at the join, 0 once the horizon is reached). */
export function alphaTourRollRemaining(t: number, duration: number): number {
  return 1 - ease(t / Math.min(P.rollSeconds, Math.max(duration, 1e-9)));
}

interface Shape { focusWeight: number; distanceWeight: number; tiltWeight: number; lift: number }
/** Component weights within a segment. Aim converges before distance closes; a cross lifts first. */
function shape(segment: TourSegment, t: number): Shape {
  const e = segment.end > segment.start ? (t - segment.start) / (segment.end - segment.start) : 1;
  switch (segment.move) {
    case 'hold': return { focusWeight: 1, distanceWeight: 1, tiltWeight: 1, lift: 0 };
    case 'approach': return { focusWeight: ease(e / 0.6), distanceWeight: ease((e - 0.15) / 0.85),
      tiltWeight: ease((e - 0.3) / 0.7), lift: 0 };
    case 'retreat': {
      const r = 1 - e;
      return { focusWeight: 1 - ease(r / 0.6), distanceWeight: 1 - ease((r - 0.15) / 0.85),
        tiltWeight: 1 - ease((r - 0.3) / 0.7), lift: 0 };
    }
    case 'cross': {
      const w = ease((e - 0.25) / 0.5);
      const lift = e < 0.5 ? ease(e / 0.5) : 1 - ease((e - 0.5) / 0.5);
      return { focusWeight: w, distanceWeight: w, tiltWeight: w, lift };
    }
  }
}

function segmentAt(plan: readonly TourSegment[], t: number): TourSegment {
  for (const segment of plan) if (t < segment.end) return segment;
  return plan[plan.length - 1];
}

const scratch = { u: new Vector3(), s: new Vector3(), f: new Vector3(), up: new Vector3(), x: new Vector3(),
  focus0: new Vector3(), focus1: new Vector3(), m: new Matrix4(), q: new Quaternion(), roll: new Quaternion() };

function focusPoint(scene: BinaryTourScene, focus: Focus, out: Vector3): Vector3 {
  return out.copy(focus === 'a' ? scene.a : focus === 'b' ? scene.b : scene.barycenter);
}
function anchorDistance(scene: BinaryTourScene, anchor: Anchor, separation: number): number {
  return anchor.distance === 'star' ? P.starDistanceRadiiA * scene.radiusA
    : separation * (anchor.distance === 'join' ? P.joinOverviewSeparations : P.overviewSeparations);
}

/** Rig state recovered from a camera orientation produced by this composition at `t`. */
export interface AlphaTourRig { readonly side: Vector3; readonly sign: 1 | -1; readonly roll0: number }

function tilt(plan: readonly TourSegment[], t: number): number {
  const segment = segmentAt(plan, t);
  const k = shape(segment, t).tiltWeight;
  return P.tiltDegrees * DEG * (segment.from.tilt * (1 - k) + segment.to.tilt * k);
}

/**
 * Recover the rig frame (the arrival side, horizon sign and initial roll) from the camera
 * orientation at dwell time `t`. Exact for any orientation this composition produced at `t`.
 */
export function recoverAlphaTourRig(scene: BinaryTourScene, orientation: Quaternion, t: number,
  duration: number, plan = alphaTourPlan(duration)): AlphaTourRig {
  const { u, f, up } = scratch;
  u.subVectors(scene.b, scene.a).normalize();
  f.set(0, 0, -1).applyQuaternion(orientation);
  const phi = tilt(plan, t);
  // f = -cos(phi) s + sin(phi) u, with s perpendicular to u.
  const s = new Vector3().copy(u).multiplyScalar(Math.sin(phi)).sub(f);
  s.addScaledVector(u, -s.dot(u)).normalize();
  const horizon = new Vector3().crossVectors(s, u).normalize();
  up.set(0, 1, 0).applyQuaternion(orientation);
  const alpha = Math.atan2(new Vector3().crossVectors(horizon, up).dot(f), horizon.dot(up));
  const sign: 1 | -1 = Math.abs(alpha) <= Math.PI / 2 ? 1 : -1;
  const roll = sign === 1 ? alpha : alpha - Math.sign(alpha) * Math.PI;
  const remaining = alphaTourRollRemaining(t, duration);
  const roll0 = remaining > 1e-12 ? roll / remaining : 0;
  // Undo the rig turn to the frame fixed at the dwell start.
  const side = s.applyAxisAngle(u, -alphaTourPsi(t, duration) * DEG);
  return { side, sign, roll0 };
}

/** Camera pose at dwell time `t` for a recovered rig. Writes `position` and `orientation`. */
export function alphaTourPose(scene: BinaryTourScene, rig: AlphaTourRig, t: number, duration: number,
  position: Vector3, orientation: Quaternion, plan = alphaTourPlan(duration)): void {
  const { u, s, f, up, x, focus0, focus1, m, roll } = scratch;
  u.subVectors(scene.b, scene.a);
  const separation = u.length();
  u.normalize();
  s.copy(rig.side).addScaledVector(u, -rig.side.dot(u)).normalize().applyAxisAngle(u, alphaTourPsi(t, duration) * DEG);
  const segment = segmentAt(plan, t);
  const k = shape(segment, t);
  focusPoint(scene, segment.from.focus, focus0);
  focusPoint(scene, segment.to.focus, focus1);
  focus0.lerp(focus1, k.focusWeight);
  const d0 = Math.log(anchorDistance(scene, segment.from, separation));
  const d1 = Math.log(anchorDistance(scene, segment.to, separation));
  const top = Math.log(separation * P.crossSeparations);
  const base = d0 + (d1 - d0) * k.distanceWeight;
  const distance = Math.exp(base + (top - base) * k.lift);
  const phi = tilt(plan, t);
  f.copy(s).multiplyScalar(-Math.cos(phi)).addScaledVector(u, Math.sin(phi)).normalize();
  position.copy(focus0).addScaledVector(f, -distance);
  up.crossVectors(s, u).normalize().multiplyScalar(rig.sign);
  // Camera basis: looks along -Z; X = Y x Z.
  const z = new Vector3().copy(f).negate();
  x.crossVectors(up, z).normalize();
  up.crossVectors(z, x);
  m.makeBasis(x, up, z);
  orientation.setFromRotationMatrix(m);
  const rollAngle = rig.roll0 * alphaTourRollRemaining(t, duration);
  if (rollAngle !== 0) orientation.premultiply(roll.setFromAxisAngle(f, rollAngle)).normalize();
}

/** Segment name at `t`, for diagnostics and review captures. */
export function alphaTourSegment(t: number, duration: number): string {
  const plan = alphaTourPlan(duration);
  return plan.length ? segmentAt(plan, t).name : 'none';
}

/**
 * Advance the composition from dwell time `from` to `to`, starting from the camera pose the
 * composition (or the revision 1 final overview, at `from` = 0) left at `from`.
 */
export function stepAlphaTour(scene: BinaryTourScene, from: number, to: number, duration: number,
  position: Vector3, orientation: Quaternion): void {
  const plan = alphaTourPlan(duration);
  if (!plan.length) return;
  const rig = recoverAlphaTourRig(scene, orientation, from, duration, plan);
  alphaTourPose(scene, rig, to, duration, position, orientation, plan);
}
