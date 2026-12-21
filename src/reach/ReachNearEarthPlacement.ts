import { Vector3 } from 'three';
import type { Universe } from '../core/Universe';
import { SPACECRAFT } from '../data/spacecraft';

/**
 * Presentation-only placement of the two low-Earth spacecraft (V17.1 near-Earth placement).
 *
 * A probe cruise interpolates straight toward its target, so a spacecraft behind Earth drags the camera
 * along the surface clamp. Each incoming leg instead fixes the spacecraft at its own orbital radius in a
 * direction that keeps the approach clear and shows Earth's limb (nearEarthDirection). The offset is Earth-relative and non-rotating. It is applied
 * over the evaluated position (StarSystem.setPresentationOffset); the orbit itself stays in localPosition,
 * and navigation, ephemeris, distances and timing never read the offset.
 */
export const REACH_NEAR_EARTH_IDS = ['iss', 'hubble'] as const;
export type ReachNearEarthId = typeof REACH_NEAR_EARTH_IDS[number];

/** Checkpoint and panorama record. Two can coexist: one departing (or still resolvable), one incoming. */
export interface ReachNearEarthPlacement {
  version: 1;
  bodyId: ReachNearEarthId;
  /** Scene-frame offset from Earth's centre, km. */
  offsetKm: [number, number, number];
}

const SOL = 'c0';
const RADIUS_TOLERANCE_KM = 1;

export const isReachNearEarthId = (id: string): id is ReachNearEarthId =>
  (REACH_NEAR_EARTH_IDS as readonly string[]).includes(id);

/** Earth-relative geometry of an incoming leg, known when its departure begins. */
export interface ReachNearEarthView {
  /** Camera at cruise start, km from Earth's centre. */
  camera: Vector3;
  /** Camera up on arrival (unit, perpendicular to `camera`), the axis of the observation sweep. */
  up: Vector3;
  /** Unit directions from Earth. `next` is the stop after this spacecraft, null when there is none. */
  sun: Vector3;
  next: Vector3 | null;
  radiusKm: number;
  earthRadiusKm: number;
  verticalFovRad: number;
}

// Degrees from the camera's radius. Beyond 85 the straight approach would dip below the spacecraft's orbit.
const TILTS = [85, 80, 75, 70, 65, 60, 50, 40, 30, 20, 10, 5, 0];
const AZIMUTHS = 24;
const SWEEP = [0, 30, 60, 90, 120, 150].map((degrees) => degrees * Math.PI / 180);
// Outgoing flights have no surface protection: the next stop stays at or above the local horizontal.
const NEXT_ELEVATION = -0.2;
const ASPECT = 16 / 9;
// Inside the atmosphere shell the renderer draws haze over the spacecraft, so sight lines past this are clear.
const HAZE_KM = 200;

/**
 * Deterministic placement direction. Of the directions whose approach never drops below the spacecraft's
 * own orbit (camera . position >= |position|^2) and whose next stop is not behind Earth, take the one that
 * best keeps a sunlit Earth limb in a single 16:9 view through the observation sweep, clear of the spacecraft
 * at the centre and preferably below it.
 */
export function nearEarthDirection(view: ReachNearEarthView): Vector3 {
  const radial = view.camera.clone().normalize();
  const side = new Vector3().crossVectors(view.up, radial);
  let best = radial, bestScore = -Infinity;
  for (const tilt of TILTS) {
    const cosine = Math.cos(tilt * Math.PI / 180), sine = Math.sin(tilt * Math.PI / 180);
    if (view.camera.length() * cosine < view.radiusKm) continue;
    for (let i = 0; i < (tilt ? AZIMUTHS : 1); i++) {
      const azimuth = i * 2 * Math.PI / AZIMUTHS;
      const direction = radial.clone().multiplyScalar(cosine)
        .addScaledVector(view.up, sine * Math.cos(azimuth)).addScaledVector(side, sine * Math.sin(azimuth));
      const behind = view.next ? Math.min(0, direction.dot(view.next) - NEXT_ELEVATION) : 0;
      const score = behind < 0 ? behind - 1
        : limbScore(view, radial, side, direction) * (0.85 + 0.15 * direction.dot(view.up));
      if (score > bestScore) { best = direction; bestScore = score; }
    }
  }
  return best;
}

/** Mean quality, 0 to 1, of Earth's share of the frame and its sunlight over the sweep. */
function limbScore(view: ReachNearEarthView, radial: Vector3, side: Vector3, direction: Vector3): number {
  const tangent = Math.tan(view.verticalFovRad / 2), ray = new Vector3(), right = new Vector3();
  const clear = view.radiusKm ** 2 - view.earthRadiusKm ** 2;
  let total = 0;
  for (const angle of SWEEP) {
    const back = radial.clone().multiplyScalar(Math.cos(angle)).addScaledVector(side, Math.sin(angle));
    right.crossVectors(view.up, back);
    let earth = 0, lit = 0, rays = 0, centre = 1;
    for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) {
      ray.copy(back).negate().addScaledVector(view.up, tangent * y / 2).addScaledVector(right, tangent * ASPECT * x / 2).normalize();
      rays++;
      const along = -view.radiusKm * direction.dot(ray);
      const root = along * along - clear;
      const middle = x === 0 && y === 0;
      if (middle && along > 0 && Math.sqrt(view.radiusKm ** 2 - along * along) < view.earthRadiusKm + HAZE_KM) centre = 0.75;
      if (along <= 0 || root < 0) continue;
      earth++;
      const sunlit = ray.multiplyScalar(along - Math.sqrt(root)).addScaledVector(direction, view.radiusKm).dot(view.sun) > 0;
      if (sunlit) lit++;
      else if (middle) centre = 0.5;
    }
    const share = earth / rays;
    const limb = share < 0.2 ? share / 0.2 : share <= 0.5 ? 1 : (0.8 - share) / 0.3;
    total += limb * (0.2 + 0.8 * Math.min(1, lit / rays / 0.1)) * centre;
  }
  return total / SWEEP.length;
}

/** Place at the spacecraft's evaluated geocentric radius along `direction` (Earth-relative). */
export function placeNearEarth(universe: Universe, id: ReachNearEarthId, direction: Vector3): void {
  const system = universe.system(SOL);
  system.setPresentationOffset(id, direction.clone().setLength(system.get(id)!.localPosition.length()));
}

export function clearNearEarth(universe: Universe, id: ReachNearEarthId): void {
  universe.system(SOL).setPresentationOffset(id, null);
}

export function nearEarthOffset(universe: Universe, id: ReachNearEarthId): Vector3 | null {
  return universe.system(SOL).presentationOffset(id);
}

export function captureNearEarth(universe: Universe): ReachNearEarthPlacement[] | undefined {
  const records = REACH_NEAR_EARTH_IDS.flatMap((bodyId): ReachNearEarthPlacement[] => {
    const offset = nearEarthOffset(universe, bodyId);
    return offset ? [{ version: 1, bodyId, offsetKm: [offset.x, offset.y, offset.z] }] : [];
  });
  return records.length ? records : undefined;
}

/** Make the placements exactly `records`; absent = both spacecraft at their evaluated positions. */
export function applyNearEarth(universe: Universe, records: readonly ReachNearEarthPlacement[] | undefined): void {
  for (const id of REACH_NEAR_EARTH_IDS) {
    const saved = records?.find((record) => record.bodyId === id);
    universe.system(SOL).setPresentationOffset(id, saved ? new Vector3().fromArray(saved.offsetKm) : null);
  }
}

export function validNearEarth(value: unknown): value is ReachNearEarthPlacement[] {
  if (!Array.isArray(value) || value.length < 1 || value.length > REACH_NEAR_EARTH_IDS.length) return false;
  const seen = new Set<unknown>();
  return value.every((record: unknown) => {
    if (record === null || typeof record !== 'object' || Object.keys(record).length !== 3) return false;
    const { version, bodyId, offsetKm } = record as Record<string, unknown>;
    if (version !== 1 || typeof bodyId !== 'string' || !isReachNearEarthId(bodyId) || seen.has(bodyId)
      || !Array.isArray(offsetKm) || offsetKm.length !== 3 || !offsetKm.every(Number.isFinite)) return false;
    seen.add(bodyId);
    const orbit = SPACECRAFT.find((craft) => craft.id === bodyId)!.orbit;
    return orbit?.kind === 'simple'
      && Math.abs(Math.hypot(...offsetKm as number[]) - orbit.a) <= orbit.a * orbit.e + RADIUS_TOLERANCE_KM;
  });
}
