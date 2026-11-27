import type { Rng } from '../gen/SystemGenerator';
import type { ReachV12Encounter } from './ReachV12Stage1';

type Add = (x: number, y: number, z: number, size: number, weight: number,
  red: number, green: number, blue: number, channel: number) => void;
const tau = 2 * Math.PI;
const noise = (rng: Rng) => rng.next() + rng.next() + rng.next() - 1.5;

function ionizationCone(add: Add, rng: Rng): void {
  // Warm, inclined stellar disk with a broken dark lane across the nucleus.
  for (let i = 0; i < 6500; i++) {
    const a = rng.range(0, tau);
    const r = 2.4 * Math.pow(rng.next(), 1.65);
    const x = r * Math.cos(a);
    const y = r * Math.sin(a) * 0.22 + 0.16 * x;
    const z = r * Math.sin(a) * 0.70 + noise(rng) * 0.082;
    const throughLane = Math.abs(y - 0.12 * Math.sin(x * 2)) < 0.09 && z < 0.13;
    const weight = rng.range(0.026, 0.124) * (1 - 0.36 * r) * (throughLane ? 0.14 : 1);
    add(x, y, z, rng.range(0.012, 0.043), weight, 0.90, 0.55, 0.34, -1);
  }
  for (const side of [1, -1]) {
    const count = side === 1 ? 42 : 16;
    for (let strand = 0; strand < count; strand++) {
      const a = rng.range(0, tau);
      const length = rng.range(side === 1 ? 0.58 : 0.26, side === 1 ? 1.37 : 0.80);
      const flare = rng.range(0.21, 0.47);
      for (let i = 0; i < 150; i++) {
        const s = Math.pow(rng.next(), 0.81);
        const phi = a + 0.13 * Math.sin(8 * s + a);
        const width = 0.010 + 0.023 * s;
        const lateral = flare * s * length * Math.cos(phi);
        const axial = side * (0.04 + s * length);
        const knots = 0.47 + 0.53 * Math.pow(0.5 + 0.5 * Math.sin(27 * s + 5 * a), 3);
        add(0.51 * axial + lateral + width * noise(rng),
          0.86 * axial - 0.44 * lateral + width * noise(rng),
          0.22 * axial + flare * s * length * Math.sin(phi) + width * noise(rng),
          rng.range(0.009, 0.026), knots * (1 - 0.51 * s) * (side === 1 ? 0.39 : 0.19),
          rng.range(0.25, 0.53), rng.range(0.74, 0.96), 0.93, -1);
      }
    }
  }
  for (let i = 0; i < 350; i++) {
    add(0.09 * noise(rng), 0.05 * noise(rng), 0.07 * noise(rng),
      rng.range(0.007, 0.018), rng.range(0.08, 0.24), 1.0, 0.85, 0.59, -1);
  }
}

function hydrogenBridge(add: Add, rng: Rng): void {
  for (const side of [-1, 1]) {
    for (let i = 0; i < (side === -1 ? 3800 : 2300); i++) {
      const r = Math.pow(rng.next(), 1.7) * (side === -1 ? 0.29 : 0.19);
      const a = rng.range(0, tau);
      const x = r * Math.cos(a);
      const y = r * Math.sin(a) * 0.52 + 0.38 * side * x;
      add(side * 0.56 + x, side * 0.08 + y, side * 0.27 + r * Math.sin(a) * 0.52 + noise(rng) * 0.06,
        rng.range(0.006, 0.026), rng.range(0.12, 0.45), 0.99, rng.range(0.63, 0.90), 0.55, -1);
    }
  }
  // Thin, continuous intergalactic component. Channel is the reveal time.
  for (let strand = 0; strand < 34; strand++) {
    const offset = rng.range(-0.10, 0.10);
    const bend = rng.range(-0.11, 0.13);
    for (let i = 0; i < 140; i++) {
      const s = rng.next();
      const belly = Math.sin(Math.PI * s);
      const y = -0.065 + 0.15 * s + belly * (offset + 0.036 * Math.sin(11 * s + strand));
      add(-0.59 + s * 1.18, y + 0.017 * noise(rng), -0.27 + 0.54 * s + belly * bend,
        rng.range(0.011, 0.035), rng.range(0.085, 0.28), 0.22, rng.range(0.64, 0.91), 1,
        0.15 + s * 0.16);
    }
  }
  // The southwest tail is longer and clumpier. Render its outline and a few
  // diffuse companion streams without loading a separate cloud per branch.
  for (let strand = 0; strand < 30; strand++) {
    const width = rng.range(-0.31, 0.31);
    const length = rng.range(0.55, 1);
    for (let i = 0; i < 200; i++) {
      const s = rng.next() * length;
      const knots = 0.28 + 0.72 * Math.pow(0.5 + 0.5 * Math.sin(30 * s + 4 * width), 2);
      add(-0.56 - 3.62 * s, -0.08 - 1.29 * s + 0.35 * Math.sin(tau * s) + width * s,
        -0.29 - 1.08 * s + 0.52 * Math.sin(4 * s) + noise(rng) * (0.05 + 0.26 * s),
        rng.range(0.020, 0.055), knots * rng.range(0.13, 0.37) * (1 - 0.41 * s),
        rng.range(0.34, 0.58), rng.range(0.40, 0.71), 1, 0.46 + s * 0.31);
    }
  }
}

function recurrentNova(add: Add, rng: Rng): void {
  for (let i = 0; i < 7400; i++) {
    const a = rng.range(0, tau);
    const z = rng.range(-0.64, 0.64);
    const bend = 1 + 0.10 * Math.sin(a * 3 + z * 11) + 0.05 * Math.cos(a * 11 - z * 10);
    const r = (bend + 0.055 * noise(rng)) * Math.sqrt(1 - (z / 0.75) ** 2);
    const x = r * Math.cos(a);
    const y = r * Math.sin(a) * 0.65;
    const limb = (0.29 + 0.71 * (0.5 + 0.5 * Math.sin(3 * a + 1.1))) * (1 - 0.74 * Math.abs(z));
    add(0.86 * x - 0.5 * y, 0.5 * x + 0.86 * y, z,
      rng.range(0.012, 0.031), rng.range(0.06, 0.34) * limb, 0.93, rng.range(0.32, 0.63), 0.44, -1);
  }
  for (let i = 0; i < 1800; i++) {
    const x = rng.range(-2.1, 2.1);
    const y = rng.range(-1.35, 1.35);
    add(x, y, rng.range(-1.6, 0.8), rng.range(0.002, 0.010), rng.range(0.13, 0.40),
      0.88, 0.92, 1, -1);
  }
  add(0.04, 0.035, 0.08, 0.012, 0.55, 0.78, 0.89, 1, -1);
  for (let i = 0; i < 160; i++) {
    add(0.04 + 0.011 * noise(rng), 0.035 + 0.011 * noise(rng), 0.08 + 0.014 * noise(rng),
      rng.range(0.024, 0.053), rng.range(0.035, 0.099), 0.83, 0.91, 1, 0);
  }
}

function superbubble(add: Add, rng: Rng): void {
  // A shallow back wall, with its emission strongest near the edges.
  for (let i = 0; i < 5300; i++) {
    const a = rng.range(0, tau);
    const r = Math.sqrt(rng.next());
    const z = -0.66 * Math.sqrt(Math.max(0, 1 - r * r)) + 0.052 * noise(rng);
    const wisps = 0.20 + 0.80 * Math.pow(0.5 + 0.5 * Math.sin(19 * a + 23 * r + 2 * Math.sin(5 * a)), 3);
    add(r * Math.cos(a) * 0.88, r * Math.sin(a) * 0.74, z,
      rng.range(0.012, 0.032), (0.012 + 0.16 * r ** 4) * wisps, 0.31, 0.57, 0.93, -1);
  }
  // Overlapping, irregular arcs on the near and far rim. Leave a broken
  // quadrant so the end of the camera move opens onto the surrounding cloud.
  for (let strand = 0; strand < 48; strand++) {
    const start = rng.range(0.30, 5.75);
    const sweep = rng.range(0.31, 2.30);
    const lift = rng.range(-0.23, 0.48);
    const spread = rng.range(-0.18, 0.20);
    for (let i = 0; i < 184; i++) {
      const s = rng.next();
      const a = start + (s - 0.4) * sweep;
      if (Math.cos(a - 0.31) > 0.92 && lift > 0.16) continue;
      const jitter = 0.027 * noise(rng);
      const r = 1 + spread + 0.10 * Math.sin(3 * a + 0.6)
        + 0.060 * Math.sin(9 * a + 3 * lift) + 0.035 * Math.sin(25 * a + strand) + jitter;
      const p = 0.25 + 0.75 * Math.sin(Math.PI * s) ** 2;
      const warm = lift > 0.04;
      add(r * Math.cos(a) * 0.95 + 0.10 * Math.sin(a * 2),
        r * Math.sin(a) * 0.70 + jitter, lift + 0.22 * Math.sin(a + 2 * spread) + 0.07 * noise(rng),
        rng.range(0.012, 0.040), rng.range(0.035, 0.20) * p,
        warm ? 0.79 : 0.46, warm ? 0.49 : 0.67, warm ? 0.36 : 0.96, -1);
    }
  }
  for (let i = 0; i < 2100; i++) {
    const a = rng.range(0.6, 5.87);
    const r = rng.range(1.08, 1.65);
    add(r * Math.cos(a), 0.74 * r * Math.sin(a), rng.range(-0.52, 0.13),
      rng.range(0.022, 0.053), rng.range(0.007, 0.027), 0.60, 0.36, 0.27, -1);
  }
  for (let i = 0; i < 265; i++) {
    add(-0.18 + 0.57 * noise(rng), 0.16 + 0.47 * noise(rng), rng.range(-0.27, 0.17),
      rng.range(0.002, 0.018), rng.range(0.13, 0.68), 0.67, 0.81, 1, -1);
  }
  for (const [x, y, z, size] of [
    [-0.24, 0.14, 0.20, 0.032], [-0.12, 0.21, 0.08, 0.028],
    [0.06, 0.03, 0, 0.024], [-0.29, 0.05, -0.11, 0.022],
    [0.21, 0.13, -0.20, 0.020], [-0.10, -0.13, 0.11, 0.019],
  ]) add(x, y, z, size, 0.77, 0.75, 0.86, 1, -1);
}

export const reachV12Stage1Samples: Record<ReachV12Encounter, (add: Add, rng: Rng) => void> = {
  'm77-cone': ionizationCone,
  'virgo-hydrogen': hydrogenBridge,
  'm31-recurrent-nova': recurrentNova,
  'n44-superbubble': superbubble,
};
