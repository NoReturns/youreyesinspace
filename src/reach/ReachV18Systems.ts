import { Matrix4, Vector3 } from 'three';

/**
 * Orbits, sizes, eclipses and camera paths shared by the V18 stellar systems. Everything is a function of
 * one number, the scene clock in seconds, so a restart and every display reach the same state.
 *
 * Local axes: x is west, y is north on the sky and z points toward Earth. No system here has a measured
 * position angle, so each orbital pole is placed at north. Distances are in kilometres from the barycentre.
 */
export const AU_KM = 149597870.7;
export const SUN_KM = 695700;
export const EARTH_KM = 6371;
/** Equatorial radius, the convention of the published planet radii used here. */
export const JUPITER_KM = 71492;
export const SYSTEM_POLE = new Vector3(0, 1, 0);
const RAD = Math.PI / 180, TAU = Math.PI * 2;

export interface Orbit {
  /** Semimajor axis in km, period in days, angles in degrees. */
  readonly a: number; readonly period: number; readonly e: number; readonly pericentre: number; readonly inclination: number;
  /** Barycentric Julian date when the body crosses the near side, as seen from Earth. */
  readonly transit: number;
}

/** True anomaly from mean anomaly, in radians. */
export function trueAnomaly(mean: number, e: number): number {
  let x = mean;
  for (let i = 0; i < 12; i++) x -= (x - e * Math.sin(x) - mean) / (1 - e * Math.cos(x));
  return 2 * Math.atan2(Math.sqrt(1 + e) * Math.sin(x / 2), Math.sqrt(1 - e) * Math.cos(x / 2));
}
function meanAnomaly(nu: number, e: number): number {
  const x = 2 * Math.atan2(Math.sqrt(1 - e) * Math.sin(nu / 2), Math.sqrt(1 + e) * Math.cos(nu / 2));
  return x - e * Math.sin(x);
}
/** Position at a barycentric Julian date. The body is nearest Earth a quarter turn after the node. */
export function orbitAt(o: Orbit, bjd: number, out = new Vector3()): Vector3 {
  const w = o.pericentre * RAD, i = o.inclination * RAD;
  const nu = trueAnomaly(meanAnomaly(Math.PI / 2 - w, o.e) + TAU * ((bjd - o.transit) / o.period % 1), o.e);
  const r = o.a * (1 - o.e * o.e) / (1 + o.e * Math.cos(nu)), u = w + nu;
  return out.set(-Math.cos(u), -Math.cos(i) * Math.sin(u), Math.sin(i) * Math.sin(u)).multiplyScalar(r);
}

/** Share of a uniform disc of angular radius `a` left uncovered by one of radius `b` at separation `d`. */
export function uncovered(a: number, b: number, d: number): number {
  if (d >= a + b) return 1;
  if (d <= b - a) return 0;
  if (d <= a - b) return 1 - (b * b) / (a * a);
  const p = Math.acos(Math.max(-1, Math.min(1, (d * d + a * a - b * b) / (2 * d * a))));
  const q = Math.acos(Math.max(-1, Math.min(1, (d * d + b * b - a * a) / (2 * d * b))));
  const kite = .5 * Math.sqrt(Math.max(0, (-d + a + b) * (d + a - b) * (d - a + b) * (d + a + b)));
  return 1 - (a * a * p + b * b * q - kite) / (Math.PI * a * a);
}
export interface Sphere { readonly at: Vector3; readonly radius: number }
const _to = new Vector3(), _by = new Vector3();
/** Share of a source's disc visible from a point. Overlapping occulters multiply, which is exact for one at a time. */
export function visibleShare(from: Vector3, source: Sphere, spheres: readonly Sphere[], ignore?: Sphere): number {
  _to.copy(source.at).sub(from);
  const far = _to.length(), size = Math.asin(Math.min(1, source.radius / far));
  let share = 1;
  for (const s of spheres) {
    if (s === source || s === ignore) continue;
    _by.copy(s.at).sub(from);
    const near = _by.length();
    if (near >= far || _by.dot(_to) <= 0) continue;
    // atan2 keeps full precision for the small angles between a star and a planet crossing it.
    const apart = Math.atan2(_by.clone().cross(_to).length(), _by.dot(_to));
    share *= uncovered(size, Math.asin(Math.min(1, s.radius / near)), apart);
    if (share <= 0) return 0;
  }
  return share;
}

/**
 * One stretch of a camera path. The camera stays beside `anchor` from `from` to `to` and eases to the next
 * stretch in the gap between them. Bearings are measured about the orbital pole from the direction of
 * `toward`: at time `ref` when it is given, so the sky stays fixed, or at every moment, so the camera keeps
 * pace with the orbit and the star stays in view. The first stretch must be anchored on a body that rests
 * at the scene centre or on a star, with a `ref`, because the cruise arrives there at rest.
 */
export interface Station {
  readonly from: number; readonly to: number; readonly anchor: number; readonly toward: number; readonly ref?: number;
  /** Bearing, height and distance of the camera from the anchor; pairs run from start to end of the stretch. */
  readonly bearing: readonly [number, number]; readonly height: readonly [number, number];
  readonly distance: readonly [number, number];
  /** Turn left and up from the anchor, or from `aim` when the camera looks at another body, in degrees. */
  readonly yaw: readonly [number, number]; readonly pitch: readonly [number, number]; readonly aim?: number;
}
/** One moment of the long observation: seconds into the round, then the same quantities as a station. */
export interface RoundKey {
  readonly at: number; readonly bearing: number; readonly height: number; readonly distance: number;
  readonly yaw: number; readonly pitch: number;
}
/**
 * After the last station the camera travels slowly round its anchor and repeats every `period` seconds. The
 * first key repeats where the last station ended. The whole round turns the bearing by 360 degrees, or with `sweep`
 * swings back to where it began.
 */
export interface SystemRound { readonly period: number; readonly keys: readonly RoundKey[]; readonly sweep?: boolean }
/**
 * A magnified view of the body at the scene centre, for an event too small to see otherwise. All bodies grow
 * by the same factor, so their true proportions stay. It comes in over `from` and goes out over `to`, in
 * seconds, and meanwhile shows the central body with a radius of about `size` pixels on a 1080-line display.
 */
export interface SystemLens { readonly from: readonly [number, number]; readonly to: readonly [number, number]; readonly size: number }
/** Magnification for a camera `distance` radii from the central body. It is exactly 1 outside the event. */
export function lensPower(lens: SystemLens | undefined, seconds: number, distance: number): number {
  if (!lens || seconds <= lens.from[0] || seconds >= lens.to[1]) return 1;
  const part = smooth((seconds - lens.from[0]) / (lens.from[1] - lens.from[0])) * (1 - smooth((seconds - lens.to[0]) / (lens.to[1] - lens.to[0])));
  return Math.max(1, distance * lens.size / 1158) ** part;
}
/** `frame` is the body whose direction keeps the look composed while the camera travels between stations. */
export interface SystemPath { readonly stations: readonly Station[]; readonly frame: number; readonly round: SystemRound; readonly lens?: SystemLens;
  /** Travel between stations on an arc about the frame body and not in a straight line, for wide changes of bearing. */
  readonly arc?: boolean }

const smooth = (u: number) => { const t = Math.min(1, Math.max(0, u)); return t * t * t * (t * (t * 6 - 15) + 10); };
const mix = ([a, b]: readonly [number, number], u: number) => a + (b - a) * u;
const lift = (v: Vector3) => Math.atan2(v.y, Math.hypot(v.x, v.z));
const turn = (v: Vector3, axis: Vector3, degrees: number) => v.applyAxisAngle(axis, degrees * RAD);

const ROUND_FIELDS = ['bearing', 'height', 'distance', 'yaw', 'pitch'] as const;
/** Seconds over which the round gathers speed from the rest in which the last station ends. */
const ROUND_START = 20;
/** Smooth interpolation through the keys that never overshoots them, repeated every round. */
function roundAt({ period, keys, sweep }: SystemRound, seconds: number): Record<typeof ROUND_FIELDS[number], number> {
  const u = Math.min(1, seconds / ROUND_START), n = keys.length;
  const run = seconds < ROUND_START ? ROUND_START * (u ** 3 - u ** 4 / 2) : seconds - ROUND_START / 2;
  const lap = Math.floor(run / period), x = run - lap * period;
  const turns = sweep ? 0 : Math.sign(keys[n - 1].bearing - keys[0].bearing) * 360;
  let k = n - 1;
  while (keys[k].at > x) k--;
  const time = (i: number) => keys[(i + n) % n].at + Math.floor(i / n) * period;
  const result = {} as Record<typeof ROUND_FIELDS[number], number>;
  for (const field of ROUND_FIELDS) {
    const value = (i: number) => keys[(i + n) % n][field] + (field === 'bearing' ? Math.floor(i / n) * turns : 0);
    const slope = (i: number) => (value(i + 1) - value(i)) / (time(i + 1) - time(i));
    const tangent = (i: number) => { const a = slope(i - 1), b = slope(i); return a * b <= 0 ? 0 : 2 * a * b / (a + b); };
    const h = time(k + 1) - time(k), t = (x - time(k)) / h, t2 = t * t, t3 = t2 * t;
    result[field] = (2 * t3 - 3 * t2 + 1) * value(k) + (t3 - 2 * t2 + t) * h * tangent(k)
      + (3 * t2 - 2 * t3) * value(k + 1) + (t3 - t2) * h * tangent(k + 1) + (field === 'bearing' ? lap * turns : 0);
  }
  return result;
}

function stationPose(s: Station, path: SystemPath, seconds: number, bodies: (seconds: number) => readonly Vector3[]) {
  const u = smooth((seconds - s.from) / (s.to - s.from)), last = s === path.stations[path.stations.length - 1];
  const view = last && seconds > s.to ? roundAt(path.round, seconds - s.to) : {
    bearing: mix(s.bearing, u), height: mix(s.height, u), yaw: mix(s.yaw, u), pitch: mix(s.pitch, u),
    distance: Math.exp(mix([Math.log(s.distance[0]), Math.log(s.distance[1])], u)) };
  const now = bodies(seconds), then = s.ref === undefined ? now : bodies(s.ref);
  const reference = then[s.toward].clone().sub(then[s.anchor]).setY(0).normalize();
  const offset = turn(reference, SYSTEM_POLE, view.bearing);
  offset.multiplyScalar(Math.cos(view.height * RAD)).addScaledVector(SYSTEM_POLE, Math.sin(view.height * RAD));
  const eye = now[s.anchor].clone().addScaledVector(offset, view.distance);
  const look = now[s.aim ?? s.anchor].clone().sub(eye).normalize();
  turn(look, new Vector3().crossVectors(look, SYSTEM_POLE).normalize(), view.pitch);
  turn(look, SYSTEM_POLE, view.yaw);
  // The look is returned as an offset from the direction of the frame body, so it stays composed while the camera travels.
  const frame = now[path.frame].clone().sub(eye);
  let heading = Math.atan2(look.x, look.z) - Math.atan2(frame.x, frame.z);
  heading -= TAU * Math.round(heading / TAU);
  return { eye, heading, lift: lift(look) - lift(frame) };
}

function arcTo(eye: Vector3, end: Vector3, centre: Vector3, u: number): void {
  const a = eye.clone().sub(centre), b = end.clone().sub(centre), from = Math.atan2(a.x, a.z);
  let swing = Math.atan2(b.x, b.z) - from;
  swing -= TAU * Math.round(swing / TAU);
  const bearing = from + swing * u, height = lift(a) + (lift(b) - lift(a)) * u;
  const distance = a.length() * (b.length() / a.length()) ** u;
  eye.set(Math.sin(bearing) * Math.cos(height), Math.sin(height), Math.cos(bearing) * Math.cos(height)).multiplyScalar(distance).add(centre);
}

/** Camera position relative to the scene centre, look direction and up, in local axes and scene units. */
export function systemPose(path: SystemPath, seconds: number, bodies: (seconds: number) => readonly Vector3[]) {
  const { stations } = path;
  let k = 0;
  while (k < stations.length - 1 && seconds >= stations[k + 1].from) k++;
  const a = stationPose(stations[k], path, seconds, bodies);
  const next = stations[k + 1];
  if (next && seconds > stations[k].to) {
    const u = smooth((seconds - stations[k].to) / (next.from - stations[k].to));
    const b = stationPose(next, path, seconds, bodies);
    if (path.arc) arcTo(a.eye, b.eye, bodies(seconds)[path.frame], u);
    else a.eye.lerp(b.eye, u);
    let gap = b.heading - a.heading;
    gap -= TAU * Math.round(gap / TAU); // the short way round
    a.heading += gap * u;
    a.lift += (b.lift - a.lift) * u;
  }
  const star = bodies(seconds)[path.frame].clone().sub(a.eye);
  const heading = Math.atan2(star.x, star.z) + a.heading, height = lift(star) + a.lift;
  const look = new Vector3(Math.sin(heading) * Math.cos(height), Math.sin(height), Math.cos(heading) * Math.cos(height));
  return { eye: a.eye, look, up: SYSTEM_POLE.clone() };
}
/** The same pose in scene coordinates, in the form the voyage director reads. */
export function systemWorldPose(pose: { eye: Vector3; look: Vector3; up: Vector3 },
  { right, up, direction }: { right: Vector3; up: Vector3; direction: Vector3 }, radius: number) {
  const basis = new Matrix4().makeBasis(right, up, direction);
  const offset = pose.eye.clone().applyMatrix4(basis).multiplyScalar(radius);
  const above = pose.up.clone().applyMatrix4(basis);
  // The aim stays within reach of the subject so the cruise can blend toward it.
  const aim = pose.look.clone().applyMatrix4(basis).multiplyScalar(offset.length()).add(offset);
  return { offset, up: above, aim, orientation: new Matrix4().lookAt(offset, aim, above) };
}
