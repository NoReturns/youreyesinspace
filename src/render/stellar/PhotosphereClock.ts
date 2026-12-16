import type { Vector3, Vector4 } from 'three';
import type { PhotospherePresentation } from './PhotosphereProfile';

/**
 * Photosphere presentation clock. Every uniform is a pure function of the presentation time in seconds, reduced in
 * double precision on the CPU, so a frame depends only on the time it shows: not on frame history, frame rate or the
 * wall clock, and every panorama slice computes the same values. Uploaded values stay bounded however long the
 * observation runs.
 *
 * Flow advection uses two staggered phases. Each phase carries its own copy of the plasma field along the flow for one
 * cycle and is replaced (with a new seed) at the instant its weight is zero; the other phase is then at full weight.
 * The shader blends the two with a variance-preserving weight, so contrast does not pulse at the hand-over.
 */
export interface PhotosphereClockState {
  /** displacement A, displacement B (radians at unit flow), weight A, weight B */
  flow: Vector4;
  seedA: Vector3;
  seedB: Vector3;
  /** offset of the flow field in noise space: re-shapes the flow without moving the visible field */
  velocityOffset: Vector3;
  /** cos/sin of the region morph, cos/sin of the granule morph */
  morph: Vector4;
}

const TAU = 2 * Math.PI;
const frac = (x: number) => x - Math.floor(x);

/** Integer hash to [0, 1). Stable across engines (32-bit integer arithmetic only). */
export function hash01(n: number, salt: number): number {
  let h = Math.imul((n | 0) ^ Math.imul(salt, 0x27d4eb2d), 0x9e3779b1);
  h ^= h >>> 15; h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** Noise-space seed of advection cycle k. Seeds stay below 200 so float32 noise coordinates keep their precision. */
function cycleSeed(k: number, phase: number, out: Vector3): Vector3 {
  return out.set(hash01(k, 11 + phase) * 190 - 95, hash01(k, 23 + phase) * 190 - 95, hash01(k, 37 + phase) * 190 - 95);
}

/** Angle of a periodic morph, reduced exactly to [0, 2pi). */
function angle(seconds: number, period: number): number {
  return TAU * frac(seconds / period);
}

export function photosphereClock(seconds: number, p: PhotospherePresentation, out: PhotosphereClockState): PhotosphereClockState {
  const cycles = seconds / p.flowPeriodS;
  const phaseA = frac(cycles), phaseB = frac(cycles + 0.5);
  const weight = (x: number) => 1 - Math.abs(2 * x - 1);
  out.flow.set((phaseA - 0.5) * p.flowLength, (phaseB - 0.5) * p.flowLength, weight(phaseA), weight(phaseB));
  cycleSeed(Math.floor(cycles), 0, out.seedA);
  cycleSeed(Math.floor(cycles + 0.5), 1, out.seedB);
  // The flow field orbits in noise space on two incommensurate loops; its pattern re-shapes, nothing scrolls.
  const a = angle(seconds, p.turbulencePeriodS), b = angle(seconds, p.turbulencePeriodS * 1.618);
  out.velocityOffset.set(0.55 * Math.cos(a), 0.55 * Math.sin(a), 0.4 * Math.sin(b));
  const r = angle(seconds, p.regionPeriodS), g = angle(seconds, p.granulePeriodS);
  out.morph.set(Math.cos(r), Math.sin(r), Math.cos(g), Math.sin(g));
  return out;
}
