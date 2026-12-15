import { Quaternion, Vector3 } from 'three';

/**
 * Free rotation of a body with three different moments of inertia, turned by the pull of the body it orbits.
 * The motion is integrated with a fixed step from one stated moment, so every display and every restart finds the
 * same orientation for the same clock. Axes: the orbit lies in the x-z plane and y is its pole. Time is in seconds
 * of the visit; `orbit` is the period of the orbit on that scale.
 */
export interface TumbleModel {
  /** Moments about the body's x, y and z axes; only their ratios matter. */
  readonly moments: readonly [number, number, number];
  readonly orbit: number; readonly e: number;
  /** Direction of the central body at the start, in degrees from +z toward +x. */
  readonly phase: number;
  /** State at time zero: spin about the body axes in units of the mean orbital motion, and orientation. */
  readonly spin: readonly [number, number, number]; readonly start: Quaternion;
}

const STEP = .2;

export class Tumble {
  private readonly forward: number[][]; private readonly backward: number[][];
  private readonly rate: number;

  constructor(private readonly model: TumbleModel) {
    const { start: q, spin, orbit } = model;
    this.rate = Math.PI * 2 / orbit;
    const state = [q.x, q.y, q.z, q.w, ...spin.map(w => w * this.rate)];
    this.forward = [state];
    this.backward = [state];
  }

  /** Change of the state per second. */
  private slope(s: readonly number[], t: number): number[] {
    const { moments: [a, b, c], e, phase } = this.model, [x, y, z, w, p, q, r] = s;
    const mean = this.rate * t, f = mean + 2 * e * Math.sin(mean) + 1.25 * e * e * Math.sin(2 * mean);
    const near = (1 + e * Math.cos(f)) / (1 - e * e), pull = 3 * this.rate ** 2 * near ** 3;
    const heading = phase * Math.PI / 180 + f;
    // The central body's direction along the body axes.
    const u = new Vector3(Math.sin(heading), 0, Math.cos(heading)).applyQuaternion(new Quaternion(-x, -y, -z, w));
    return [(w * p + y * r - z * q) / 2, (w * q + z * p - x * r) / 2, (w * r + x * q - y * p) / 2, -(x * p + y * q + z * r) / 2,
      ((b - c) * q * r + pull * (c - b) * u.y * u.z) / a,
      ((c - a) * r * p + pull * (a - c) * u.z * u.x) / b,
      ((a - b) * p * q + pull * (b - a) * u.x * u.y) / c];
  }
  private advance(s: readonly number[], t: number, h: number): number[] {
    const add = (k: readonly number[], f: number) => s.map((v, i) => v + k[i] * f);
    const k1 = this.slope(s, t), k2 = this.slope(add(k1, h / 2), t + h / 2);
    const k3 = this.slope(add(k2, h / 2), t + h / 2), k4 = this.slope(add(k3, h), t + h);
    const next = s.map((v, i) => v + h / 6 * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]));
    const size = Math.hypot(next[0], next[1], next[2], next[3]);
    for (let i = 0; i < 4; i++) next[i] /= size;
    return next;
  }
  at(seconds: number, out = new Quaternion()): Quaternion {
    const list = seconds < 0 ? this.backward : this.forward, sign = seconds < 0 ? -1 : 1;
    const u = Math.abs(seconds) / STEP, k = Math.floor(u);
    while (list.length < k + 2) list.push(this.advance(list[list.length - 1], (list.length - 1) * STEP * sign, STEP * sign));
    const a = list[k], b = list[k + 1];
    return out.set(a[0], a[1], a[2], a[3]).slerp(new Quaternion(b[0], b[1], b[2], b[3]), u - k);
  }
}
