import type { Rng } from '../gen/SystemGenerator';
import type { ReachV13Stage1Encounter } from './ReachV13Stage1';

type Append = (x: number, y: number, depth: number, size: number, weight: number,
  red: number, green: number, blue: number, channel: number) => void;

const turn = 2 * Math.PI;
const gaussian = (rng: Rng) => (rng.next() + rng.next() + rng.next() - 1.5) * 1.6;

function ngc247(add: Append, rng: Rng): void {
  // The named underdensity lies in one half of the disc. Sample it as a sparse population
  // with a corrugated boundary and an older, redder diffuse component.
  for (let i = 0; i < 21000; i++) {
    const angle = rng.range(0, turn);
    const radius = Math.sqrt(rng.next()) * 1.16;
    const dx = Math.cos(angle) * radius;
    const dy = Math.sin(angle) * radius;
    const localX = dx - 0.61;
    const localY = dy - 0.035;
    const cavityAngle = Math.atan2(localY, localX);
    const rim = 1 + 0.08 * Math.cos(3 * cavityAngle) + 0.07 * Math.sin(6 * cavityAngle);
    const cavity = Math.hypot(localX / 0.35, localY / 0.36) / rim;
    const inside = cavity < 1.0;
    if (inside && rng.next() < 0.91) continue;
    const y = dy * 0.54;
    const arm = 0.52 + 0.48 * Math.cos(2 * angle - radius * 11 + 0.32 * Math.sin(angle * 5));
    const fade = Math.max(0, 1 - (radius / 1.2) ** 2);
    const core = Math.exp(-radius * radius / 0.028);
    const young = !inside && rng.next() < arm * 0.42;
    const bright = !inside && cavity > 1 && cavity < 1.17;
    const orientation = 0.33;
    add(dx * Math.cos(orientation) - y * Math.sin(orientation),
      dx * Math.sin(orientation) + y * Math.cos(orientation),
      dy * 0.44 + gaussian(rng) * (0.028 + 0.09 * core),
      rng.range(0.006, young ? 0.020 : 0.030),
      (inside ? 0.22 : 1) * (0.10 + 0.19 * fade + 0.20 * core + 0.08 * Number(bright))
        * rng.range(0.35, 1.0),
      young ? 0.58 : 1, young ? 0.78 : 0.66, young ? 1 : 0.42, -1);
  }
}

function e0102(add: Append, rng: Rng): void {
  for (let filament = 0; filament < 31; filament++) {
    const theta = rng.range(0, turn);
    const span = rng.range(0.12, 0.66);
    const shell = rng.range(0.67, 1.06);
    const depth = rng.range(-0.37, 0.37);
    for (let i = 0; i < 250; i++) {
      const t = rng.next();
      const a = theta + t * span;
      const r = shell + 0.045 * Math.sin(9 * t + theta) + gaussian(rng) * 0.021;
      const contrast = (0.52 + 0.48 * Math.sin(Math.PI * t)) * rng.range(0.12, 0.48);
      add(-0.035 + r * Math.cos(a), 0.11 + r * Math.sin(a) * 0.88,
        depth + 0.24 * Math.sin(a) + gaussian(rng) * 0.05, rng.range(0.005, 0.025),
        contrast, 0.99, rng.range(0.34, 0.74), rng.range(0.13, 0.37), 0);
    }
  }
  // Several X-ray ionization layers inside the faint outer shock. Their spacing
  // and thickness are authored to keep them distinct from the fragmented optical arcs.
  for (let i = 0; i < 11700; i++) {
    const a = rng.range(0, turn);
    const layer = i % 3;
    const r = [0.53, 0.70, 0.96][layer] + 0.045 * Math.cos(3 * a) + gaussian(rng) * 0.086;
    const azimuth = 0.53 + 0.29 * Math.cos(2 * a - 0.83) + 0.18 * Math.sin(7 * a);
    add(0.07 + r * Math.cos(a), 0.13 + r * Math.sin(a) * 0.85,
      0.19 * Math.sin(a) + gaussian(rng) * (layer === 2 ? 0.18 : 0.10),
      rng.range(0.011, 0.049), rng.range(0.10, 0.38) * azimuth * (layer === 2 ? 0.43 : 1),
      layer === 2 ? 0.37 : 0.11, layer === 0 ? 0.68 : 0.60, 1, 1);
  }
}

function snr0540(add: Append, rng: Rng): void {
  // Concentrate the view on the wind-powered inner complex and one brighter
  // polar feature. The outer remnant remains much fainter at the same exposure.
  for (let i = 0; i < 7400; i++) {
    const a = rng.range(0, turn);
    const r = rng.range(0.15, 0.32) + gaussian(rng) * 0.057;
    const x = r * Math.cos(a);
    const y = r * Math.sin(a) * 0.51;
    const wedge = 0.40 + 0.60 * (0.50 + 0.50 * Math.cos(a - 0.61)) ** 2;
    add(x * 0.83 - y * 0.56, 0.08 + x * 0.56 + y * 0.83,
      r * Math.sin(a) * 0.75 + gaussian(rng) * 0.034, rng.range(0.005, 0.027),
      rng.range(0.09, 0.44) * wedge, 0.27 + 0.32 * wedge, 0.53 + 0.30 * wedge, 1, -1);
  }
  for (const side of [1, -1]) {
    for (let i = 0; i < 1550; i++) {
      const t = rng.next();
      const length = side > 0 ? 0.64 : 0.29;
      const width = 0.020 + t * 0.033;
      const y = t * length * side;
      add(-y * 0.66 + 0.08 * Math.sin(t * 3.7) + gaussian(rng) * width,
        0.08 + y + gaussian(rng) * width, -y * 0.38 + gaussian(rng) * width,
        rng.range(0.008, 0.031), rng.range(0.06, 0.30) * (1 - 0.7 * t),
        0.57, 0.62, 1, -1);
    }
  }
  for (let i = 0; i < 4400; i++) {
    const a = rng.range(0, turn);
    const r = rng.range(0.68, 1) + gaussian(rng) * 0.11;
    const segment = 0.24 + 0.76 * Math.max(0, Math.cos(a * 3 + 1.1)) ** 2;
    add(r * Math.cos(a) * 0.92 - 0.08, 0.05 + r * Math.sin(a) * 0.78,
      gaussian(rng) * 0.41, rng.range(0.011, 0.035), rng.range(0.025, 0.19) * segment,
      0.64, 0.18, 0.37, -1);
  }
  add(0, 0.08, 0, 0.023, 1.2, 0.71, 0.87, 1, -1);
}

function ngc185(add: Append, rng: Rng): void {
  for (let i = 0; i < 19100; i++) {
    const angle = rng.range(0, turn);
    const radius = i < 10800 ? Math.pow(rng.next(), 1.48) * 0.27 : Math.sqrt(rng.next()) * 1.08;
    const x = radius * Math.cos(angle);
    const y = radius * Math.sin(angle) * 0.69;
    const depth = gaussian(rng) * (0.027 + 0.41 * radius);
    const core = radius < 0.18;
    add(x - 0.18 * y, y + 0.19 * x, depth,
      rng.range(0.0015, core ? 0.012 : 0.029), rng.range(0.075, core ? 0.32 : 0.21),
      0.96, rng.range(0.62, 0.87), rng.range(0.43, 0.70), 0);
  }
}

function fornax5(add: Append, rng: Rng): void {
  // Fornax 5 is offset northeast of the dwarf's centre on the sky. A sparse
  // sample establishes the host, and the narrow close-up resolves its cluster.
  for (let i = 0; i < 10500; i++) {
    const a = rng.range(0, turn);
    const r = rng.next() ** 0.87;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r * 0.62;
    add(-0.78 + 0.78 * x + 0.11 * y, -0.70 + 0.78 * y + 0.20 * x,
      -0.21 + gaussian(rng) * 0.40 * r, rng.range(0.004, 0.018), rng.range(0.028, 0.25) * (1.15 - r),
      rng.range(0.76, 1), rng.range(0.57, 0.78), rng.range(0.43, 0.70), 0);
  }
  for (let i = 0; i < 4000; i++) {
    const a = rng.range(0, turn);
    const cosInclination = rng.range(-1, 1);
    const sinInclination = Math.sqrt(1 - cosInclination ** 2);
    const r = rng.next() ** 2.5 * 0.027 + 0.0005;
    const giant = rng.next() < 0.11;
    add(Math.cos(a) * r * sinInclination, 0.006 + Math.sin(a) * r * sinInclination * 0.94,
      r * cosInclination, rng.range(0.00015, giant ? 0.00067 : 0.00037),
      rng.range(0.10, giant ? 0.82 : 0.52), giant ? 1 : 0.74, giant ? 0.65 : 0.80,
      giant ? 0.36 : 1, -1);
  }
  // The distant, unresolved cluster hands off to the stars during the zoom.
  add(0, 0.006, 0, 0.022, 0.75, 0.94, 0.83, 0.67, 1);
}

export const reachV13Stage1Samples: Record<ReachV13Stage1Encounter, (add: Append, rng: Rng) => void> = {
  'ngc247-void': ngc247, 'e0102-bands': e0102, 'snr0540-wind': snr0540,
  'ngc185-dust': ngc185, 'fornax5-nested': fornax5,
};
