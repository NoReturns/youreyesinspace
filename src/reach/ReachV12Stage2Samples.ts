import type { Rng } from '../gen/SystemGenerator';
import type { ReachV12Stage2Encounter } from './ReachV12Stage2';

type Add = (x: number, y: number, z: number, size: number, weight: number,
  red: number, green: number, blue: number, channel: number) => void;
const tau = 2 * Math.PI;
const noise = (rng: Rng) => rng.next() + rng.next() + rng.next() - 1.5;

function ultravioletDisc(add: Add, rng: Rng): void {
  for (let i = 0; i < 5500; i++) {
    const r = Math.pow(rng.next(), 2.4) * 0.92;
    const a = 4.8 * r + rng.range(-0.48, 0.48) + (rng.next() < 0.28 ? Math.PI : 0);
    add(r * Math.cos(a), 0.74 * r * Math.sin(a), 0.29 * r * Math.sin(a) + 0.08 * noise(rng),
      rng.range(0.012, 0.041), rng.range(0.060, 0.28) * (1 - 0.55 * r),
      0.97, 0.69 + 0.20 * rng.next(), 0.53, -1);
  }
  // Disjoint star-forming segments with uneven pitch, radial extent and brightness.
  for (const [turn, from, to, width] of [
    [0.15, 0.58, 3.36, 0.10], [1.91, 0.96, 3.85, 0.15], [3.60, 0.78, 2.91, 0.19],
  ]) {
    for (let group = 0; group < 32; group++) {
      const r0 = rng.range(from, to);
      const a0 = turn + 1.71 * Math.log(r0 + 0.24) + 0.22 * Math.sin(r0 * 3.9 + turn);
      const brightness = rng.range(0.043, 0.31);
      const tint = rng.next();
      for (let i = 0; i < 106; i++) {
        const r = r0 + width * noise(rng);
        const a = a0 + 0.16 * noise(rng) + 0.15 * (r - r0);
        const x = r * Math.cos(a);
        const y = r * Math.sin(a);
        add(x, 0.77 * y + 0.12 * Math.sin(x * 2), 0.31 * y + 0.15 * noise(rng),
          rng.range(0.017, 0.052), brightness * rng.range(0.33, 1.15),
          0.31 + tint * 0.30, 0.86 - tint * 0.33, 1, 0.22 + 0.06 * r0);
      }
    }
  }
}

function compactDwarf(add: Add, rng: Rng): void {
  // M60 is an illustrative host anchored separately from the UCD.
  for (let i = 0; i < 7200; i++) {
    const r = Math.pow(rng.next(), 2.35) * 7.6;
    const a = rng.range(0, tau);
    const lat = rng.range(-1, 1);
    const plane = Math.sqrt(1 - lat * lat);
    add(-6.24 + r * Math.cos(a) * plane, 2.0 + 0.74 * r * Math.sin(a) * plane,
      -5.3 + 0.77 * r * lat, rng.range(0.055, 0.24),
      rng.range(0.035, 0.22) * Math.exp(-r * 0.31), 0.98, 0.77, 0.58, -1);
  }
  // The wide shot uses unresolved light. At close range it yields to a dense core and envelope.
  add(0, 0, 0, 0.24, 0.85, 1, 0.87, 0.67, -2);
  for (let i = 0; i < 9700; i++) {
    const r = (i < 6500 ? 0.057 : 0.109) * Math.pow(rng.next(), i < 6500 ? 1.8 : 0.59);
    const a = rng.range(0, tau);
    const lat = rng.range(-1, 1);
    const plane = Math.sqrt(1 - lat * lat);
    const x = r * Math.cos(a) * plane;
    const y = 0.69 * r * Math.sin(a) * plane;
    const tint = rng.next();
    add(0.92 * x - 0.39 * y, 0.39 * x + 0.92 * y, 0.83 * r * lat,
      rng.range(0.00045, 0.0028), rng.range(0.045, 0.25) * (1 - 4.8 * r),
      0.98, 0.72 + 0.22 * tint, 0.48 + 0.42 * tint, -1);
  }
}

function isolatedDwarf(add: Add, rng: Rng): void {
  for (let i = 0; i < 4700; i++) {
    const x = rng.range(-1.43, 1.46);
    const taper = Math.sqrt(Math.max(0, 1 - (x / 1.48) ** 2));
    const density = 0.50 + 0.16 * Math.cos(x * 4.2) + 0.26 * Math.exp(-((x - 0.64) ** 2) * 8);
    if (rng.next() > density) continue;
    const y = taper * (0.55 + 0.14 * Math.cos(x * 4.6)) * noise(rng);
    const jitter = noise(rng);
    const old = rng.next() < 0.79;
    add(x, y + 0.31 * x + 0.15 * Math.sin(3.2 * x), 0.41 * x + 0.62 * y + 0.38 * jitter,
      rng.range(0.0042, 0.019), rng.range(0.11, 0.65), old ? 1 : 0.71,
      old ? rng.range(0.54, 0.82) : 0.86, old ? 0.49 : 1, -1);
  }
  for (const [x, y, z] of [[-0.64, -0.16, -0.29], [0.32, 0.22, 0.08], [0.62, 0.33, 0.59], [1.13, 0.22, 0.38]]) {
    for (let i = 0; i < 230; i++) {
      add(x + 0.25 * noise(rng), y + 0.15 * noise(rng), z + 0.23 * noise(rng),
        rng.range(0.005, 0.024), rng.range(0.055, 0.44), 0.67, 0.82, 1, -1);
    }
  }
  for (let i = 0; i < 56; i++) {
    const x = rng.range(-1.32, 1.34);
    add(x, 0.34 * x + 0.41 * noise(rng), 0.44 * x + 0.29 * noise(rng),
      rng.range(0.016, 0.038), rng.range(0.25, 0.57), 1, 0.83, 0.65, -1);
  }
}

function hiddenSpiral(add: Add, rng: Rng): void {
  for (let i = 0; i < 4800; i++) {
    const r = Math.pow(rng.next(), 2.15) * 1.54;
    const a = rng.range(0, tau);
    add(r * Math.cos(a), 0.68 * r * Math.sin(a), 0.21 * r * Math.sin(a) + 0.11 * noise(rng),
      rng.range(0.014, 0.048), rng.range(0.055, 0.22) * (1 - 0.46 * r),
      1, 0.79, 0.49, -1);
  }
  for (let strand = 0; strand < 56; strand++) {
    const arm = strand % 3;
    const separation = arm * tau / 3;
    const width = rng.range(-0.18, 0.20);
    const outer = rng.range(1.45, 2.19);
    for (let i = 0; i < 166; i++) {
      const r = rng.range(0.14, outer);
      const a = separation + 2.44 * Math.log(r + 0.22) + width + 0.10 * Math.sin(7 * r + arm);
      const x = r * Math.cos(a);
      const y = r * Math.sin(a);
      const ridge = (0.40 + 0.60 * Math.pow(0.5 + 0.5 * Math.sin(24 * r + 2 * arm), 3));
      add(x, 0.72 * y + 0.09 * x, 0.24 * y + 0.09 * noise(rng),
        rng.range(0.020, 0.055), (1 - 0.33 * r) * ridge * rng.range(0.11, 0.39),
        rng.range(0.82, 1), rng.range(0.37, 0.76), rng.range(0.33, 0.57), 0.21 + r * 0.078);
    }
  }
  // Illustrative Milky Way foreground layer. Its depth is deliberately local
  // to the presentation frame, independent from the galaxy's emitting layer.
  for (let strand = 0; strand < 26; strand++) {
    const lane = rng.range(-0.42, 0.52);
    const lift = rng.range(-0.26, 0.28);
    for (let i = 0; i < 151; i++) {
      const x = rng.range(-3.8, 3.8);
      const bend = 0.36 * x + 0.20 * Math.sin(2.2 * x + lane);
      const structure = 0.49 + 0.51 * Math.pow(0.5 + 0.5 * Math.sin(2.9 * x + 14 * lane), 2);
      add(x, bend + lane + 0.16 * noise(rng), 4.2 + lift + 0.27 * noise(rng),
        rng.range(0.038, 0.085), rng.range(0.028, 0.105) * structure, 0.62, 0.43, 0.31, -2);
    }
  }
  for (let i = 0; i < 530; i++) {
    const x = rng.range(-3.85, 3.85);
    add(x, 0.35 * x + 1.29 * noise(rng), rng.range(3.65, 4.92),
      rng.range(0.0045, 0.025), rng.range(0.16, 0.57), 0.91, 0.82, 0.71, -3);
  }
}

export const reachV12Stage2Samples: Record<ReachV12Stage2Encounter, (add: Add, rng: Rng) => void> = {
  'ngc4625-uv': ultravioletDisc,
  'm60-ucd1': compactDwarf,
  'wlm-sparse': isolatedDwarf,
  'ic342-infrared': hiddenSpiral,
};
