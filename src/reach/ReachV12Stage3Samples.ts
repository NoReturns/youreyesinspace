import type { Rng } from '../gen/SystemGenerator';
import type { ReachV12Stage3Encounter } from './ReachV12Stage3';

type Add = (x: number, y: number, z: number, size: number, weight: number,
  red: number, green: number, blue: number, channel: number) => void;
const tau = 2 * Math.PI;
const noise = (rng: Rng) => rng.next() + rng.next() + rng.next() - 1.5;

function barnard(add: Add, rng: Rng): void {
  for (let i = 0; i < 6900; i++) {
    const x = rng.range(-1.50, 1.52);
    const width = Math.sqrt(Math.max(0, 1 - (x / 1.56) ** 2));
    const y = width * noise(rng) * (0.56 + 0.31 * Math.cos(2.6 * x)) + 0.14 * x;
    const lane = 0.10 + 0.21 * Math.sin(3.4 * x) - 0.24 * x;
    const mottling = Math.exp(-10 * Math.abs(y - lane)) * (0.57 + 0.42 * Math.cos(8 * x));
    if (rng.next() < 0.87 * mottling) continue;
    const warm = rng.next() < 0.68;
    add(x, y, 0.18 * x + 0.32 * y + 0.39 * noise(rng),
      rng.range(0.004, 0.025), rng.range(0.055, 0.27) * (0.9 - 0.20 * Math.abs(x)),
      warm ? 1 : 0.58, warm ? 0.73 : 0.78, warm ? 0.52 : 1, -1);
  }
  // Uneven associations with local gas arcs and depth. The sources represent the
  // patchiness of the galaxy rather than a reconstruction of each nebula.
  for (const [cx, cy, dz, r, strength] of [
    [-0.81, 0.34, 0.30, 0.30, 1], [0.64, 0.16, 0.22, 0.37, 1.1],
    [0.36, -0.40, -0.17, 0.25, 0.74], [1.19, 0.32, -0.13, 0.16, 0.61],
    [-0.28, -0.44, 0.26, 0.20, 0.66],
  ]) {
    for (let i = 0; i < 1550; i++) {
      const a = rng.range(0, tau);
      const filament = i < 620 + 240 * Math.sin(cx * 8);
      const radius = r * (filament ? 0.77 + 0.21 * noise(rng) + 0.14 * Math.sin(5 * a + cx * 5)
        : Math.pow(rng.next(), 0.67));
      const gap = Math.cos(a + cx * 4) < -0.20 ? 0.12 : 1;
      const warm = ((cx > 0 && cy > 0) || Math.cos(a) > 0.42) && filament;
      const x = radius * Math.cos(a);
      const y = radius * Math.sin(a);
      add(cx + x + 0.25 * y, cy + (0.58 + 0.13 * Math.sin(cx * 8)) * y - 0.21 * x,
        dz + 0.43 * y + 0.14 * noise(rng),
        rng.range(0.009, 0.031), rng.range(0.040, 0.32) * strength * (filament ? gap : 1),
        warm ? 0.90 : 0.46, warm ? 0.36 : 0.76, warm ? 0.56 : 1, -1);
    }
  }
  for (let i = 0; i < 1900; i++) {
    const x = rng.range(-1.34, 1.42);
    const lane = 0.10 + 0.21 * Math.sin(3.4 * x) - 0.24 * x;
    const density = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.cos(9 * x), 2);
    add(x, lane + 0.22 * noise(rng), 0.46 + 0.14 * x + 0.15 * noise(rng),
      rng.range(0.022, 0.065), rng.range(0.018, 0.09) * density,
      0.74, 0.44, 0.26, -1);
  }
}

function displacedDisc(add: Add, rng: Rng): void {
  for (let i = 0; i < 5200; i++) {
    const r = Math.sqrt(rng.next()) * 1.28;
    const a = rng.range(0, tau);
    const x = r * Math.cos(a);
    const y = 0.64 * r * Math.sin(a);
    add(x - 0.22 * r, y - 0.19 * x - 0.06, 0.40 * y + 0.18 * noise(rng),
      rng.range(0.011, 0.033), rng.range(0.057, 0.30) * (1 - 0.60 * r) * (x > 0.42 ? 0.59 : 1),
      0.61, 0.76, 0.96, -1);
  }
  for (let i = 0; i < 4500; i++) {
    const r = rng.range(0.21, 1.63);
    const a = 1.98 * Math.log(r + 0.19) + 2.90 + 0.18 * noise(rng);
    const x = r * Math.cos(a);
    const y = 0.68 * r * Math.sin(a);
    const knot = 0.37 + 0.63 * Math.pow(0.5 + 0.5 * Math.sin(r * 42), 3);
    add(x - 0.21 * r, y - 0.19 * x - 0.08, 0.39 * y + 0.08 * noise(rng),
      rng.range(0.009, 0.028), rng.range(0.05, 0.34) * knot * (1 - 0.46 * r),
      0.41, rng.range(0.60, 0.82), 1, -1);
  }
  // Keep the projected component separate from the disc centre in all shots.
  for (let i = 0; i < 3600; i++) {
    const r = 0.42 * Math.pow(rng.next(), 1.47);
    const a = rng.range(0, tau);
    const lat = rng.range(-1, 1);
    const p = Math.sqrt(1 - lat * lat);
    add(0.37 + r * Math.cos(a) * p, 0.43 + 0.77 * r * Math.sin(a) * p, 0.24 + 0.65 * r * lat,
      rng.range(0.010, 0.034), rng.range(0.072, 0.24) * (1 - 1.8 * r),
      1, 0.72 + 0.21 * rng.next(), 0.54, -1);
  }
  for (let i = 0; i < 4100; i++) {
    const r = 1.86 * Math.pow(rng.next(), 1.35);
    const a = 3.8 * r + (i % 2) * Math.PI + 0.42 * noise(rng);
    add(-3.73 + r * Math.cos(a), 1.59 + 0.67 * r * Math.sin(a), -4.7 + 0.40 * r * Math.sin(a) + 0.20 * noise(rng),
      rng.range(0.024, 0.073), rng.range(0.045, 0.18) * (1 - 0.44 * r), 0.92, 0.75, 0.67, -1);
  }
}

function supernebula(add: Add, rng: Rng): void {
  for (let i = 0; i < 5350; i++) {
    const a = rng.range(0, tau);
    const r = Math.pow(rng.next(), 1.38) * 1.55;
    const x = r * Math.cos(a);
    const y = 0.43 * r * Math.sin(a);
    const screen = 0.13 + 0.22 * x + 0.12 * Math.sin(5 * x);
    const extinguished = Math.abs(y - screen) < 0.14 && r < 0.76;
    add(x - 0.18, y + 0.18 * x, 0.55 * r * Math.sin(a) + 0.21 * noise(rng),
      rng.range(0.010, 0.042), rng.range(0.045, 0.26) * (1 - 0.46 * r) * (extinguished ? 0.18 : 1),
      0.85, 0.66, 0.92, -1);
  }
  for (let strand = 0; strand < 23; strand++) {
    const offset = rng.range(-0.27, 0.29);
    const lift = rng.range(-0.13, 0.26);
    for (let i = 0; i < 164; i++) {
      const x = rng.range(-1.26, 1.29);
      const ripple = 0.20 * x + 0.08 * Math.sin(4 * x + 2 * offset);
      add(x, ripple + offset + 0.10 * noise(rng), 0.08 + lift + 0.10 * noise(rng),
        rng.range(0.016, 0.049), rng.range(0.018, 0.12) * (1 - 0.53 * Math.abs(x)),
        0.90, 0.38, 0.38, -2);
    }
  }
  for (let i = 0; i < 8600; i++) {
    const a = rng.range(0, tau);
    const core = i < 2600;
    const r = (core ? 0.008 : 0.028) * Math.pow(rng.next(), core ? 1.75 : 0.61);
    const z = rng.range(-1, 1);
    const plane = Math.sqrt(1 - z * z);
    const x = r * Math.cos(a) * plane;
    const y = 0.71 * r * Math.sin(a) * plane;
    const strands = 0.44 + 0.56 * Math.pow(0.5 + 0.5 * Math.cos(9 * a + 310 * r + 2 * z), 2);
    add(x, y + 0.26 * x, 0.70 * r * z, rng.range(0.00022, 0.00119),
      rng.range(0.055, 0.36) * (core ? 1 : strands) * (1 - 17 * r),
      core ? 0.86 : 0.30, core ? 0.91 : rng.range(0.67, 0.90), 1, 0.19 + r * 4.6);
  }
}

function shockFront(add: Add, rng: Rng): void {
  // Tangled folds of the hot/cool interface, concentrated to one side.
  for (let strand = 0; strand < 76; strand++) {
    const start = rng.range(-1.64, 0.48);
    const sweep = rng.range(0.37, 2.10);
    const layer = rng.range(-0.20, 0.23);
    const lift = rng.range(-0.43, 0.46);
    const hot = rng.next() < 0.40;
    for (let i = 0; i < 150; i++) {
      const t = rng.next();
      const a = Math.min(1.61, start + sweep * t);
      const wave = 0.052 * Math.sin(a * 13 + lift * 4) + 0.026 * Math.sin(a * 34 + layer * 17);
      const curve = 0.87 + layer + wave + 0.028 * noise(rng);
      const x = 0.07 + curve * Math.cos(a) + 0.21 * a;
      const y = 0.98 * curve * Math.sin(a) - 0.14 * a + 0.06 * Math.sin(a * 8 + lift);
      const knot = 0.20 + 0.80 * Math.sin(Math.PI * t) ** 2;
      add(x, y, lift + 0.23 * Math.sin(a + layer * 4) + 0.085 * noise(rng),
        rng.range(0.009, 0.034), rng.range(0.075, 0.34) * knot * (0.80 + 0.19 * Math.cos(a + 0.20)),
        hot ? 0.45 : 1, hot ? 0.78 : rng.range(0.31, 0.64), hot ? 1 : 0.42, -1);
    }
  }
  // Diffuse fragments trail from the interaction toward the dim interior.
  for (let strand = 0; strand < 21; strand++) {
    const y0 = rng.range(-0.73, 0.75);
    const lift = rng.range(-0.47, 0.31);
    const reach = rng.range(0.32, 1.56);
    for (let i = 0; i < 165; i++) {
      const s = rng.next();
      add(0.75 - reach * s + 0.072 * noise(rng),
        y0 * (1 - 0.36 * s) + 0.11 * Math.sin(8 * s + y0 * 20) + 0.066 * noise(rng),
        lift + 0.29 * s + 0.12 * noise(rng), rng.range(0.009, 0.029),
        rng.range(0.030, 0.19) * (1 - 0.81 * s), 0.46, 0.58, 0.96, -1);
    }
  }
  for (let i = 0; i < 2400; i++) {
    const x = 1.14 + 0.54 * noise(rng);
    const y = -0.32 + 0.85 * noise(rng);
    const patch = 0.30 + 0.70 * Math.pow(0.5 + 0.5 * Math.sin(x * 17 + y * 12), 3);
    add(x, y, 0.37 + 0.56 * noise(rng), rng.range(0.019, 0.047),
      rng.range(0.024, 0.095) * patch, 1, 0.48, 0.28, -1);
  }
}

export const reachV12Stage3Samples: Record<ReachV12Stage3Encounter, (add: Add, rng: Rng) => void> = {
  'barnard-dust': barnard,
  'ngc5474-offset': displacedDisc,
  'ngc5253-radio': supernebula,
  'n49-shock': shockFront,
};
