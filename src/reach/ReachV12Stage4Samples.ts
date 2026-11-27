import type { Rng } from '../gen/SystemGenerator';
import { FIREWORKS_EVENTS, fireworksPosition, type ReachV12Stage4Encounter } from './ReachV12Stage4';

type Add = (x: number, y: number, depth: number, size: number, weight: number,
  red: number, green: number, blue: number, channel: number) => void;
const tau = 2 * Math.PI;
const scatter = (rng: Rng) => rng.next() + rng.next() + rng.next() - 1.5;

function lenticular(add: Add, rng: Rng): void {
  const tilt = -0.43;
  const put = (x: number, y: number, z: number, size: number, alpha: number, blue: number) => {
    add(x * Math.cos(tilt) - y * Math.sin(tilt), x * Math.sin(tilt) + y * Math.cos(tilt),
      z, size, alpha, 1, 0.77 + blue * 0.16, 0.57 + blue * 0.34, -1);
  };
  for (let i = 0; i < 11_200; i++) {
    const angle = rng.range(0, tau);
    const r = Math.pow(rng.next(), 0.78) * 1.12;
    const yy = Math.sin(angle) * r;
    const depth = yy * 0.48 + scatter(rng) * (0.09 + 0.08 * (1 - r));
    const dust = Math.exp(-Math.pow((yy - 0.10 - Math.cos(angle * 2) * 0.07) / 0.05, 2));
    put(Math.cos(angle) * r, yy * 0.62, depth, rng.range(0.008, 0.023),
      rng.range(0.08, 0.36) * Math.exp(-1.4 * r) * (1 - 0.42 * dust), 0.56 + 0.33 * r);
  }
  for (let i = 0; i < 4_600; i++) {
    const r = Math.pow(rng.next(), 1.65) * 0.46;
    const angle = rng.range(0, tau);
    put(Math.cos(angle) * r, Math.sin(angle) * r * 0.79, scatter(rng) * r,
      rng.range(0.005, 0.017), rng.range(0.06, 0.24), 0.22);
  }
  // The foreground samples all refer to the same absolute stellar position in the shader.
  add(0, 0, 0, 0.0021, 0.37, 1, 0.56, 0.25, 0);
  add(0, 0, 0, 0.00053, 0.96, 1, 0.92, 0.75, 0);
}

function fireworks(add: Add, rng: Rng): void {
  // Three irregular arms with different starts and pitch; keep the surveyed event rays unwarped.
  const pitch = [3.55, 4.10, 4.46];
  const starts = [0.58, 2.55, 4.49];
  const rotation = 0.33;
  for (let i = 0; i < 16_800; i++) {
    const arm = i % 3;
    const r = 0.11 + 1.05 * Math.pow(rng.next(), 0.76);
    const armSpread = scatter(rng);
    const angle = starts[arm] + pitch[arm] * r + armSpread * (0.36 + 0.52 * (1 - r));
    const disc = i % 11 < 3;
    const phase = disc ? rng.range(0, tau) : angle;
    const x = r * Math.cos(phase);
    const y = 0.84 * r * Math.sin(phase);
    const knot = Math.pow(0.5 + 0.5 * Math.sin(23 * r + arm), 3);
    const dustLane = Math.exp(-Math.pow((armSpread + 0.22) / 0.095, 2));
    const density = disc ? 0.27 : (0.55 + 0.28 * knot) * (1 - 0.70 * dustLane);
    const hot = !disc && i % 19 === 0;
    add(x * Math.cos(rotation) - y * Math.sin(rotation), x * Math.sin(rotation) + y * Math.cos(rotation),
      0.22 * y + scatter(rng) * 0.10, rng.range(0.009, hot ? 0.028 : 0.019),
      density * rng.range(0.11, 0.43), hot ? 0.96 : 0.48 + 0.34 * (1 - r),
      hot ? 0.40 : 0.65 + 0.07 * (1 - r), hot ? 0.52 : 0.95, -1);
  }
  for (let i = 0; i < 2_500; i++) {
    const r = Math.pow(rng.next(), 1.4) * 0.38;
    const angle = rng.range(0, tau);
    add(r * Math.cos(angle), 0.82 * r * Math.sin(angle), scatter(rng) * r * 0.61,
      rng.range(0.006, 0.019), rng.range(0.07, 0.28), 1, 0.82, 0.55, -1);
  }
  FIREWORKS_EVENTS.forEach((event, index) => {
    const [x, y] = fireworksPosition(event);
    const depth = (y * Math.cos(rotation) - x * Math.sin(rotation)) * 0.22;
    // Two restrained concentric samples, each at the same projected astrometry.
    add(x, y, depth, 0.105, 0.44, 1, 0.69, 0.35, index);
    add(x, y, depth, 0.035, 0.98, 1, 0.98, 0.84, index);
  });
}

const branches = [
  [[-0.95, -0.27, -0.22], [-0.48, -0.43, 0.09], [0.06, -0.03, 0.05], [0.70, 0.37, -0.11]],
  [[-0.77, 0.25, 0.11], [-0.34, 0.50, 0.23], [0.13, -0.10, -0.03], [0.47, -0.42, -0.18]],
  [[-0.48, -0.43, 0.09], [-0.22, -0.65, -0.19], [0.24, -0.39, 0.18], [0.94, -0.25, 0.02]],
  [[-0.54, 0.54, -0.16], [-0.20, 0.20, -0.18], [0.41, 0.65, 0.10], [0.70, 0.37, -0.11]],
  [[0.06, -0.03, 0.05], [0.33, 0.08, -0.22], [0.75, -0.03, 0.16], [0.94, -0.25, 0.02]],
  [[-0.77, 0.25, 0.11], [-0.67, 0.12, -0.07], [-0.65, -0.11, 0.08], [-0.48, -0.43, 0.09]],
  [[0.47, -0.42, -0.18], [0.68, -0.64, 0.17], [0.71, 0.14, 0.19], [0.70, 0.37, -0.11]],
] as const;

function starburst(add: Add, rng: Rng): void {
  for (let i = 0; i < 11_400; i++) {
    const angle = rng.range(0, tau);
    const r = Math.sqrt(rng.next());
    const shape = 1.05 + 0.15 * Math.sin(3 * angle - 1.4) + 0.09 * Math.cos(5 * angle + 0.3);
    const x = r * shape * Math.cos(angle);
    const y = 0.63 * r * shape * Math.sin(angle) + 0.17 * x;
    const depth = 0.09 * x + scatter(rng) * 0.34;
    const body = Math.exp(-(((x + 0.21) / 0.91) ** 2 + ((y + 0.25 * x - 0.05) / 0.44) ** 2));
    const eastLobe = Math.exp(-(((x - 0.52) / 0.36) ** 2 + ((y + 0.16) / 0.29) ** 2));
    const dust = Math.exp(-((y - 0.17 * Math.sin(4.1 * x) + 0.16) ** 2) / 0.008);
    const density = (0.19 + 0.92 * body + 0.56 * eastLobe) * (1 - 0.54 * dust);
    const hot = i % 13 === 0;
    add(x, y, depth, rng.range(0.012, hot ? 0.033 : 0.025), rng.range(0.10, 0.34) * density,
      hot ? 0.48 : 0.59, hot ? 0.75 : 0.64, hot ? 1 : 0.84, -1);
  }
  for (const [index, branch] of branches.entries()) {
    const strength = [0.98, 0.80, 0.58, 0.43, 0.91, 0.46, 0.60][index];
    for (let i = 0; i < 1_340; i++) {
      const t = rng.next();
      const u = 1 - t;
      const at = (axis: 0 | 1 | 2) => u ** 3 * branch[0][axis] + 3 * t * u ** 2 * branch[1][axis]
        + 3 * u * t ** 2 * branch[2][axis] + t ** 3 * branch[3][axis];
      const waviness = Math.sin(16 * t + index) * Math.sin(Math.PI * t);
      const knot = Math.pow(0.5 + 0.5 * Math.cos(t * 33 + index * 1.8), 4);
      const warm = i % 7 < 4;
      const width = (warm ? 0.032 : 0.064) + 0.057 * knot;
      const x = at(0) + scatter(rng) * width + waviness * 0.027;
      const y = at(1) + scatter(rng) * width + waviness * 0.033;
      const depth = at(2) + scatter(rng) * 0.11;
      add(x, y, depth, rng.range(0.011, warm ? 0.027 : 0.020),
        rng.range(0.10, 0.38) * (0.26 + 0.68 * knot) * strength,
        warm ? 0.93 : 0.58, warm ? 0.46 : 0.78, warm ? 0.45 : 1, -1);
    }
  }
}

export const reachV12Stage4Samples: Record<ReachV12Stage4Encounter, (add: Add, rng: Rng) => void> = {
  'mirach-depth': lenticular, 'fireworks-history': fireworks, 'ngc4449-starburst': starburst,
};
