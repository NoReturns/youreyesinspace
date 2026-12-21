import { Matrix4, Quaternion, Vector3 } from 'three';
import type { CelestialBody } from '../core/CelestialBody';

/**
 * Pointing, framing and lens of the deep-space craft in The Reach (VISUAL-02 Pass 06A).
 *
 * Everything here is a pure function of body positions and the date, so every display, a restored journey and the
 * arrival prediction agree without saved state. Positions, distances and timing are never changed. ISS and Hubble
 * have their own placement (ReachNearEarthPlacement) and are not listed.
 */
interface CraftView {
  /** Model axis pointed at `aim`. */
  axis: readonly [number, number, number];
  aim: 'earth' | 'sun';
  /** Model axis that takes the remaining roll: toward ecliptic north unless the craft has its own rule. */
  roll: readonly [number, number, number];
  /** Centre of the composition, in bounding radii from the middle of the model. */
  centre: readonly [number, number, number];
  /** Share of the bounding radius that fills the usual spacecraft framing (4.5 radii away). */
  frame: number;
  /** Camera travel over the whole observation, in degrees, centred on the middle view. */
  sweep: number;
  /** Seconds per turn about `axis`. */
  spin?: number;
  /** Middle view in the model frame, for craft with nothing behind them: angle from the Sun, and side. */
  portrait?: { phase: number; side: readonly [number, number, number] };
  /** Middle view that keeps a body behind the craft at its true size and direction. */
  backdrop?: {
    body: 'parent' | 'sun';
    /** Angle of that body from the middle of the picture, in degrees, and where: 0 right, 90 up. */
    offset: number; place: number;
    /** Longer lens from farther away. It enlarges the body without moving or resizing anything. */
    lens: number;
  };
}

const VOYAGER: CraftView = { axis: [0, 1, 0], aim: 'earth', roll: [0, 0, 1], centre: [0, -0.08, -0.12], frame: 0.65,
  sweep: 90, portrait: { phase: 42, side: [1, 0, 0] } };
const PIONEER: CraftView = { axis: [0, 0, -1], aim: 'earth', roll: [0, 1, 0], centre: [0, 0.4, 0], frame: 0.66,
  sweep: 90, portrait: { phase: 42, side: [1, 0, 0] } };

const CRAFT: Readonly<Record<string, CraftView>> = {
  voyager1: VOYAGER, voyager2: VOYAGER,
  // New Horizons is shown with the Pioneer model, so it needs the same correction.
  pioneer10: PIONEER, pioneer11: PIONEER, newhorizons: PIONEER,
  // Juno turns twice a minute about its antenna axis. The hub, not the middle of the three panels, is the centre.
  juno: { axis: [0, 1, 0], aim: 'earth', roll: [1, 0, 0], centre: [-0.21, 0, 0], frame: 0.85, sweep: 5, spin: 30,
    backdrop: { body: 'parent', offset: 11, place: 18, lens: 3 } },
  jwst: { axis: [0, -1, 0], aim: 'sun', roll: [1, 0, 0], centre: [0, 0, 0], frame: 0.75, sweep: 1.8,
    backdrop: { body: 'parent', offset: 3.4, place: -32, lens: 8 } },
  parker: { axis: [0, 0, -1], aim: 'sun', roll: [0, 1, 0], centre: [0, 0, -0.2], frame: 0.65, sweep: 6,
    backdrop: { body: 'sun', offset: 27, place: 10, lens: 1.3 } },
};

/**
 * JWST may point its mirror 85 to 135 degrees from the Sun; the whole observatory tilts to do so. This angle is inside
 * that range and shows the mirror.
 */
const JWST_BORESIGHT_DEG = 122;
const DEG = Math.PI / 180;
const DAY_S = 86_400;
const FRAMING_RADII = 4.5;
/** The longer lens returns to normal by this many times the observing distance (a departure ends at six). */
const LENS_RELEASE = 5;
const north = new Vector3(0, 1, 0);

export const isReachCraft = (id: string | undefined): id is string => id !== undefined && Object.hasOwn(CRAFT, id);
export const reachCraftCentre = (id: string): readonly [number, number, number] | undefined => CRAFT[id]?.centre;

const unit = (from: CelestialBody, to: CelestialBody) => new Vector3().subVectors(to.position, from.position).normalize();
/** Part of `v` at right angles to the unit vector `axis`, or a fixed fallback when there is none. */
function across(v: Vector3, axis: Vector3): Vector3 {
  const out = v.clone().addScaledVector(axis, -v.dot(axis));
  if (out.lengthSq() < 1e-8) out.crossVectors(axis, Math.abs(axis.y) < 0.9 ? north : new Vector3(1, 0, 0));
  return out.normalize();
}
function sun(body: CelestialBody): Vector3 { return unit(body, body.root); }
function earth(body: CelestialBody): Vector3 {
  const planet = body.root.children.find((child) => child.id === 'earth');
  return planet ? unit(body, planet) : sun(body);
}

/** Orientation that takes model axes `a` and `b` (at right angles) to world directions `to` and, as near as it can, `toward`. */
function aimed(a: readonly number[], to: Vector3, b: readonly number[], toward: Vector3): Quaternion {
  const basis = (x: Vector3, y: Vector3) => new Matrix4().makeBasis(x, y, new Vector3().crossVectors(x, y));
  const model = basis(new Vector3(...a), new Vector3(...b));
  return new Quaternion().setFromRotationMatrix(basis(to, across(toward, to)).multiply(model.transpose()));
}

/** World orientation of a craft's model, or null when The Reach does not point this body. */
export function reachCraftAttitude(body: CelestialBody, jd: number): Quaternion | null {
  const view = CRAFT[body.id];
  if (!view) return null;
  if (body.id === 'jwst') {
    const toSun = sun(body), toward = across(middleView(body, view).direction, toSun);
    const boresight = toSun.clone().multiplyScalar(Math.cos(JWST_BORESIGHT_DEG * DEG))
      .addScaledVector(toward, Math.sin(JWST_BORESIGHT_DEG * DEG));
    return aimed(view.roll, boresight, view.axis, toSun);
  }
  const attitude = aimed(view.axis, view.aim === 'sun' ? sun(body) : earth(body), view.roll, north);
  if (view.spin) attitude.multiply(new Quaternion().setFromAxisAngle(new Vector3(...view.axis),
    ((jd - Math.floor(jd)) * DAY_S % view.spin) / view.spin * 2 * Math.PI));
  return attitude;
}

/** View at mid-observation: unit direction from the craft to the camera, and screen up. */
function middleView(body: CelestialBody, view: CraftView): { direction: Vector3; up: Vector3 } {
  if (view.portrait) {
    const attitude = aimed(view.axis, earth(body), view.roll, north);
    const axis = new Vector3(...view.axis).applyQuaternion(attitude);
    const direction = axis.clone().multiplyScalar(Math.cos(view.portrait.phase * DEG))
      .addScaledVector(new Vector3(...view.portrait.side).applyQuaternion(attitude), Math.sin(view.portrait.phase * DEG));
    // The camera circles this up direction, so the Sun stays well off to one side and never goes behind the craft.
    return { direction, up: across(axis, direction) };
  }
  const { body: which, offset, place } = view.backdrop!;
  const target = which === 'sun' || !body.parent ? body.root : body.parent;
  const behind = unit(target, body);
  // The camera steps toward the Sun, which lights the craft. The body then shows on that side of the picture.
  const step = across(sun(body), behind);
  const direction = behind.clone().multiplyScalar(Math.cos(offset * DEG)).addScaledVector(step, Math.sin(offset * DEG));
  const shown = step.clone().multiplyScalar(Math.cos(offset * DEG)).addScaledVector(behind, -Math.sin(offset * DEG));
  const up = shown.clone().multiplyScalar(Math.sin(place * DEG))
    .addScaledVector(new Vector3().crossVectors(direction, shown), Math.cos(place * DEG)).normalize();
  return { direction, up };
}

const framing = (view: CraftView, radiusKm: number) => FRAMING_RADII * radiusKm * view.frame;

/** Where the flight to a craft ends: the start of its slow observation sweep. */
export function reachCraftVantage(body: CelestialBody): { direction: Vector3; up: Vector3; distanceKm: number } | null {
  const view = CRAFT[body.id];
  if (!view) return null;
  const { direction, up } = middleView(body, view);
  return { direction: direction.applyAxisAngle(up, -view.sweep / 2 * DEG), up,
    distanceKm: framing(view, body.radius) * (view.backdrop?.lens ?? 1) };
}

/** Camera turn rate in radians per second that spreads a craft's sweep over its observation. */
export function reachCraftOrbitRate(id: string, seconds: number): number | undefined {
  const view = CRAFT[id];
  return view && view.sweep * DEG / Math.max(seconds, 1);
}

/**
 * Lens for the current distance to the craft the camera is aimed at; 1 is the normal lens. At the observing distance the
 * craft is as large on screen as the normal lens would show it close up. A journey saved by an earlier build is
 * close up, so it keeps the normal lens.
 */
export function reachCraftLens(id: string | undefined, distanceKm: number, radiusKm: number): number {
  const view = isReachCraft(id) ? CRAFT[id] : undefined, lens = view?.backdrop?.lens ?? 1;
  if (!view || lens === 1) return 1;
  const times = distanceKm / framing(view, radiusKm);
  if (times <= lens) return Math.max(1, times);
  const t = Math.min(1, Math.log(times / lens) / Math.log(LENS_RELEASE));
  return lens ** (1 - t * t * (3 - 2 * t));
}
