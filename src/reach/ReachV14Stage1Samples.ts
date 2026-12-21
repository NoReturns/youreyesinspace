import type { Rng } from '../gen/SystemGenerator';
import type { ReachV14Stage1Encounter } from './ReachV14Stage1';

type Append = (x: number, y: number, depth: number, size: number, weight: number,
  red: number, green: number, blue: number, channel: number) => void;
type Position = readonly [x: number, y: number, z: number];
const turn = 2 * Math.PI;
const noise = (rng: Rng) => rng.next() + rng.next() + rng.next() - 1.5;

function galaxy(add: Append, rng: Rng, [x, y, z]: Position, radius: number, count: number, spiral = false): void {
  const tilt = rng.range(-0.9, 0.9);
  const aspect = rng.range(0.48, 0.90);
  const sinTilt = Math.sin(tilt);
  const cosTilt = Math.cos(tilt);
  for (let i = 0; i < count; i++) {
    const r = radius * Math.pow(rng.next(), spiral ? 1.25 : 2.15);
    const arm = spiral && r > 0.18 * radius && rng.next() < 0.76;
    const a = arm ? i % 2 * Math.PI + 5.8 * r / radius + noise(rng) * 0.8 : rng.range(0, turn);
    const u = r * Math.cos(a);
    const v = r * Math.sin(a) * aspect;
    const core = 1 - Math.min(1, r / (0.4 * radius));
    const light = rng.range(0.15, 0.61) * (0.56 + core * 0.44);
    add(x + u * cosTilt - v * sinTilt, y + u * sinTilt + v * cosTilt, z + noise(rng) * radius * 0.18,
      rng.range(0.005, 0.021), light, arm ? 0.64 : 1, arm ? 0.76 : 0.67 + 0.22 * core,
      arm ? 1 : 0.43 + 0.45 * core, -1);
  }
}

function bullet(add: Append, rng: Rng): void {
  const peaks: readonly Position[] = [[-0.87, 0.08, 0.02], [0.79, 0.15, -0.03]];
  for (const [i, peak] of peaks.entries()) {
    const [x, y, z] = peak;
    galaxy(add, rng, peak, i ? 0.16 : 0.12, 610);
    for (let j = 0; j < (i ? 50 : 34); j++) {
      const theta = rng.range(0, turn);
      const r = Math.sqrt(rng.next()) * rng.range(0.22, 0.67);
      galaxy(add, rng, [x + r * Math.cos(theta), y + 0.86 * r * Math.sin(theta), z + noise(rng) * 0.19],
        rng.range(0.026, 0.082), j % 5 === 0 ? 73 : 40, j % 3 === 0);
    }
    // Projected lensing mass contours around each optical concentration.
    for (let ring = 0; ring < 4; ring++) for (let j = 0; j < 265; j++) {
      const a = j * turn / 265 + noise(rng) * 0.009;
      const r = (0.19 + ring * 0.069) * (1 + 0.12 * Math.sin(2 * a + i) + 0.08 * Math.cos(3 * a));
      add(x + r * Math.cos(a), y + r * Math.sin(a) * (i ? 0.76 : 0.83),
        z + 0.15, rng.range(0.009, 0.016), rng.range(0.22, 0.59) * (1 - ring * 0.13),
        0.19, 0.76, 1, 1);
    }
  }
  // Upstream bow and downstream wake share a fixed X-ray projection.
  for (let j = 0; j < 6600; j++) {
    const t = rng.next();
    const a = rng.range(0, turn);
    const s = Math.sqrt(rng.next());
    const width = (0.12 + 0.28 * Math.sin(t * Math.PI * 0.78)) * s;
    const x = -0.62 + t * 1.22 + width * 0.41 * Math.cos(a);
    const y = -0.032 + 0.14 * Math.sin(t * 6.0) - 0.18 * t + width * Math.sin(a);
    const ribbon = 0.65 + 0.35 * Math.cos(y * 17 + x * 13);
    add(x, y, width * Math.cos(a) * 0.58 + 0.03, rng.range(0.011, 0.041),
      rng.range(0.044, 0.19) * (1 - t * 0.66) * ribbon, 1, rng.range(0.23, 0.45), 0.45, 0);
  }
  for (let j = 0; j < 1670; j++) {
    const a = rng.range(-1.47, 1.32);
    const s = noise(rng);
    add(-0.50 - 0.24 * Math.cos(a) + 0.09 * a * a + s * 0.035,
      0.045 + 0.31 * Math.sin(a) + s * 0.042, 0.09 + s * 0.083,
      rng.range(0.008, 0.023), rng.range(0.12, 0.52) * (1 - 0.35 * Math.abs(a)), 1, 0.51, 0.59, 0);
  }
}

// Authored topology. These positions and counts are illustrative and carry no survey identifiers.
const spine: readonly Position[] = [
  [-1.42, -0.46, 0.18], [-0.99, -0.31, 0.38], [-0.64, -0.08, 0.34], [-0.32, 0.04, 0.07],
  [0.04, 0.17, -0.11], [0.40, 0.27, -0.24], [0.77, 0.40, -0.40], [1.13, 0.58, -0.33],
  [1.46, 0.66, -0.50],
];
const branches: readonly (readonly Position[])[] = [
  [spine[2], [-0.82, 0.21, 0.13], [-0.93, 0.46, -0.21], [-1.16, 0.61, -0.55]],
  [spine[4], [0.05, -0.19, -0.10], [0.21, -0.38, 0.03], [0.64, -0.57, 0.20]],
  [spine[6], [0.90, 0.73, -0.50], [0.84, 0.96, -0.58]],
  [spine[7], [1.33, 0.47, -0.65], [1.50, 0.22, -0.53]],
];

function quipu(add: Append, rng: Rng): void {
  for (const [track, nodes] of [spine, ...branches].entries()) {
    for (const [index, node] of nodes.entries()) {
      if (track === 0 || index > 0) {
        const [x, y, z] = node;
        const spread = rng.range(0.065, 0.132);
        for (let galaxyIndex = 0; galaxyIndex < 41; galaxyIndex++) {
          const theta = rng.range(0, turn);
          const r = spread * rng.next() ** 1.55;
          const glow = 1 - 0.64 * r / spread;
          const warm = galaxyIndex % 4 !== 0;
          add(x + r * Math.cos(theta), y + r * Math.sin(theta), z + noise(rng) * spread,
            rng.range(0.009, 0.033), glow * rng.range(0.18, 0.75),
            warm ? 1 : 0.49, warm ? 0.78 : 0.72, warm ? 0.50 : 1, track === 0 ? -1 : 0);
        }
        add(x, y, z, 0.048, 0.69, 1, 0.88, 0.68, track === 0 ? -1 : 0);
      }
      if (index === 0) continue;
      const [sx, sy, sz] = nodes[index - 1];
      const [ex, ey, ez] = node;
      for (let i = 0; i < 184; i++) {
        const t = rng.next();
        const width = track === 0 ? 0.095 : 0.058;
        const knot = 0.43 + 0.57 * Math.pow(Math.cos(9 * t + index), 4);
        add(sx + t * (ex - sx) + noise(rng) * width, sy + t * (ey - sy) + noise(rng) * width,
          sz + t * (ez - sz) + noise(rng) * width,
          rng.range(0.008, 0.024), knot * rng.range(0.055, 0.40), 0.53, 0.73, 1, track === 0 ? -1 : 0);
      }
    }
  }
}

function voorwerp(add: Append, rng: Rng): void {
  // Dust silhouettes break up the inclined stellar disc of IC 2497.
  for (let i = 0; i < 5900; i++) {
    const r = 0.89 * Math.pow(rng.next(), 1.6);
    const a = rng.range(0, turn);
    const arm = Math.cos(2 * a - 8.4 * r + 0.29 * Math.sin(a * 3));
    const x = r * Math.cos(a);
    const y = 0.36 * r * Math.sin(a);
    const laneDistance = (y + 0.079 + 0.075 * Math.sin(x * 4)) / 0.056;
    const lane = Math.exp(-laneDistance * laneDistance);
    const brightness = (0.58 + 0.42 * arm) * (1 - 0.92 * lane);
    const core = 0.35 + 0.65 * Math.exp(-r * r / 0.034);
    add(-0.45 + 0.87 * x - 0.49 * y, 0.38 + 0.49 * x + 0.87 * y, -0.08 + noise(rng) * 0.085,
      rng.range(0.007, 0.025), rng.range(0.10, 0.49) * brightness,
      0.68 + core * 0.32, 0.69 + core * 0.13, 0.89 - core * 0.29, -1);
  }
  // A broken oxygen-emission field. The hole and northern knots leave visible negative space.
  for (let i = 0; i < 9600; i++) {
    const t = rng.next();
    const a = rng.range(0, turn);
    const u = Math.sqrt(rng.next()) * (0.64 + 0.36 * Math.sin(t * Math.PI));
    const edge = 0.82 + 0.18 * Math.sin(a * 5 + t * 8) + 0.17 * Math.cos(a * 3 - t * 6);
    const x = 0.25 + 0.55 * t + 0.42 * u * edge * Math.cos(a);
    const y = -0.14 - t * 0.55 + 0.38 * u * edge * Math.sin(a) + 0.12 * Math.sin(t * 8);
    const cavity = Math.hypot((x - 0.60 + 0.55 * (y + 0.39)) / 0.143, (y + 0.39) / 0.128);
    if (cavity < 0.91 + 0.18 * Math.sin(a * 5) && rng.next() < 0.97) continue;
    const filaments = 0.31 + 0.69 * Math.pow(0.5 + 0.5 * Math.cos(y * 27 + Math.sin(x * 14)), 2);
    add(x, y, 0.135 + 0.09 * Math.sin(x * 8) + noise(rng) * 0.16, rng.range(0.012, 0.035),
      filaments * rng.range(0.07, 0.27) * (1 - u * 0.47),
      rng.range(0.10, 0.32), 1, rng.range(0.31, 0.73), 0);
  }
  for (let i = 0; i < 490; i++) {
    const t = rng.next();
    add(0.17 + 0.28 * t + noise(rng) * 0.10, -0.15 - 0.025 * t + noise(rng) * 0.074,
      0.14 + noise(rng) * 0.10, rng.range(0.007, 0.018), rng.range(0.06, 0.26),
      0.98, 0.83, 0.46, 0);
  }
}

function contact(add: Append, rng: Rng): void {
  // The opaque Roche surface carries the silhouette. These samples are soft limb and wind light.
  for (const side of [-1, 1]) for (let i = 0; i < 2350; i++) {
    const y = rng.range(-1, 1);
    const a = rng.range(0, turn);
    const w = Math.sqrt(1 - y * y);
    const r = 0.40 + 0.19 * Math.pow(rng.next(), 2.6);
    add(side * 0.48 + r * w * Math.cos(a), r * y * 0.93, r * w * Math.sin(a),
      rng.range(0.007, 0.025), rng.range(0.019, 0.10) * (1.0 - (r - 0.40) / 0.20), 0.30, 0.58, 1, 0);
  }
}

export const reachV14Stage1Samples: Record<ReachV14Stage1Encounter, (add: Append, rng: Rng) => void> = {
  'bullet-cluster': bullet, 'quipu-survey': quipu, 'voorwerp-echo': voorwerp, 'vfts352-contact': contact,
};
