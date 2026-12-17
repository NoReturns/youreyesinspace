/**
 * The S2 traversal camera path (fixture only; production choreography is not authorized). A pure function of the treatment,
 * the observation length and the presentation clock, in the corridor's local frame (km): x radially outward, y prograde, z north.
 *
 * Path: from 40,000 km out and above, an exponential approach that slows to the treatment's glide speed; a straight glide
 * through the layer at constant speed (the clearance line); an exponential retreat below the rings, looking back up at them,
 * that eases to rest at its end (Stage 03D-R1).
 * Camera direction is halfway between Saturn and the direction of travel, turning to look back up at the rings once below.
 */
import type { Treatment } from './treatments';
import { CORRIDOR } from './treatments';

export interface PathPose {
  /** Camera position, forward direction and up direction in the local frame. */
  camera: [number, number, number]; forward: [number, number, number]; up: [number, number, number];
  /** Signed path distance from the mid-plane crossing (km), speed (km/s) and phase name. */
  sigma: number; speed: number; phase: 'approach' | 'descent' | 'within' | 'emergence' | 'retreat';
}

const DEG = Math.PI / 180;
const START = 40_000, END = 30_000, MARGIN = 12;
/** Horizontal heading of the glide: inward, turned prograde by this angle (so travel crosses the canted wakes obliquely). */
const YAW = 18 * DEG;
const E_IN = 30 * DEG, E_OUT = 50 * DEG;

export interface PathPlan { total: number; tMid: number; glide: number; tauIn: number; tauOut: number; sigmaG: number }

/**
 * Stage 03D-R1: the retreat eases to rest over its last EASE_OUT seconds instead of stopping at full speed. Its clock is warped,
 * g' = 1 - smoothstep, so speed and acceleration both reach zero at the end, and tauOut is solved for the shortened clock so
 * the retreat still ends 30,000 km out.
 */
export const EASE_OUT = 14;
function retreatClock(x: number, span: number): number {
  const start = span - EASE_OUT;
  if (x <= start) return x;
  const u = Math.min(1, (x - start) / EASE_OUT);
  return start + EASE_OUT * (u - u * u * u + u * u * u * u / 2);
}
const retreatRate = (x: number, span: number) => {
  const u = Math.min(1, Math.max(0, (x - (span - EASE_OUT)) / EASE_OUT));
  return 1 - u * u * (3 - 2 * u);
};

function solveTau(distance: number, v: number, span: number): number {
  // distance = v tau (exp(span / tau) - 1): bisection on log tau.
  let lo = 0.05, hi = span;
  for (let i = 0; i < 80; i++) {
    const tau = Math.sqrt(lo * hi), d = v * tau * Math.expm1(span / tau);
    if (d > distance) lo = tau; else hi = tau;
  }
  return Math.sqrt(lo * hi);
}

export function planPath(t: Treatment, observation = 240): PathPlan {
  const total = Math.max(240, observation);
  const glide = t.thickness / (t.speed * Math.sin(t.glide)) + 2 * MARGIN;
  const tMid = 0.52 * total;
  const sigmaG = t.speed * glide / 2;
  const tauIn = solveTau(START - sigmaG, t.speed, tMid - glide / 2);
  const tauOut = solveTau(END - sigmaG, t.speed, total - tMid - glide / 2 - EASE_OUT / 2);
  return { total, tMid, glide, tauIn, tauOut, sigmaG };
}

/** Signed distance along the path from the mid-plane crossing (positive above), and speed. */
export function pathSigma(plan: PathPlan, t: Treatment, time: number): [number, number] {
  const v = t.speed, d = time - plan.tMid;
  if (Math.abs(d) <= plan.glide / 2) return [-v * d, v];
  if (d < 0) { const x = -d - plan.glide / 2; return [plan.sigmaG + v * plan.tauIn * Math.expm1(x / plan.tauIn), v * Math.exp(x / plan.tauIn)]; }
  const span = plan.total - plan.tMid - plan.glide / 2, x = d - plan.glide / 2, g = retreatClock(x, span);
  return [-(plan.sigmaG + v * plan.tauOut * Math.expm1(g / plan.tauOut)), v * Math.exp(g / plan.tauOut) * retreatRate(x, span)];
}

const smoother = (x: number) => { const c = Math.min(1, Math.max(0, x)); return c * c * c * (c * (6 * c - 15) + 10); };

function pointAt(t: Treatment, sigma: number): [number, number, number] {
  const a = Math.abs(sigma);
  const lo = Math.log(3 * t.thickness / Math.sin(t.glide)), hi = Math.log(3000);
  const ramp = a <= 0 ? 0 : smoother((Math.log(a) - lo) / (hi - lo));
  const e = t.glide + ((sigma >= 0 ? E_IN : E_OUT) - t.glide) * ramp;
  const hx = Math.cos(YAW), hy = -Math.sin(YAW);
  return [sigma * Math.cos(e) * hx, sigma * Math.cos(e) * hy, sigma * Math.sin(e)];
}
const norm = (v: number[]) => { const l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l] as [number, number, number]; };

export function pathPose(t: Treatment, plan: PathPlan, time: number): PathPose {
  const [sigma, speed] = pathSigma(plan, t, time);
  const p = pointAt(t, sigma);
  // Direction of travel (sigma decreases with time), from a symmetric difference scaled to the local step.
  const h = Math.max(1e-7, Math.abs(sigma) * 1e-4, t.speed * 1e-3);
  const a = pointAt(t, sigma + h), b = pointAt(t, sigma - h);
  const motion = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
  const toSaturn = norm([-CORRIDOR.r0 - p[0], -p[1], -p[2]]);
  // Below the rings the view turns from the direction of travel to looking back up at them.
  const lo = Math.log(3 * t.thickness / Math.sin(t.glide)), hi = Math.log(300);
  const back = sigma < 0 ? smoother((Math.log(Math.max(-sigma, 1e-9)) - lo) / (hi - lo)) : 0;
  const k = 0.7 - 1.3 * back;
  const forward = norm([toSaturn[0] + k * motion[0], toSaturn[1] + k * motion[1], toSaturn[2] + k * motion[2]]);
  const half = t.thickness / 2, z = p[2];
  const phase = sigma > 3000 ? 'approach' : z > half ? 'descent' : z >= -half ? 'within' : sigma > -3000 ? 'emergence' : 'retreat';
  return { camera: p, forward, up: [0, 0, 1], sigma, speed, phase };
}
