import type { Rng } from '../gen/SystemGenerator';
import type { ReachStage3Encounter } from './ReachStage3';

type Append = (x: number, y: number, z: number, size: number, weight: number,
  red: number, green: number, blue: number, channel: number) => void;
type Generator = (add: Append, rng: Rng) => void;
const tau = 2 * Math.PI;
const noise = (rng: Rng) => (rng.next() + rng.next() + rng.next() + rng.next() - 2) * 0.88;
const bell = (value: number) => Math.exp(-value * value);

const comet: Generator = (add, rng) => {
  for (let i = 0; i < 4100; i++) {
    const r = 0.34 * rng.next() ** 1.55;
    const x = rng.range(-1, 1);
    const a = rng.range(0, tau);
    const w = r * Math.sqrt(1 - x * x);
    add(r * (x + 0.17), w * Math.cos(a), w * Math.sin(a),
      rng.range(0.009, 0.030), (1 - r * 1.75) * (0.22 - 0.08 * x), 0.58, 1, 0.80, -1);
  }
  for (let strand = 0; strand < 27; strand++) {
    const dust = strand >= 13;
    const a = rng.range(0, tau);
    const reach = rng.range(dust ? 1.4 : 2.6, dust ? 2.6 : 3.85);
    for (let i = 0; i < 540; i++) {
      const u = rng.next();
      const x = u * reach;
      const spread = dust ? 0.025 + 0.24 * u : 0.013 + 0.085 * u;
      const phase = a + u * 2;
      const y = (dust ? 0.86 * u * u : 0.024 * Math.sin(12 * u + a) * u) + Math.cos(phase) * spread;
      const z = (dust ? -0.28 * u * u : 0) + Math.sin(phase) * spread;
      const fade = (1 - u) ** 0.65 * rng.range(0.07, dust ? 0.18 : 0.30);
      add(x + 0.04, y + noise(rng) * spread * 0.48, z + noise(rng) * spread * 0.48,
        rng.range(0.009, dust ? 0.031 : 0.020), fade, dust ? 1 : 0.22, dust ? 0.76 : 0.62, dust ? 0.46 : 1,
        dust ? -1 : u);
    }
  }
};

const homunculus: Generator = (add, rng) => {
  for (const side of [-1, 1]) for (let i = 0; i < 7600; i++) {
    const polar = Math.acos(rng.range(-1, 1));
    const angle = rng.range(0, tau);
    const ridges = Math.sin(9 * angle + 4 * polar) * Math.cos(11 * polar + 3 * angle);
    const detail = 0.62 + 0.38 * Math.sin(18 * polar - 7 * angle + ridges * 2);
    const shell = 0.91 + 0.075 * ridges + noise(rng) * 0.085;
    const along = side * (0.52 + 0.49 * Math.cos(polar) * shell) * (side > 0 ? 1.04 : 0.89);
    const across = Math.sin(polar) * (0.40 + 0.13 * Math.cos(polar)) * shell;
    const x = across * Math.cos(angle);
    const z = across * Math.sin(angle);
    add(x + 0.30 * along, along * 0.92 - 0.27 * x, z + along * 0.28,
      rng.range(0.010, 0.024), rng.range(0.045, 0.22) * (0.62 + 0.38 * detail),
      1, 0.27 + 0.43 * detail, 0.16 + 0.22 * detail, -1);
  }
  for (let i = 0; i < 3100; i++) {
    const a = rng.range(0, tau);
    const r = rng.range(0.04, 0.65);
    const w = 0.036 + r * 0.075;
    add(r * Math.cos(a), noise(rng) * w - r * Math.cos(a) * 0.25, r * Math.sin(a) * 0.80,
      rng.range(0.006, 0.018), rng.range(0.04, 0.19) * (1 - r), 1, 0.35, 0.20, -1);
  }
  for (let i = 0; i < 380; i++)
    add(noise(rng) * 0.025, noise(rng) * 0.028, noise(rng) * 0.03,
      rng.range(0.009, 0.031), 0.12, 1, 0.85, 0.61, -1);
};

function spheroid(add: Append, rng: Rng, count: number, radius: number, flatten: number,
  strength: number, dusty = false): void {
  for (let i = 0; i < count; i++) {
    const r = radius * rng.next() ** (dusty ? 1.05 : 1.7);
    const y = rng.range(-1, 1);
    const a = rng.range(0, tau);
    const w = r * Math.sqrt(1 - y * y);
    const core = bell(r / (radius * 0.28));
    add(w * Math.cos(a), r * y * flatten, w * Math.sin(a) * 0.86,
      rng.range(0.007, 0.024), strength * (0.16 + 0.50 * core) * (1 - 0.88 * r / radius),
      1, 0.62 + 0.23 * core, 0.35 + 0.30 * core, dusty ? 0 : -1);
  }
}

const virgo: Generator = (add, rng) => {
  spheroid(add, rng, 10400, 0.91, 0.91, 0.26);
  const knots = [0.17, 0.29, 0.49, 0.70, 0.78, 0.97, 1.08];
  for (let i = 0; i < 9900; i++) {
    const x = i < 4700 ? rng.range(0, 1.24) : knots[i % knots.length] + noise(rng) * 0.080;
    const phase = rng.range(0, tau) + x * 9;
    const width = (0.015 + 0.061 * x) * rng.next() ** 0.62;
    const y = 0.39 * x + 0.038 * Math.sin(13 * x) + width * Math.cos(phase);
    const z = 0.27 * x + 0.038 * Math.cos(13 * x) + width * Math.sin(phase);
    add(x, y, z, rng.range(0.005, 0.019),
      rng.range(0.06, 0.29) * (1 - 0.58 * x / 1.3), 0.36, 0.66, 1, x);
  }
};

const centaurus: Generator = (add, rng) => {
  spheroid(add, rng, 15500, 1.05, 0.88, 0.67, true);
  for (let i = 0; i < 3300; i++) {
    const x = rng.range(-0.88, 0.88);
    const z = rng.range(-0.36, 0.36);
    const y = 0.15 * x + 0.24 * z + 0.09 * Math.sin(5.4 * x + z * 5);
    const edge = rng.range(0.07, 0.16) * (i % 2 ? -1 : 1);
    add(x, y + edge + noise(rng) * 0.025, z,
      rng.range(0.008, 0.014), rng.range(0.02, 0.15) * (1 - 0.8 * Math.abs(x)), 1, 0.39, 0.28, -1);
  }
  for (const side of [-1, 1]) for (let i = 0; i < 2900; i++) {
    const t = rng.next();
    const a = rng.range(0, tau);
    const width = (0.020 + 0.28 * t ** 2.2) * (0.25 + rng.next() * 0.75);
    const y = side * (0.12 + t * (side > 0 ? 1.24 : 0.92));
    add(0.21 * y + width * Math.cos(a) + 0.13 * t * t, y,
      width * Math.sin(a) + 0.28 * y, rng.range(0.009, 0.028),
      rng.range(0.066, 0.21) * (1 - t * 0.60), 0.29, 0.61, 1, -1);
  }
};

const fornax: Generator = (add, rng) => {
  spheroid(add, rng, 9300, 0.93, 0.69, 0.39);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6800; i++) {
      const phi = rng.range(0, tau);
      const latitude = rng.range(-1, 1);
      const ripple = Math.sin(5 * phi + 8 * latitude) * Math.sin(7 * phi - 5 * latitude);
      const r = (i % 3 === 0 ? rng.next() ** 0.43 : rng.range(0.74, 1.03)) * (1 + 0.16 * ripple);
      const w = r * Math.sqrt(1 - latitude * latitude);
      const x = side * 1.69 + w * Math.cos(phi) * 1.12;
      add(x, side * 0.27 + r * latitude * 0.79 + 0.13 * x, w * Math.sin(phi) * 0.79 - side * 0.44,
        rng.range(0.018, 0.057), rng.range(0.061, 0.29) * (0.58 + 0.42 * ripple),
        side > 0 ? 0.82 : 0.48, 0.33, 1, 0.28 + rng.next() * 0.15);
    }
  }
};

function spiral(add: Append, rng: Rng, count: number, cx: number, cy: number, cz: number,
  extent: number, eccentricity: number, roll: number, pitch: number): void {
  const c = Math.cos(roll);
  const s = Math.sin(roll);
  for (let i = 0; i < count; i++) {
    const r = rng.next() ** 1.22;
    const arm = r > 0.19 && i % 5 !== 0;
    const a = arm ? 5.7 * r + (i % 2) * Math.PI + noise(rng) * (0.27 + 0.26 * r) : rng.range(0, tau);
    const sweep = 1 + eccentricity * Math.cos(a + 0.65) * r;
    const x = r * Math.cos(a) * sweep * extent;
    const y = r * Math.sin(a) * pitch * sweep * extent;
    const core = bell(r * 5);
    const pink = arm ? bell(Math.sin(4 * a - 7 * r) * 2.7) : 0;
    add(cx + c * x - s * y, cy + s * x + c * y,
      cz + y * 0.55 + noise(rng) * (0.075 + 0.05 * core) * extent,
      rng.range(0.006, 0.021), rng.range(0.055, 0.21) * (1 - 0.47 * r),
      0.48 + 0.51 * core + 0.35 * pink, 0.65 + 0.18 * core - 0.18 * pink, 1 - 0.42 * core, -1);
  }
}

const antennae: Generator = (add, rng) => {
  spiral(add, rng, 5400, -0.35, -0.20, -0.13, 0.54, 0.31, -0.78, 0.67);
  spiral(add, rng, 6200, 0.36, 0.25, 0.12, 0.58, 0.33, 0.51, 0.81);
  for (const side of [-1, 1]) for (let i = 0; i < 4300; i++) {
    const t = rng.next();
    const turn = side > 0 ? 2.47 : 2.90;
    const a = -0.62 + t * turn;
    const r = 0.44 + 1.21 * t;
    const w = (0.055 + t * 0.085) * (0.87 + 0.13 * Math.sin(26 * t));
    add(side * (0.51 + r * Math.sin(a)) + noise(rng) * w,
      side * (0.31 - r * Math.cos(a) + 0.26 * t) + noise(rng) * w,
      side * (0.20 - t * 0.73) + noise(rng) * w,
      rng.range(0.006, 0.019), rng.range(0.065, 0.26) * (1 - t * 0.69), 0.54, 0.74, 1, -1);
  }
  for (let i = 0; i < 1600; i++) {
    const x = noise(rng) * 0.50;
    add(x, 0.53 * x + noise(rng) * 0.15, 0.25 * x + noise(rng) * 0.13,
      rng.range(0.006, 0.018), rng.range(0.05, 0.22), 1, 0.39, 0.67, -1);
  }
};

const tadpole: Generator = (add, rng) => {
  spiral(add, rng, 8900, 0, 0, 0, 0.70, 0.50, 0.26, 0.58);
  for (let i = 0; i < 11600; i++) {
    const t = rng.next();
    const density = 0.66 + 0.34 * Math.cos(36 * t - 0.9);
    const w = (0.080 + 0.055 * t) * (1 - 0.37 * density);
    add(0.24 + t * 3.04 + noise(rng) * 0.055, -0.25 + 0.63 * t - 0.39 * Math.sin(3.2 * t) + noise(rng) * w,
      0.15 + 0.71 * t - 0.51 * Math.sin(Math.PI * t) + noise(rng) * w,
      rng.range(0.005, 0.018), rng.range(0.065, 0.25) * (1 - 0.63 * t) * density, 0.44, 0.70, 1, -1);
  }
};

const eclipse: Generator = (add, rng) => {
  for (let i = 0; i < 14700; i++) {
    const y = rng.range(-1, 1);
    const a = rng.range(0, tau);
    const atmosphere = i < 3100;
    const r = atmosphere ? rng.range(0.314, 0.365) : 0.312;
    const w = r * Math.sqrt(1 - y * y);
    const texture = 0.80 + 0.20 * Math.sin(a * 13 + y * 17) * Math.sin(a * 19 - y * 12);
    add(w * Math.cos(a), y * r, w * Math.sin(a), rng.range(0.014, 0.026),
      (atmosphere ? 0.020 : 0.42) * texture, 0.53, 0.77, 1, atmosphere ? -1 : -2);
  }
  for (let i = 0; i < 7400; i++) {
    const a = rng.range(0, tau);
    const r = rng.range(0.034, 0.192);
    const hot = 1 - r * 3.9;
    const y = r * Math.sin(a);
    add(r * Math.cos(a), 0.38 * y + noise(rng) * 0.008, y * 0.93,
      rng.range(0.005, 0.016), rng.range(0.065, 0.25),
      1, 0.29 + 0.58 * hot, 0.11 + 0.49 * hot, 0);
  }
};

const nursery: Generator = (add, rng) => {
  for (let i = 0; i < 15600; i++) {
    const a = rng.range(-0.54, 5.12);
    const crest = (0.72 + 0.28 * Math.cos(2 * a + 0.8)) * Math.sin(5.7 * a + 0.6 * Math.sin(9 * a)) ** 8;
    const relief = 0.16 * Math.sin(5 * a) + 0.14 * Math.cos(9 * a - 0.8) + 0.24 * crest;
    const layer = rng.next();
    const r = 0.77 - relief + layer * (0.37 + 0.18 * Math.sin(3 * a)) + noise(rng) * 0.080;
    const x = 1.20 * r * Math.cos(a);
    const y = r * Math.sin(a) * 0.87;
    const z = Math.sin(2 * a - 0.78) * 0.36 + layer * 0.19 + noise(rng) * (0.09 + 0.26 * layer);
    const rim = bell(layer * 2.8);
    add(x, y, z, rng.range(0.014, 0.041), rng.range(0.05, 0.24) * (0.18 + 0.82 * rim),
      0.78 + 0.22 * rim, 0.29 + 0.46 * rim, 0.16 + 0.42 * rim, -1);
  }
  for (let i = 0; i < 3300; i++) {
    const x = noise(rng) * 0.58;
    const y = noise(rng) * 0.41;
    const core = bell(Math.hypot(x, y) * 2.2);
    add(x, y, noise(rng) * 0.31, rng.range(0.012, 0.032), 0.11 * core, 0.28, 0.65, 1, -1);
  }
  for (let i = 0; i < 240; i++)
    add(noise(rng) * 0.52, noise(rng) * 0.53, noise(rng) * 0.30,
      rng.range(0.003, 0.015), rng.range(0.24, 0.91), 0.55, 0.76, 1, -1);
};

const hoag: Generator = (add, rng) => {
  spheroid(add, rng, 5500, 0.31, 0.97, 0.40);
  for (let i = 0; i < 14700; i++) {
    const a = rng.range(0, tau);
    const knots = 0.53 + 0.47 * bell(Math.sin(12 * a) * 2.2);
    const swirl = 0.036 * Math.cos(7 * a + 0.48 * Math.sin(9 * a));
    const r = 0.95 + swirl + noise(rng) * 0.122;
    const x = r * Math.cos(a);
    const across = r * Math.sin(a);
    add(x, across * 0.83, across * 0.55 + noise(rng) * (0.04 + 0.04 * knots),
      rng.range(0.006, 0.019), rng.range(0.074, 0.27) * knots, 0.38, 0.68, 1, -1);
  }
};

export const reachStage3Samples: Record<ReachStage3Encounter, Generator> = {
  'halley-coma': comet, 'eta-homunculus': homunculus, 'virgo-jet': virgo, 'centaurus-outflow': centaurus,
  'fornax-lobes': fornax, 'antennae-tails': antennae, 'tadpole-tail': tadpole,
  'm33-eclipse': eclipse, 'ngc602-nursery': nursery, 'hoag-ring': hoag,
};
