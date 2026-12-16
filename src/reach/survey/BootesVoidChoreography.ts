import { Matrix4, MathUtils, Vector3 } from 'three';
import { reachV12Axes } from '../ReachV12Stage1';
import { reachV14Stage3Pose } from '../ReachV14Stage3';
import { PARSEC_KM } from '../../core/constants';

export const BOOTES_CHOREOGRAPHY_SECONDS = 480;
/** Catalogue demonstration length (unchanged revision 1); choreography continues from here during dwell. */
export const BOOTES_CHOREOGRAPHY_DEMO_BRIDGE_SECONDS = 46;

const cross = (a: readonly number[], b: readonly number[]): [number, number, number] =>
  [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: readonly number[]): [number, number, number] => {
  const r = Math.hypot(a[0], a[1], a[2]);
  return [a[0] / r, a[1] / r, a[2] / r];
};

function spline(points: readonly (readonly number[])[], u: number): [number, number, number] {
  const n = points.length - 3;
  const i = Math.min(n - 1, Math.max(0, Math.floor(u * n)));
  const f = u * n - i;
  const w = [(1 - f) ** 3 / 6, (3 * f ** 3 - 6 * f * f + 4) / 6, (-3 * f ** 3 + 3 * f * f + 3 * f + 1) / 6, f ** 3 / 6];
  return [0, 1, 2].map(k => w.reduce((s, x, j) => s + x * points[i + j][k], 0)) as [number, number, number];
}

export const BOOTES_SURVEY_STYLE = Object.freeze({
  grow: 16, fall: 2, ref: 45, env: 0, gain: 2.8, dot: 1.8, expo: 2.35, near: 8, disc: 0.95, tone: 1,
});

export const BOOTES_DEPARTURE_ROUTE = Object.freeze({
  t0: 66.9,
  tau: 20,
  eye: [[-15.83, -37.63, 8.05], [-16.4, -31.68, 9.6], [-16.98, -25.73, 11.15], [-17.56, -19.78, 12.7],
    [-18.14, -13.82, 14.25], [-18.71, -7.87, 15.8], [-19.29, -1.92, 17.35], [-19.87, 4.03, 18.9], [-20.44, 9.98, 20.45]],
  look: [[91.44, -8.59, -72.82], [83.62, -7.21, -71.13], [75.8, -5.82, -69.43], [67.98, -4.44, -67.73],
    [60.16, -3.06, -66.03], [52.34, -1.67, -64.33], [44.52, -0.29, -62.64], [36.7, 1.1, -60.94], [28.88, 2.48, -59.24]],
  from: [32.6, 0.4, -29.1],
  aim: [39.1, -65.4, -19.4],
  bow: [1.6, -11.3, -5.4],
  up: [0.51, 0, 0.86] as const,
});

const hold = (t: number, r = BOOTES_DEPARTURE_ROUTE) => 1 / (1 + Math.exp((t - r.t0) / r.tau));

export interface BootesChoreographyPose {
  readonly t: number;
  readonly eye: readonly [number, number, number];
  readonly look: readonly [number, number, number];
  readonly right: readonly [number, number, number];
  readonly up: readonly [number, number, number];
  readonly back: readonly [number, number, number];
}

export function bootesChoreographyPose(seconds: number, route = BOOTES_DEPARTURE_ROUTE): BootesChoreographyPose {
  const u = Math.min(1, Math.max(0, seconds / BOOTES_CHOREOGRAPHY_SECONDS));
  const h = hold(seconds, route);
  const eyeSpline = spline(route.eye, u);
  const lookSpline = spline(route.look, u);
  const eye = eyeSpline.map((x, k) => x + h * route.from[k] + 4 * h * (1 - h) * route.bow[k]) as [number, number, number];
  const look = lookSpline.map((x, k) => x + h * route.aim[k]) as [number, number, number];
  const back = unit(eye.map((x, k) => x - look[k]));
  const right = unit(cross(route.up, back));
  const up = cross(back, right);
  return { t: seconds, eye, look, right, up, back };
}

const _offset = new Vector3();
const _aim = new Vector3();
const _up = new Vector3();

/** Mpc in the accepted 05B-2A frame (x east, y toward Earth, z north) → scene parsecs at the landmark. */
export function bootesSurveyMpcToScenePc(centerPc: Vector3, mpc: readonly [number, number, number], out = new Vector3()): Vector3 {
  const { right, up, direction } = reachV12Axes(centerPc);
  const east = right.clone().negate();
  return out.copy(east).multiplyScalar(mpc[0])
    .addScaledVector(direction, mpc[1])
    .addScaledVector(up, mpc[2])
    .multiplyScalar(1e6);
}

export function bootesSurveyMemberWeight(eyeMpc: readonly [number, number, number],
  lookMpc: readonly [number, number, number], viewportHeight = 1080): number {
  const range = Math.hypot(eyeMpc[0] - lookMpc[0], eyeMpc[1] - lookMpc[1], eyeMpc[2] - lookMpc[2]);
  const cellPx = 3 * 1303.7 / range;
  return MathUtils.smoothstep(cellPx, 6.5, 11);
}

export function bootesReachPoseFromChoreography(centerPc: Vector3, radiusKm: number, seconds: number) {
  const pose = bootesChoreographyPose(seconds);
  const offsetPc = bootesSurveyMpcToScenePc(centerPc, pose.eye);
  const aimPc = bootesSurveyMpcToScenePc(centerPc, pose.look);
  bootesSurveyMpcToScenePc(centerPc, pose.up, _up).normalize();
  const km = PARSEC_KM;
  _offset.copy(offsetPc).multiplyScalar(km);
  _aim.copy(aimPc).multiplyScalar(km);
  return {
    offset: _offset.clone(),
    up: _up.clone(),
    aim: _aim.clone(),
    orientation: new Matrix4().lookAt(_offset, _aim, _up),
  };
}

export function bootesReachPose(centerPc: Vector3, radiusKm: number, verticalFovRad: number,
  progress: number, inbound: boolean, choreographySeconds?: number) {
  if (choreographySeconds !== undefined)
    return bootesReachPoseFromChoreography(centerPc, radiusKm, choreographySeconds);
  const radiusPc = radiusKm / PARSEC_KM;
  return reachV14Stage3Pose('bootes-void', centerPc, radiusPc, verticalFovRad, progress, inbound);
}