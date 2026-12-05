import { carve, cellValue, clamp, ellipsoid, join, layered, mix, noise, ramp, size } from './field';
import type { IrregularShape } from './mesh';

// ------------------------------------------------------------------------------------------------ Arrokoth
/**
 * Axis lengths follow the 2026 New Horizons shape model (Porter et al., arXiv 2605.30069, table 2):
 * Wenu 20.139 x 19.838 x 13.726 km, Weeyo 15.041 x 14.378 x 13.625 km, and 34.546 km end to end.
 * The side the spacecraft saw faces -y. Landmarks on it are placed from the published images by eye, and the
 * far side is invented.
 */
const WENU = -5.62, WEEYO = 11.336;
/** Low rolling units on Wenu, as [x, z, radius]. Offsets are from the lobe's centre. */
const MOUNDS = [[7.2, 3.6, 2.6], [4.5, 7.2, 2.7], [-.2, 8.4, 2.6], [-4.7, 6.9, 2.7], [-7.9, 3.0, 2.8], [-8.2, -2.2, 2.6],
  [-5.6, -6.4, 2.8], [-.7, -8.3, 2.6], [4.2, -7.2, 2.8], [7.6, -3.2, 2.7]] as const;
const PITS = [[2.6, 4.9, .42], [-1.9, 5.6, .34], [-5.2, 4.0, .46], [-6.9, .7, .34], [-5.5, -3.6, .38], [5.9, .9, .36],
  [-3.2, -6.2, .42], [1.9, -5.8, .34], [5.4, -4.6, .32], [13.4, 4.6, .42], [15.2, -3.8, .45], [17.5, 1.9, .36], [12.6, -5.2, .34]] as const;
/** Sky crater on Weeyo: centre direction, and how wide and deep the bowl is. */
const SKY = (() => {
  const [x, y, z] = [.42, -.86, .29], n = size(x, y, z);
  return { x: x / n, y: y / n, z: z / n, radius: 3.35, depth: 1.15 };
})();

function wenu(x: number, y: number, z: number): number {
  const away = size(x, z) || 1e-6, c = x / away, s = z / away;
  // cos 6a, written without trigonometry. The outline is roughly hexagonal.
  const c2 = c * c - s * s, hex = c2 * (4 * c2 * c2 - 3);
  const rim = 9.76 + .30 * hex + .16 * c;
  const south = y < 0 ? 1 : 0;
  // A raised mound sits inside the ring. The ring itself lies in a shallow trough.
  const ring = (away - 4.35) / .62;
  const lid = 6.36 + .42 * (1 - ramp(away, 1.6, 4.4)) - south * .16 / (1 + ring * ring);
  const soft = 4.3, side = away - rim + soft, top = Math.abs(y) - lid + soft;
  return size(Math.max(side, 0), Math.max(top, 0)) + Math.min(Math.max(side, top), 0) - soft;
}
const arrokothField = (x: number, y: number, z: number) => {
  const a = x - WENU, b = x - WEEYO;
  let big = wenu(a, y, z);
  if (Math.abs(big) < 1.2) {
    // Discrete units, separated by narrow troughs.
    const bend = 2.2 * noise(x * .28, y * .28, z * .28, 13);
    let first = 9, second = 9;
    for (const [p, q, r] of MOUNDS) {
      const d = size(a + bend - p, (y + 5.0) * .8, z - bend - q) / r;
      if (d < first) { second = first; first = d; } else if (d < second) second = d;
    }
    const unit = 1 - ramp(first, .75, 1.35);
    big -= .27 * unit * ramp(second - first + .5 * noise(x * .6, y * .6, z * .6, 15), 0, .55) - .05;
    big -= .30 * layered(x * .23, y * .23, z * .23, 2, 11) + .07 * layered(x * .9, y * .9, z * .9, 3, 21);
  }
  let small = ellipsoid(b, y, z, 7.52, 6.81, 7.19);
  if (Math.abs(small) < 2.4) {
    const c = b * SKY.x + y * SKY.y + z * SKY.z;
    const off = Math.sqrt(Math.max(0, b * b + y * y + z * z - c * c)) / SKY.radius;
    if (c > 0 && off < 1.7) {
      small += SKY.depth * (1 - ramp(off, .30, 1.04));
      const lip = (off - 1.08) / .17;
      small -= .22 * Math.exp(-lip * lip);
    }
    // Parallel grooves between the crater and the neck.
    if (b < 0 && y < 0) {
      const groove = Math.abs(((b * .95 + z * .25 + 1.5 * noise(x * .22, y * .22, z * .22, 33)) / 1.35 + 40) % 1 - .5) * 2;
      small += .09 * (1 - ramp(groove, .0, .5)) * ramp(-b, .6, 1.8) * ramp(-y, 1.5, 4)
        * ramp(noise(x * .3, y * .3, z * .3, 35), -.22, .12);
    }
    small -= .42 * layered(x * .22, y * .22, z * .22, 2, 31) + .10 * layered(x * .75, y * .75, z * .75, 3, 41);
  }
  let d = join(big, small, 1.15);
  if (Math.abs(d) < .9 && y < 0) for (const [p, q, r] of PITS) {
    const off = size(x - (p > 10 ? p : p + WENU), z - q) / r;
    if (off < 1.6) d += .34 * r * (1 - ramp(off, .1, 1.0)) - .06 * r * Math.max(0, 1 - Math.abs(off - 1.15) / .3);
  }
  return d;
};
export const ARROKOTH: IrregularShape = {
  half: [19.2, 7.5, 10.6], cell: .125, slack: .30, field: arrokothField,
  paint(x, y, z, out) {
    const a = x - WENU, b = x - WEEYO;
    const away = size(a, z), south = ramp(-y, 1, 4);
    const mottle = layered(x * .55, y * .55, z * .55, 4, 51);
    let bright = .42 + .24 * mottle + .10 * noise(x * .16, y * .16, z * .16, 61);
    // The neck is the brightest ground, with a diffuse edge.
    const gap = Math.abs(wenu(a, y, z)) + Math.abs(ellipsoid(b, y, z, 7.52, 6.81, 7.19));
    const collar = 1 - ramp(gap + .9 * mottle, .2, 2.4);
    bright = mix(bright, .93, collar);
    if (a < 8) {
      // Ka'an Arcus: an incomplete bright ring with a sharper inner margin.
      const turn = Math.atan2(z, a), r = away - 4.35 - .5 * noise(x * .5, y * .5, z * .5, 71);
      const ring = (r > 0 ? Math.exp(-r * r / .32) : Math.exp(-r * r / .07)) * ramp(Math.abs(turn + 1.1), .35, .75);
      bright = mix(bright, .86, .82 * ring * south);
      const inner = 1 - ramp(away, 3.7, 4.3);
      bright += .05 * inner * south;
      // Dark hills between brighter lows.
      const hills = ramp(layered(x * .42, y * .42, z * .42, 3, 81), .02, .30) * ramp(away, 4.8, 6);
      bright -= .16 * hills * ramp(noise(x * .12 + 3, y * .12, z * .12, 91), -.15, .15);
      const spot = size(a - 6.0, z + 1.8) / .8;
      bright = mix(bright, .85, .8 * Math.exp(-spot * spot) * south);
    } else {
      const c = b * SKY.x + y * SKY.y + z * SKY.z;
      const off = Math.sqrt(Math.max(0, b * b + y * y + z * z - c * c)) / SKY.radius;
      if (c > 0) {
        const streak = ramp(layered(b * 1.3 + z * .5, y * .5, z * .45 - b * .2, 3, 101), .05, .33);
        bright += (.12 * (1 - ramp(off, .5, 1)) + .20 * streak * ramp(off, .25, .6) * (1 - ramp(off, .8, 1.05)));
      }
      for (const [p, q] of [[14.6, 5.0], [8.9, 4.4]]) {
        const spot = size(x - p, z - q) / .9;
        bright = mix(bright, .84, .7 * Math.exp(-spot * spot) * south);
      }
    }
    out[0] = clamp(bright, 0, 1);
    out[1] = clamp(.35 + .6 * collar + .25 * mottle, 0, 1);
    out[2] = clamp(.55 + .35 * noise(x * .2, y * .2 + 9, z * .2, 111) - .25 * collar, 0, 1);
    out[3] = 0;
  },
};

// ------------------------------------------------------------------------------------------------ Comet 67P
/**
 * Two layered lobes after the Rosetta results: about 4.1 x 3.5 x 1.6 and 2.5 x 2.1 x 1.6 km for the nested shells
 * (Penasa et al. 2017), 4.1 x 3.3 x 1.8 and 2.6 x 2.3 x 1.8 km for the lobes (ESA), and 4.3 x 4.1 km overall.
 * The shells of the two lobes tilt opposite ways at the neck. Regions are placed by eye, not from the shape model.
 */
interface Lobe { x: number; y: number; z: number; tilt: number; twist: number; a: number; b: number; c: number }
// Each lobe's short axis points along +u, which leans out of the x axis toward the north by `tilt`.
const BODY: Lobe = { x: .94, y: -.16, z: .05, tilt: 2.22, twist: .16, a: .96, b: 1.66, c: 2.08 };
const HEAD: Lobe = { x: -1.12, y: .20, z: -.10, tilt: .30, twist: -.20, a: .90, b: 1.16, c: 1.32 };
const turned = (lobe: Lobe) => ({ ...lobe, s: Math.sin(lobe.tilt), k: Math.cos(lobe.tilt), p: Math.sin(lobe.twist), q: Math.cos(lobe.twist) });
const body = turned(BODY), head = turned(HEAD);
const local = [0, 0, 0];
function shell(lobe: ReturnType<typeof turned>, x: number, y: number, z: number): number {
  x -= lobe.x; y -= lobe.y; z -= lobe.z;
  const ex = lobe.q * x - lobe.p * z, ez = lobe.p * x + lobe.q * z;
  local[0] = lobe.k * ex + lobe.s * y; local[1] = -lobe.s * ex + lobe.k * y; local[2] = ez;
  return ellipsoid(local[0], local[1], local[2], lobe.a, lobe.b, lobe.c);
}
/** Broad flat faces. Each one planes a thin cap off its lobe, which leaves long ridges where two faces meet. */
const FACES = [0, 1].map(which => Array.from({ length: 15 }, (_, i) => {
  // Evenly spread directions, then nudged.
  const y = 1 - 2 * (i + .5) / 15, turn = i * 2.399963 + which, r = Math.sqrt(1 - y * y);
  const n = [r * Math.cos(turn) + .5 * cellValue(i, which, 1, 251) - .25, y + .5 * cellValue(i, which, 2, 251) - .25,
    r * Math.sin(turn) + .5 * cellValue(i, which, 3, 251) - .25];
  const length = size(n[0], n[1], n[2]);
  const [a, b, c] = n.map(v => v / length), lobe = which ? HEAD : BODY;
  return [a, b, c, size(a * lobe.a, b * lobe.b, c * lobe.c) - (which ? .07 : .10) - .10 * cellValue(i, which, 4, 251)];
}));
/** Broken ground steps down through the shells, so risers follow the layers. */
function stepped(h: number, rise: number, sharp: number): number {
  const at = h / rise, floor = Math.floor(at), f = at - floor;
  return (floor + ramp(f, .5 - sharp, .5 + sharp)) * rise;
}
const SETH_PITS = [[.52, .74, .115, .20], [.74, 1.06, .085, .13], [.34, 1.16, .075, .12], [.86, .52, .095, .16],
  [.60, -.92, .085, .13], [.92, -.66, .11, .18], [.40, -1.24, .07, .10]] as const;
const bowl = (x: number, y: number, z: number, at: readonly [number, number, number], radius: number) =>
  size(x - at[0], y - at[1], z - at[2]) - radius;
const HATMEHIT = [-2.46, .38, -.12] as const;
const IMHOTEP = [1.92, -.86, .16] as const;

/** How much loose dust covers a place. It settles in the neck and on ground that faces away from the cliffs. */
function dusty(x: number, y: number, z: number, big: number, small: number): number {
  const neck = (1 - ramp(Math.max(big, small), .16, .42)) * ramp(y, -.1, .20);
  const floor = 1 - ramp(size((x - IMHOTEP[0]) * 1.2, y - IMHOTEP[1], z - IMHOTEP[2]), .45, .72);
  const ash = ramp(x, .7, 1.1) * ramp(y, .55, .95) * ramp(noise(x * 1.1, y * 1.1, z * 1.1, 207), -.24, .04);
  const maat = ramp(-x, 1.0, 1.3) * ramp(y, .75, 1.0) * ramp(noise(x * 1.6, y * 1.6, z * 1.6, 209), -.2, .08);
  return Math.max(neck, floor, .85 * ash, .8 * maat);
}
const cometField = (x: number, y: number, z: number) => {
  let big = shell(body, x, y, z);
  if (big < .4) for (const [a, b, c, h] of FACES[0]) big = -join(-big, h - a * local[0] - b * local[1] - c * local[2], .10);
  let small = shell(head, x, y, z);
  if (small < .4) for (const [a, b, c, h] of FACES[1]) small = -join(-small, h - a * local[0] - b * local[1] - c * local[2], .09);
  const plain = join(big, small, .34);
  if (plain > .5 || plain < -.6) return plain;
  const dust = dusty(x, y, z, big, small);
  const rough = 1 - .92 * dust;
  const wide = .46 * noise(x * .95, y * .95, z * .95, 201) + .22 * noise(x * 2.1, y * 2.1, z * 2.1, 202);
  const torn = .17 * noise(x * 4.6, y * 4.6, z * 4.6, 203);
  // Terraces are wide in some places and worn down in others.
  const crisp = rough * ramp(noise(x * 1.25, y * 1.25, z * 1.25, 205), -.20, .10);
  const steps = mix(wide, stepped(wide + .35 * torn + .5, .155, .10) - .5, .92 * crisp) + .42 * torn * rough;
  let d = join(big - .62 * steps, small - .52 * steps, mix(.10, .22, dust));
  // The cliff over the neck is nearly sheer and the opposite slope is terraced.
  if (rough > .02) d -= rough * (.038 + .045 * crisp) * layered(x * 6.5, y * 6.5, z * 6.5, 3, 211, .55);
  d = carve(d, bowl(x, y, z, HATMEHIT, .56), .07);
  d = carve(d, bowl(x, y, z, [-1.62, 1.16, .52], .22), .05);
  d = carve(d, bowl(x, y, z, [1.26, 1.22, -1.36], .46), .06);
  d = carve(d, ellipsoid(x - 2.02, y + .92, z - .16, .30, .62, .62), .06);
  // Steep-walled pits, cut straight down.
  if (y > .2) for (const [p, q, r, deep] of SETH_PITS) {
    const off = size(x - p, z - q);
    if (off < r * 2) {
      const level = big + deep;
      d = carve(d, Math.max(off - r, -level), .018);
    }
  }
  // Dust levels the floors, and boulders stand on it.
  if (dust > .35 && Math.abs(d) < .09) {
    const gap = .145, i = Math.floor(x / gap), j = Math.floor(y / gap), k = Math.floor(z / gap);
    for (let c = k - 1; c <= k + 1; c++) for (let b = j - 1; b <= j + 1; b++) for (let a = i - 1; a <= i + 1; a++) {
      const pick = cellValue(a, b, c, 221);
      if (pick > .30) continue;
      const r = .012 + .030 * (pick / .30) ** 3;
      const away = size(x - (a + .2 + .6 * cellValue(a, b, c, 222)) * gap, y - (b + .2 + .6 * cellValue(a, b, c, 223)) * gap,
        z - (c + .2 + .6 * cellValue(a, b, c, 224)) * gap);
      d = join(d, away - r, .008);
    }
  }
  return d;
};
export const COMET67P: IrregularShape = {
  half: [2.45, 1.95, 2.25], cell: .0205, slack: .10, field: cometField,
  paint(x, y, z, out) {
    const big = shell(body, x, y, z), small = shell(head, x, y, z);
    const dust = dusty(x, y, z, big, small);
    const depth = Math.min(big, small);
    const mottle = layered(x * 3.1, y * 3.1, z * 3.1, 4, 231);
    out[0] = clamp(.46 + .16 * mottle + .10 * dust - .07 * ramp(mottle, .1, .35), 0, 1);
    out[1] = clamp(dust * 1.1, 0, 1);
    out[2] = clamp(.5 + .4 * noise(x * .8, y * .8, z * .8, 241) - .22 * ramp(y, .2, .6) * (1 - ramp(Math.max(big, small), .1, .5)), 0, 1);
    out[3] = clamp((depth + .7) / 1.4, 0, 1);
  },
};

export const IRREGULAR_SHAPES = { arrokoth: ARROKOTH, comet67p: COMET67P } satisfies Record<string, IrregularShape>;
export type IrregularShapeId = keyof typeof IRREGULAR_SHAPES;
