import type { Vector3 } from 'three';

/**
 * Float-safe animation clocks derived from the authoritative simulation epoch.
 *
 * The simulation keeps Julian time as a double. Shaders receive float32 uniforms, so an
 * absolute epoch (hours or seconds since J2000) loses its sub-minute resolution before a
 * shader can reduce it. Every helper here reduces the double-precision value on the CPU and
 * uploads only a small, bounded quantity. Nothing here stores state: each clock is a pure
 * function of simulation time, so primary and follower displays and restored journeys
 * derive identical values from the shared Julian date.
 *
 * Clock kinds
 * - cyclePhase: a strictly periodic term such as sin(rate * t). Reduced exactly modulo 2pi.
 * - ambientClock: non-periodic procedural noise evolution. The noise time wraps after a
 *   bounded period; near the end of each period the shader blends towards the noise of the
 *   next period so the wrap is continuous (see ambient.glsl in the shaders).
 * - beltEpoch: per-particle Kepler phases rebased to a deterministic epoch (see Belts).
 */

export const TAU = 2 * Math.PI;

/** Seconds of simulation time per hour, as used by the body shader clocks. */
export const HOUR_S = 3600;

/** Reduce `value` into [0, period). */
export function reduce(value: number, period: number): number {
  const r = value % period;
  return r < 0 ? r + period : r;
}

/** sin(rate * hours) phase, reduced in double precision to [0, 2pi). */
export function cyclePhase(hours: number, radiansPerHour: number): number {
  return reduce(hours * radiansPerHour, TAU);
}

/**
 * Ambient noise clocks in each material's own noise-time units. The rates are the
 * coefficients the shaders previously applied to hours since J2000.
 */
export const AMBIENT_RATE = {
  /** star.frag granulation and spots */
  star: 0.05,
  /** clouds.frag weather systems */
  clouds: 0.01,
  /** corona.frag streamers (shader applies x3 and x2) */
  corona: 0.01,
  /** gasgiant.frag zonal drift (storm spiral applies x2.5) */
  gas: 0.02,
  /** blackhole.frag disk turbulence */
  disk: 0.02,
} as const;

/** Periodic presentation terms, radians per simulation hour. */
export const CYCLE_RATE = {
  /** terrestrial.frag lava shimmer */
  lava: 0.7,
  /** beam.frag outward streaks */
  beam: 30,
  /** gasgiant.frag storm longitude drift; main.ts applies the same rate to the storm label */
  storm: 0.004,
} as const;

/**
 * Noise-time period and blend window. Eight units keep float32 spacing below 1e-6 noise
 * units (sub-frame at 1x for every material). A two-unit window is at least as slow as the
 * natural decorrelation of each noise field, so the hand-over never looks faster than the
 * field's own evolution at any simulation rate.
 */
export const AMBIENT_PERIOD = 8;
export const AMBIENT_WINDOW = 2;

/**
 * Seamless bounded noise clock. x = tau in [0, period), y = tau - period, z = blend weight
 * (0 outside the final window, rising smoothly to 1 at the wrap). Shaders evaluate their
 * noise at x and, while z > 0, also at y, and blend. At the wrap tau -> period the blended
 * value equals the noise at y -> 0, which is the noise at the next x = 0.
 */
export function ambientClock(hours: number, rate: number, out: Vector3,
  period = AMBIENT_PERIOD, window = AMBIENT_WINDOW): Vector3 {
  const tau = reduce(hours * rate, period);
  const u = (tau - (period - window)) / window;
  const s = u <= 0 ? 0 : u >= 1 ? 1 : u * u * u * (u * (u * 6 - 15) + 10);
  return out.set(tau, tau - period, s);
}

/**
 * BlackHolePass disk clock in simulation hours. The pass previously wrapped at 500 h with
 * no hand-over, and its turbulence term restarted every 50 h. The period stays 500 h; a
 * 100 h window spans two turbulence decorrelation lengths.
 */
export const DISK_PERIOD_H = 500;
export const DISK_WINDOW_H = 100;

/**
 * Belt phase epochs are a pure function of simulation time so every display picks the same
 * epoch. 2^20 s (about 12.1 days) keeps the relative clock below 0.07 s float spacing.
 */
export const BELT_EPOCH_S = 2 ** 20;
export function beltEpoch(tSeconds: number): number {
  return Math.floor(tSeconds / BELT_EPOCH_S) * BELT_EPOCH_S;
}

/**
 * Presentation frame interval used to classify very fast periodic sources. Production renders
 * at a nominal 30 FPS; a rotation faster than half that cannot be sampled without aliasing, so
 * it is shown as an envelope averaged over one full rotation instead (not an integral over one
 * actual 1/30 s exposure). Catalogue rotation periods are unchanged.
 */
export const PRESENTATION_EXPOSURE_S = 1 / 30;
export function spinNeedsIntegration(periodSeconds: number): boolean {
  return periodSeconds !== 0 && Math.abs(periodSeconds) < 2 * PRESENTATION_EXPOSURE_S;
}
