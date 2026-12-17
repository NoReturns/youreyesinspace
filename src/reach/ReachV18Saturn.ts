import { Matrix3, Matrix4, Vector3 } from 'three';
import { basisFromPole, poleToScene } from '../math/frames';
import { pathPose, planPath, type PathPose } from '../render/saturn/near/choreography';
import { CORRIDOR, CORRIDOR_OMEGA, TREATMENTS } from '../render/saturn/near/treatments';
import type { ReachStop } from './ReachDestinations';
import { REACH_V18_INTEGRATION_SATURN } from './ReachV18SaturnFlag';

/**
 * Stage 03D: the accepted S2 Treatment C ring-plane traversal as an encounter of its own, after Saturn's existing
 * observation. Sources and provenance are in the Screensaver repository, development/v18-saturn-rings/ (S1 and S2).
 *
 * Navigation: the stop shares Saturn's navigation anchor (`REACH_V18_SATURN_ANCHOR_ALIAS`). Where in the A ring the
 * camera crosses is presentation, chosen from the Sun's direction, and never enters distance accounting.
 *
 * Frames: the ring frame is Saturn's catalogue pole basis (x', pole, z'), as the ring renderer uses. The corridor frame
 * co-orbits with the anchor at 128,500 km: x outward, y prograde, z toward the sunlit face. The accepted fixture always
 * descended from the lit face. Saturn's lit face changes at each equinox (2025: the south face), so the path is mirrored
 * across the ring plane whenever the Sun is south of it. Everything is a pure function of the encounter clock.
 */
export const SATURN_RINGS_ENCOUNTER = 'saturn-rings' as const;
export type ReachV18SaturnEncounter = typeof SATURN_RINGS_ENCOUNTER;
export const SATURN_RINGS_TREATMENT = TREATMENTS.c;
/** Encounter length: the accepted S2 plan for a 240 s observation. Beyond it the camera drifts (SATURN_RINGS_DRIFT). */
export const SATURN_RINGS_HOLD = 240;
/**
 * Stage 03D-R1: after the sequence the camera drifts on around Saturn's pole, prograde, for however long the observation
 * lasts. The retreat ends at rest, the drift's rate rises from zero over `ease` seconds to `rate`, and the whole camera turns
 * with it (position, view and up), so the view's angular velocity is continuous and a departure inherits the turn
 * (saturnRingsTurnRate). Nothing repeats or speeds up; the distance from Saturn stays the retreat's.
 */
export const SATURN_RINGS_DRIFT = { rate: 0.1 * Math.PI / 180, ease: 40 } as const;
/** Drift angle (rad) `seconds` after arrival. */
export function saturnRingsDriftAngle(seconds: number): number {
  const s = seconds - SATURN_RINGS_PLAN.total, { rate, ease } = SATURN_RINGS_DRIFT;
  if (s <= 0) return 0;
  if (s >= ease) return rate * (s - ease / 2);
  const u = s / ease;
  return rate * ease * (u * u * u - u * u * u * u / 2);
}
export const SATURN_RINGS_PLAN = planPath(SATURN_RINGS_TREATMENT, SATURN_RINGS_HOLD);
/** Departure: out past the main rings and Mimas's orbit, at the Batch 2 pace. */
export const SATURN_RINGS_LEAVES = 520_000;

const DEG = Math.PI / 180;
const SATURN_POLE = { ra: 40.59, dec: 83.54 } as const;
const poleBasis = basisFromPole(poleToScene(SATURN_POLE), new Matrix3());
/** Ring-frame azimuth of the S1 B-ring sector at time zero (as the accepted fixtures). */
export const SATURN_SECTOR_AZIMUTH = 40 * DEG;

export const REACH_V18_SATURN_STOP: ReachStop | null = REACH_V18_INTEGRATION_SATURN ? {
  id: SATURN_RINGS_ENCOUNTER, label: 'Saturn — Through the A Ring', profile: 'small',
  ref: { kind: 'body', systemId: 'c0', bodyId: 'saturn' }, developerEncounter: SATURN_RINGS_ENCOUNTER,
} : null;
/** Saturn, then the A ring, then Mimas. */
export const REACH_V18_SATURN_PLACEMENTS = REACH_V18_INTEGRATION_SATURN
  ? [{ before: 'saturn', ids: [SATURN_RINGS_ENCOUNTER], after: 'mimas' }] as const : [] as const;
/** Stops whose navigation anchor is another stop's. */
export const REACH_V18_SATURN_ANCHOR_ALIAS: Readonly<Record<string, string>> = REACH_V18_INTEGRATION_SATURN
  ? { [SATURN_RINGS_ENCOUNTER]: 'saturn' } : {};
export const reachNavigationAnchorId = (id: string) => REACH_V18_SATURN_ANCHOR_ALIAS[id] ?? id;

export const REACH_V18_SATURN_INFO = {
  [SATURN_RINGS_ENCOUNTER]: {
    name: 'Saturn — Through the A Ring', kind: 'Ring plane of Saturn | Visible light, reconstructed',
    distance: 'About 900 million miles',
    description: 'A slow glide down through Saturn’s A ring and out the other side. Its ice, from pebbles to blocks as big as houses, gathers in clumps that the particles’ own gravity pulls together and the orbit shears apart. Saturn hangs ahead the whole way.',
    observed: 'Where the rings and their gaps lie, and how much light they stop',
    reconstructed: 'The radial profile, from Cassini-era occultations; particle sizes and layer thickness',
    artistic: 'Particles enlarged 3× (to 29 m) and the layer thickened 11× (to 160 m); each clump and wake modelled',
    scale: 'Saturn and its rings to scale; particles and layer enlarged', hold: SATURN_RINGS_HOLD,
    motion: ['Motion shown', 'Modelled; local orbital motion 60× faster'] as [string, string],
  },
};

/**
 * Where the corridor stands. Continuous in the Sun direction: quantizing it would move the camera by thousands of km if an
 * encounter crossed a step. The Sun's azimuth in the ring frame drifts by about 1e-9 rad/s (Saturn's orbit), so displays of a
 * panorama a frame apart place the corridor within a fraction of a millimetre of each other.
 */
export interface SaturnRingsFrame {
  /** Ring-frame azimuth of the anchor at encounter time zero (rad). */
  readonly anchorAzimuth0: number;
  /** +1 when the Sun lights the north face of the rings, -1 when it lights the south face. */
  readonly side: 1 | -1;
}
/** Sun direction (any length, world frame) to the corridor placement: the Sun 50 degrees prograde of the anchor's outward radial. */
export function saturnRingsFrame(toSun: Vector3): SaturnRingsFrame {
  const s = toSun.clone().normalize().applyMatrix3(poleBasis.clone().transpose());
  // ring(r, az) = (r cos az, h, -r sin az)
  const azimuth = Math.atan2(-s.z, s.x);
  return { anchorAzimuth0: azimuth - CORRIDOR.sunOffset, side: s.y < 0 ? -1 : 1 };
}
export const saturnPoleBasis = (): Matrix3 => poleBasis.clone();

/** The corridor's local frame (doubles) in the ring frame at encounter time `seconds`. */
function corridorAxes(frame: SaturnRingsFrame, seconds: number) {
  const phi = frame.anchorAzimuth0 + CORRIDOR_OMEGA * seconds, c = Math.cos(phi), s = Math.sin(phi);
  const toRing = (v: readonly number[]) => [c * v[0] - s * v[1], frame.side * v[2], -s * v[0] - c * v[1]];
  return { anchor: [CORRIDOR.r0 * c, 0, -CORRIDOR.r0 * s], toRing };
}

/** The accepted S2 Treatment C camera path, clamped to its plan; mirrored to the lit face. */
export function saturnRingsPath(seconds: number): PathPose {
  return pathPose(SATURN_RINGS_TREATMENT, SATURN_RINGS_PLAN, Math.min(Math.max(seconds, 0), SATURN_RINGS_PLAN.total));
}

/** Camera pose `seconds` after arrival, relative to Saturn's centre, in the shape the body encounters use. */
export function saturnRingsPose(toSun: Vector3, seconds: number) {
  const frame = saturnRingsFrame(toSun);
  const p = saturnRingsPath(seconds);
  const { anchor, toRing } = corridorAxes(frame, seconds);
  const local = toRing(p.camera), forward = toRing(p.forward), up = toRing(p.up);
  const offset = new Vector3(anchor[0] + local[0], anchor[1] + local[1], anchor[2] + local[2]).applyMatrix3(poleBasis);
  const ahead = new Vector3(forward[0], forward[1], forward[2]).applyMatrix3(poleBasis).normalize();
  const above = new Vector3(up[0], up[1], up[2]).applyMatrix3(poleBasis).normalize();
  const drift = saturnRingsDriftAngle(seconds);
  if (drift > 0) {
    const turn = new Matrix4().makeRotationAxis(new Vector3().setFromMatrix3Column(poleBasis, 1).normalize(), drift);
    offset.applyMatrix4(turn); ahead.transformDirection(turn); above.transformDirection(turn);
  }
  const aim = offset.clone().addScaledVector(ahead, offset.length());
  return { offset, up: above, aim, orientation: new Matrix4().lookAt(offset, aim, above), eye: offset.clone(), path: p, frame };
}
/** The ring pole in the world frame, oriented to the lit face (the departure turns about it). */
export function saturnRingsPole(toSun: Vector3): Vector3 {
  return new Vector3().setFromMatrix3Column(poleBasis, 1).normalize().multiplyScalar(saturnRingsFrame(toSun).side);
}
/** How fast the camera turns about the pole (rad/s), so the departure can ease it out. */
export function saturnRingsTurnRate(toSun: Vector3, seconds: number): number {
  const pole = saturnRingsPole(toSun);
  const flat = (v: Vector3) => v.addScaledVector(pole, -v.dot(pole));
  const a = flat(saturnRingsPose(toSun, seconds).offset), b = flat(saturnRingsPose(toSun, seconds + .05).offset);
  return a.clone().cross(b).dot(pole) >= 0 ? a.angleTo(b) / .05 : -a.angleTo(b) / .05;
}
