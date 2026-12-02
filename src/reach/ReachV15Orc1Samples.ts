import type { Rng } from '../gen/SystemGenerator';

type Append = (x: number, y: number, z: number, size: number, weight: number,
  red: number, green: number, blue: number, channel: number) => void;

const tau = 2 * Math.PI;
const noise = (rng: Rng) => (rng.next() + rng.next() + rng.next() - 1.5) * 1.15;

// Schematic 1.284 GHz surface brightness, with a sharp outer edge and a
// broader downstream interior. Depth adds modest parallax to the radio map.
export function reachOrc1Samples(add: Append, rng: Rng): void {
  for (let i = 0; i < 12400; i++) {
    const a = rng.range(0, tau);
    const sector = 0.60 + 0.22 * Math.sin(3 * a - 0.8) + 0.13 * Math.cos(5 * a + 0.4);
    if (rng.next() > 0.46 + 0.54 * sector) continue;
    const outer = 1 + 0.036 * Math.sin(3 * a + 0.7) + 0.026 * Math.cos(7 * a) + 0.014 * Math.sin(17 * a);
    const width = 0.14 + 0.052 * Math.cos(4 * a + 1.2) + 0.032 * Math.sin(7 * a);
    const trail = rng.next() ** 2.35;
    const ridge = 0.022 * Math.sin(9 * a + 1.5) * (1 + trail);
    const r = outer - width * trail + ridge + 0.022 * noise(rng);
    const clump = 0.45 + 0.55 * Math.cos(17 * a + 0.9 * Math.sin(8 * a)) ** 2;
    const intensity = (0.25 + 0.75 * sector) * clump * (1 - 0.70 * trail);
    const hue = 0.5 + 0.5 * Math.cos(3 * a - 0.6);
    add(r * Math.cos(a) + 0.018, 0.92 * r * Math.sin(a) - 0.016,
      0.10 * Math.sin(2 * a) + 0.10 * noise(rng) * (1 + trail),
      rng.range(0.013, 0.033), intensity * rng.range(0.075, 0.31),
      0.31 + 0.12 * hue, 0.61 + 0.18 * hue, 0.76 + 0.12 * hue, 0);
  }

  // Broken interior arcs are much fainter than the continuous outer rim.
  for (const [start, span, scale, x, y] of [[0.23, 2.41, 0.73, -0.03, 0.09], [2.82, 2.37, 0.57, 0.07, -0.07]]) {
    for (let i = 0; i < 1000; i++) {
      const t = rng.next();
      const a = start + span * t;
      const r = scale + 0.045 * Math.sin(4 * a) + 0.068 * noise(rng);
      add(x + r * Math.cos(a), y + 0.79 * r * Math.sin(a), -0.16 + 0.10 * noise(rng),
        rng.range(0.012, 0.030), Math.sin(Math.PI * t) * rng.range(0.017, 0.095),
        0.36, 0.56, 0.69, 0);
    }
  }

  // Compact, warm elliptical light profile sampled in the same point layer.
  for (let i = 0; i < 680; i++) {
    const a = rng.range(0, tau);
    const r = 0.115 * rng.next() ** 1.85;
    const x = r * Math.cos(a);
    const y = 0.62 * r * Math.sin(a);
    add(0.88 * x - 0.47 * y, 0.47 * x + 0.88 * y, 0.027 * noise(rng),
      rng.range(0.006, 0.015), (0.18 + 0.82 * (1 - r / 0.115)) * rng.range(0.022, 0.088),
      0.92, 0.75, 0.57, 0);
  }
}
