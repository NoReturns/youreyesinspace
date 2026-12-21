import type { Rng } from '../gen/SystemGenerator';
import type { ReachV17Stage1Encounter } from './ReachV17Stage1';

type Append = (x: number, y: number, z: number, size: number, weight: number,
  red: number, green: number, blue: number, channel: number) => void;
type Layer = (add: Append, rng: Rng) => void;
type Point = readonly [number, number, number];

const tau = Math.PI * 2;
const noise = (rng: Rng) => (rng.next() + rng.next() + rng.next() - 1.5) * 1.35;

/** An unresolved source: compact wings around one centroid. */
function source(add: Append, [x, y, z]: Point, color: Point, size: number, weight: number): void {
  add(x, y, z, size * 2.6, weight * .05, ...color, 0);
  add(x, y, z, size * 1.4, weight * .24, ...color, 0);
  add(x, y, z, size * .7, weight, 1, 1, 1, 0);
}

/**
 * Background stars for Barnard 68. They sit far beyond the cloud, so camera motion
 * slides the cloud over them. Channel 1 marks stars detected only in the infrared.
 */
function backgroundStars(add: Append, rng: Rng): void {
  const depth = 420;
  for (let i = 0; i < 78_000; i++) {
    // Dense around the cloud and thinning toward the edges of the widest panorama.
    const inner = rng.next() < .42;
    const x = inner ? noise(rng) * .62 : rng.range(-5.6, 5.6);
    const y = inner ? noise(rng) * .50 : rng.range(-2.6, 2.6);
    if (rng.next() < (Math.hypot(x / 5.6, y / 2.6) - .30) / .70) continue;
    const distance = depth * Math.hypot(x, y, 1);
    const flux = Math.min(26, .42 / Math.max(.012, rng.next()) ** .82);
    const infraredOnly = rng.next() < .27;
    const warmth = rng.next();
    const color: Point = infraredOnly ? [1, .66 + .16 * warmth, .40 + .2 * warmth]
      : [1, .80 + .17 * warmth, .58 + .42 * warmth];
    add(x * depth, y * depth, -depth, distance * .00118 * (1.05 + .55 * flux ** .42),
      Math.min(1, .50 + .30 * flux ** .55), ...color, infraredOnly ? 1 : 0);
  }
}

function llPegasi(add: Append, rng: Rng): void {
  // Dense inner envelope. The stars themselves are hidden by dust.
  for (let i = 0; i < 1100; i++) {
    const r = .10 * rng.next() ** .9;
    const a = rng.range(0, tau), z = rng.range(-1, 1), s = Math.sqrt(1 - z * z);
    add(r * s * Math.cos(a), r * s * Math.sin(a), r * z, rng.range(.045, .075),
      .016 * (1 - r / .12), .62, .90, .86, 0);
  }
  source(add, [0, 0, 0], [1, .70, .45], .022, .55);
}

function wr140(add: Append): void {
  source(add, [0, 0, 0], [.70, .82, 1], .026, .95);
}

function pa30(add: Append, rng: Rng): void {
  source(add, [0, 0, 0], [.62, .79, 1], .020, .95);
  // A few filaments contain small knots. They stay outside the inner cavity.
  for (let i = 0; i < 60; i++) {
    const a = rng.range(0, tau), z = rng.range(-1, 1), s = Math.sqrt(1 - z * z);
    const r = rng.range(.70, .97);
    add(r * s * Math.cos(a), r * s * Math.sin(a), r * z, rng.range(.008, .014), rng.range(.12, .30), 1, .40, .28, 0);
  }
}

/** The thermal gas is traced from the 5 and 10 GHz maps in arcminutes from the anchor. */
const ARCMIN = 1 / 7.5;
export const REACH_V17_SICKLE: readonly Point[] = [[1.65, 3.10, 0], [1.75, 3.47, .02], [2.35, 3.72, .03], [2.73, 3.52, .01],
  [3.12, 3.74, 0], [3.37, 4.05, -.01], [3.75, 3.60, 0], [4.00, 2.96, .02], [4.25, 2.38, .03], [4.72, 1.95, .02]];
const PISTOL: Point = [2.99, 1.75, .01];

function radioArc(add: Append, rng: Rng): void {
  for (let i = 0; i < 5200; i++) {
    const t = rng.next() * (REACH_V17_SICKLE.length - 1);
    const n = Math.min(REACH_V17_SICKLE.length - 2, Math.floor(t)), f = t - n;
    const a = REACH_V17_SICKLE[n], b = REACH_V17_SICKLE[n + 1];
    const clump = .35 + .65 * Math.sin(t * 5.3 + 1.1) ** 2;
    // Emission is sharpest on the side facing the ionising cluster and trails away from it.
    const spread = rng.next() ** 2.2 * .42;
    const outward = Math.atan2(a[1] - 1.9, a[0] - 3.0);
    const x = a[0] + (b[0] - a[0]) * f + spread * Math.cos(outward) + .055 * noise(rng);
    const y = a[1] + (b[1] - a[1]) * f + spread * Math.sin(outward) + .055 * noise(rng);
    add(x * ARCMIN, y * ARCMIN, (a[2] + (b[2] - a[2]) * f) + .020 * noise(rng), rng.range(.016, .038),
      rng.range(.018, .055) * clump * (1 - spread * 1.8), 1, .52 + .12 * clump, .22, 0);
  }
  for (let i = 0; i < 620; i++) {
    const a = rng.range(0, tau), r = .24 * rng.next() ** .6;
    add((PISTOL[0] + 1.25 * r * Math.cos(a)) * ARCMIN, (PISTOL[1] + .8 * r * Math.sin(a) + .25 * r * Math.cos(a)) * ARCMIN,
      PISTOL[2] + .012 * noise(rng), rng.range(.012, .024), rng.range(.03, .08), 1, .57, .26, 0);
  }
}

export const reachV17Stage1Samples: Record<ReachV17Stage1Encounter, Layer> = {
  barnard68: backgroundStars, llpegasi: llPegasi, wr140, pa30, radioarc: radioArc,
};
