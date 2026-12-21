import type { Rng } from '../gen/SystemGenerator';
import { REACH_V14_TRANSIENT_SITES, type ReachV14Stage4Encounter } from './ReachV14Stage4';

type Append = (x: number, y: number, z: number, size: number, weight: number,
  red: number, green: number, blue: number, channel: number) => void;
type Position = readonly [number, number, number];
type Color = readonly [number, number, number];
const turn = Math.PI * 2;
const noise = (rng: Rng) => rng.next() + rng.next() + rng.next() - 1.5;

function spheroid(add: Append, rng: Rng, center: Position, scale: Position, color: Color,
  count: number, brightness: number, channel = -1, concentration = 1): void {
  for (let i = 0; i < count; i++) {
    const angle = rng.range(0, turn);
    const radius = rng.next() ** concentration;
    const weight = (1 - 0.68 * radius) * rng.range(0.09, 0.58) * brightness;
    add(center[0] + radius * Math.cos(angle) * scale[0], center[1] + radius * Math.sin(angle) * scale[1],
      center[2] + noise(rng) * scale[2], rng.range(0.006, 0.033), weight, ...color, channel);
  }
}

function pointSource(add: Append, center: Position, color: Color, channel: number,
  brightness = 1, exposure = 1): void {
  add(...center, 0.033 * exposure, 0.98 * brightness, ...color, channel);
  add(...center, 0.081 * exposure, 0.72 * brightness, ...color, channel);
  add(...center, 0.17 * exposure, 0.30 * brightness, ...color, channel);
}

// An unresolved source and its soft optical spill share exactly one point in space.
function transientPoint(add: Append, center: Position, color: Color, channel: number): void {
  add(...center, 0.014, 1.9, 1, 0.90, 0.83, channel);
  add(...center, 0.041, 1.44, ...color, channel);
  add(...center, 0.079, 0.92, ...color, channel);
  add(...center, 0.145, 0.49, ...color, channel + 2);
  add(...center, 0.265, 0.16, ...color, channel + 2);
  add(...center, 0.395, 0.046, ...color, channel + 2);
}

function merger(add: Append, rng: Rng): void {
  // Two optical bulges flank a dusty seam. These centers remain fixed throughout the spectral reveal.
  const south = [-0.24, -0.25, -0.10] as const;
  const north = [0.13, 0.34, 0.08] as const;
  spheroid(add, rng, south, [0.94, 0.64, 0.28], [0.85, 0.51, 0.32], 3150, 0.62);
  spheroid(add, rng, north, [0.71, 0.72, 0.28], [0.90, 0.66, 0.44], 3150, 0.65);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3200; i++) {
      const t = rng.next();
      const width = 0.09 + 0.19 * t;
      const x = side * (0.21 + 1.36 * t + 0.22 * Math.sin(t * 4.0));
      const y = side * (0.17 + 0.79 * Math.sin(t * 2.7)) - 0.51 * t;
      add(x + noise(rng) * width, y + noise(rng) * width, noise(rng) * 0.26 + side * t * 0.31,
        rng.range(0.008, 0.047), rng.range(0.12, 0.53) * (1 - 0.54 * t),
        0.95, 0.61, 0.39, -1);
    }
  }
  for (let i = 0; i < 3300; i++) {
    const a = rng.range(0, turn);
    const r = 0.35 + 0.96 * rng.next();
    const filament = 0.17 + 0.83 * Math.sin(4 * a + r * 11) ** 4;
    add(1.03 * r * Math.cos(a), 0.75 * r * Math.sin(a) - 0.06, noise(rng) * 0.68,
      rng.range(0.016, 0.058), filament * rng.range(0.055, 0.27), 0.56, 0.43, 0.94, 2);
  }
  pointSource(add, south, [0.71, 0.89, 1.00], 0);
  pointSource(add, north, [1.00, 0.78, 0.51], 1, 0.86);
  spheroid(add, rng, south, [0.16, 0.14, 0.14], [0.40, 0.63, 0.97], 260, 0.56, 0);
  spheroid(add, rng, north, [0.14, 0.13, 0.13], [0.92, 0.58, 0.39], 230, 0.47, 1);
}

function flares(add: Append, rng: Rng): void {
  // The host is offset from the transient. Both transient channels share one optical position.
  spheroid(add, rng, [0.77, -0.25, -0.06], [0.63, 0.35, 0.28], [0.47, 0.60, 0.74], 4300, 0.54, -1, 1.15);
  const site = REACH_V14_TRANSIENT_SITES['at2022tsd-flares'];
  transientPoint(add, site, [0.24, 0.56, 1.00], 0);
  transientPoint(add, site, [1.00, 0.65, 0.49], 1);
  add(...site, 0.012, 0.17, 0.55, 0.64, 0.98, -2);
}

function kilonova(add: Append, rng: Rng): void {
  const host = [0.48, -0.14, -0.10] as const;
  spheroid(add, rng, host, [0.82, 0.61, 0.35], [0.94, 0.73, 0.53], 6100, 0.68, -1, 1.33);
  // Broad, low-contrast folds suggest the observed shell structure of NGC 4993.
  for (let i = 0; i < 2250; i++) {
    const a = rng.range(-1.75, 1.42) + (i % 2) * Math.PI;
    const r = (i % 3 === 0 ? 0.75 : 0.94) + noise(rng) * 0.097;
    add(host[0] + r * Math.cos(a), host[1] + r * Math.sin(a) * 0.70, -0.14 + noise(rng) * 0.37,
      rng.range(0.006, 0.028), rng.range(0.045, 0.16), 0.79, 0.63, 0.55, -1);
  }
  const site = REACH_V14_TRANSIENT_SITES['gw170817-kilonova'];
  transientPoint(add, site, [0.22, 0.51, 1.00], 0);
  transientPoint(add, site, [1.00, 0.15, 0.045], 1);
}

function warp(add: Append, rng: Rng): void {
  const midplane = (x: number) => 0.038 * x + 0.084 * x * x * x;
  for (let i = 0; i < 9250; i++) {
    const r = 1.49 * rng.next() ** 0.71;
    const a = rng.range(0, turn);
    const x = r * Math.cos(a);
    const z = r * Math.sin(a) * 0.44;
    const knot = 0.45 + 0.55 * Math.sin(x * 18 + z * 2.8) ** 4;
    add(x, midplane(x) + z * 0.075 + noise(rng) * (0.026 + r * 0.020), z,
      rng.range(0.006, 0.032), rng.range(0.20, 0.61) * knot * (1 - r / 2.25),
      0.86 + 0.14 * knot, 0.63 + 0.22 * knot, 0.47 + 0.38 * knot, -1);
  }
  for (let i = 0; i < 5200; i++) {
    const a = rng.range(0, turn);
    const r = rng.range(0.34, 1.76);
    const x = r * Math.cos(a);
    const z = r * Math.sin(a) * 0.52;
    const easternFan = Math.max(0, x) * 0.18;
    const west = Math.exp(-((x + 1.16) ** 2) / 0.08);
    add(x, 1.27 * midplane(x) - easternFan + z * 0.19 + noise(rng) * (0.09 + easternFan), z - 0.08,
      rng.range(0.012, 0.043), rng.range(0.035, 0.23) * (0.51 + 0.49 * west), 0.24, 0.70, 0.98, 0);
  }
}

function tidalDwarfs(add: Append, rng: Rng): void {
  spheroid(add, rng, [-0.22, 0.07, -0.20], [0.50, 0.33, 0.22], [0.92, 0.71, 0.47], 2700, 0.86, -1, 1.4);
  spheroid(add, rng, [-0.70, -0.13, 0.08], [0.29, 0.11, 0.16], [0.80, 0.43, 0.31], 1020, 0.68);
  const condensations = [
    [0.89, 0.65, 0.28, 0.26], [1.29, 0.57, 0.44, 0.15], [0.73, 0.92, 0.38, 0.12],
    [0.51, -0.65, -0.37, 0.24], [-0.12, -0.78, -0.43, 0.14], [1.10, -0.42, -0.15, 0.12],
    [1.42, 0.26, -0.30, 0.10],
  ] as const;
  for (const [i, [x, y, z, radius]] of condensations.entries()) {
    const channel = y > 0 ? 1 : 2;
    spheroid(add, rng, [x, y, z], [radius, radius * 0.73, radius],
      [0.62, 0.82, 1], i === 0 || i === 3 ? 860 : 300, 1.10, channel, 0.95);
    for (let j = 0; j < 280; j++) {
      const t = rng.next();
      const direction = i % 2 === 0 ? -1 : 1;
      add(x + direction * t * 0.41 + noise(rng) * radius, y - 0.19 * t + noise(rng) * radius,
        z - 0.21 * t + noise(rng) * radius, rng.range(0.015, 0.061), rng.range(0.05, 0.20),
        0.22, 0.67, 0.81, 0);
    }
  }
}

function diffuseGalaxy(add: Append, rng: Rng): void {
  // Shallow surface brightness with no bright central bulge.
  for (let i = 0; i < 12400; i++) {
    const a = rng.range(0, turn);
    const r = rng.next() ** 0.58;
    const x = 1.43 * r * Math.cos(a);
    const y = 0.90 * r * Math.sin(a);
    add(0.96 * x - 0.28 * y, 0.28 * x + 0.96 * y, noise(rng) * 0.53,
      rng.range(0.006, 0.040), rng.range(0.11, 0.40) * (1 - r) ** 0.86,
      0.65, 0.61, 0.74, -1);
  }
  const clusters: ReadonlyArray<readonly [number, number, number, number]> = [
    [-0.91, -0.35, 0.20, 0.055], [-0.64, 0.30, -0.13, 0.046], [-0.30, 0.52, 0.11, 0.060],
    [-0.31, -0.48, 0.30, 0.047], [-0.08, 0.12, 0.25, 0.050], [0.31, 0.39, -0.22, 0.046],
    [0.35, -0.28, 0.24, 0.064], [0.63, -0.07, -0.29, 0.041], [0.81, 0.43, 0.18, 0.053],
    [1.04, 0.05, -0.09, 0.038],
  ];
  for (const [x, y, z, r] of clusters) {
    spheroid(add, rng, [x, y, z], [r, r * 0.87, r], [0.97, 0.81, 0.62], 205, 1.05, 0, 1.2);
    add(x, y, z, 0.040, 0.63, 1, 0.84, 0.65, 0);
  }
}

export const reachV14Stage4Samples: Record<ReachV14Stage4Encounter, (add: Append, rng: Rng) => void> = {
  'ngc6240-nuclei': merger, 'at2022tsd-flares': flares, 'gw170817-kilonova': kilonova,
  'ugc3697-warp': warp, 'ngc5291-debris': tidalDwarfs, 'ngc1052df2-clusters': diffuseGalaxy,
};
