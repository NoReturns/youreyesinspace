import { Matrix4, MathUtils, Vector3 } from 'three';
import { reachV12Axes } from '../ReachV12Stage1';
import { PARSEC_KM } from '../../core/constants';

/** Accepted Stage 05B-3B camera path duration (path.js). */
export const COMA_CHOREOGRAPHY_SECONDS = 480;
/** Revision-1 demonstration length; choreography continues from here during dwell. */
export const COMA_CHOREOGRAPHY_DEMO_BRIDGE_SECONDS = 46;

export const COMA_SURVEY_STYLE = Object.freeze({
  grow: 1, env: 0, ref: 1.1, fall: 0.9, near: 0.15, gain: 1.5, dot: 2.3, disc: 0.28, expo: 2.8, tone: 1,
});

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

/** 05B-3B frame at the cluster centre: x west, y north, z toward Earth. */
export const COMA_DEPARTURE_ROUTE = Object.freeze({
  tau: 31.979,
  eye: [[0.6281, -0.3275, 0.2549], [0.5231, -0.1816, 0.2464], [0.4169, -0.0738, 0.2488], [0.3096, -0.0041, 0.2619],
    [0.2012, 0.0274, 0.2859], [0.0916, 0.0207, 0.3207], [-0.0191, -0.0242, 0.3664], [-0.131, -0.1071, 0.4228], [-0.244, -0.2283, 0.4901]],
  look: [[-0.2221, 0.082, 0.0583], [-0.1647, 0.0583, 0.0425], [-0.1073, 0.0346, 0.0267], [-0.0498, 0.011, 0.0109],
    [0.0076, -0.0127, -0.0049], [0.065, -0.0364, -0.0207], [0.1225, -0.06, -0.0365], [0.1799, -0.0837, -0.0523], [0.2373, -0.1074, -0.0681]],
  from: [-0.031, 0.174, 1.687] as const,
  aim: [0, 0, 0] as const,
  up: [0, 1, 0] as const,
});

export interface ComaChoreographyPose {
  readonly t: number;
  readonly eye: readonly [number, number, number];
  readonly look: readonly [number, number, number];
  readonly right: readonly [number, number, number];
  readonly up: readonly [number, number, number];
  readonly back: readonly [number, number, number];
}

export function comaChoreographyPose(seconds: number, route = COMA_DEPARTURE_ROUTE): ComaChoreographyPose {
  const u = Math.min(1, Math.max(0, seconds / COMA_CHOREOGRAPHY_SECONDS));
  const h = Math.exp(-seconds / route.tau);
  const eye = spline(route.eye, u).map((x, k) => x + h * route.from[k]) as [number, number, number];
  const look = spline(route.look, u).map((x, k) => x + h * route.aim[k]) as [number, number, number];
  const back = unit(eye.map((x, k) => x - look[k]));
  const right = unit(cross(route.up, back));
  const up = cross(back, right);
  return { t: seconds, eye, look, right, up, back };
}

const _offset = new Vector3();
const _aim = new Vector3();
const _up = new Vector3();

export function comaSurveyMpcToScenePc(centerPc: Vector3, mpc: readonly [number, number, number], out = new Vector3()): Vector3 {
  const { right, up, direction } = reachV12Axes(centerPc);
  return out.copy(right).multiplyScalar(mpc[0])
    .addScaledVector(up, mpc[1])
    .addScaledVector(direction, mpc[2])
    .multiplyScalar(1e6);
}

export function comaSurveyMemberWeight(eyeMpc: readonly [number, number, number],
  lookMpc: readonly [number, number, number], viewportHeight = 1080): number {
  const range = Math.hypot(eyeMpc[0] - lookMpc[0], eyeMpc[1] - lookMpc[1], eyeMpc[2] - lookMpc[2]);
  const cellPx = 3 * 1303.7 / range;
  return MathUtils.smoothstep(cellPx, 6.5, 11);
}

export function comaReachPoseFromChoreography(centerPc: Vector3, radiusKm: number, seconds: number) {
  const pose = comaChoreographyPose(seconds);
  const offsetPc = comaSurveyMpcToScenePc(centerPc, pose.eye);
  const aimPc = comaSurveyMpcToScenePc(centerPc, pose.look);
  comaSurveyMpcToScenePc(centerPc, pose.up, _up).normalize();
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