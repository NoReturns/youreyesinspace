import { clamp, size } from './field';

/** One authored body. Everything is in its own axes: y is the spin pole and x runs along the long axis. */
export interface IrregularShape {
  /** Half-size of a box around the body, km. */
  half: readonly [number, number, number];
  /** Spacing of the sampling grid, km. */
  cell: number;
  /** How far `field` may differ from the true distance, km. */
  slack: number;
  /** Negative inside the body. Any topology is allowed: necks, overhangs, arches or separate pieces. */
  field(x: number, y: number, z: number): number;
  /** Surface values 0..1: brightness, smooth ground, redness, and a depth coordinate for exposed layers. */
  paint(x: number, y: number, z: number, out: Float32Array): void;
}

export interface IrregularMeshData {
  position: Float32Array;
  /** Normal in xyz, and in w how much of the sky is open. */
  normal: Int16Array;
  paint: Uint8Array;
  index: Uint32Array;
}

const BLOCK = 8;

/**
 * Surface nets over the cells the surface passes through. Vertices are then moved onto the true surface, so a
 * modest grid gives clean silhouettes. The result depends only on the shape.
 */
export function meshIrregularShape(shape: IrregularShape): IrregularMeshData {
  const { half, cell, slack, field } = shape;
  const [nx, ny, nz] = half.map(h => Math.ceil(2 * (h + 2 * cell) / cell / BLOCK) * BLOCK + 1);
  const [ox, oy, oz] = [nx, ny, nz].map(n => -(n - 1) / 2 * cell);
  const row = nx, slab = nx * ny;
  const samples = new Float32Array(nx * ny * nz).fill(NaN);
  const cells = new Int32Array(nx * ny * nz).fill(-1);
  const blocks: number[] = [];
  const reach = BLOCK * cell * Math.sqrt(3) / 2 * 1.25 + slack;
  const taken = new Set<number>();
  const take = (i: number, j: number, k: number) => {
    const key = i + j * row + k * slab;
    if (i < 0 || j < 0 || k < 0 || i >= nx - 1 || j >= ny - 1 || k >= nz - 1 || taken.has(key)) return;
    taken.add(key);
    blocks.push(i, j, k);
    for (let c = k; c <= k + BLOCK; c++) for (let b = j; b <= j + BLOCK; b++) for (let a = i; a <= i + BLOCK; a++) {
      const at = a + b * row + c * slab;
      if (Number.isNaN(samples[at])) samples[at] = field(ox + a * cell, oy + b * cell, oz + c * cell);
    }
  };
  for (let k = 0; k < nz - 1; k += BLOCK) for (let j = 0; j < ny - 1; j += BLOCK) for (let i = 0; i < nx - 1; i += BLOCK)
    if (Math.abs(field(ox + (i + BLOCK / 2) * cell, oy + (j + BLOCK / 2) * cell, oz + (k + BLOCK / 2) * cell)) <= reach) take(i, j, k);
  // Follow the surface wherever it crosses into a block the estimate skipped, so it cannot have holes.
  for (let n = 0; n < blocks.length; n += 3) {
    const at = [blocks[n], blocks[n + 1], blocks[n + 2]], jump = [1, row, slab];
    for (let axis = 0; axis < 3; axis++) for (const side of [0, BLOCK]) {
      const u = jump[(axis + 1) % 3], v = jump[(axis + 2) % 3];
      const from = at[0] + at[1] * row + at[2] * slab + side * jump[axis], first = samples[from] < 0;
      let crossed = false;
      for (let p = 0; p <= BLOCK && !crossed; p++) for (let q = 0; q <= BLOCK; q++)
        if (samples[from + p * u + q * v] < 0 !== first) { crossed = true; break; }
      if (!crossed) continue;
      const next = at.slice();
      next[axis] += side ? BLOCK : -BLOCK;
      take(next[0], next[1], next[2]);
    }
  }

  const position: number[] = [], normal: number[] = [], paint: number[] = [], index: number[] = [];
  const values = new Float32Array(4), s = new Float64Array(8);
  const step = cell * .6;
  for (let n = 0; n < blocks.length; n += 3)
    for (let c = blocks[n + 2]; c < blocks[n + 2] + BLOCK; c++)
      for (let b = blocks[n + 1]; b < blocks[n + 1] + BLOCK; b++)
        for (let a = blocks[n]; a < blocks[n] + BLOCK; a++) {
          const at = a + b * row + c * slab;
          let inside = 0;
          for (let q = 0; q < 8; q++) {
            s[q] = samples[at + (q & 1) + ((q >> 1) & 1) * row + (q >> 2) * slab];
            if (s[q] < 0) inside++;
          }
          if (inside === 0 || inside === 8) continue;
          let x = 0, y = 0, z = 0, count = 0;
          for (let q = 0; q < 8; q++) for (const bit of [1, 2, 4]) {
            if (q & bit || s[q] < 0 === s[q | bit] < 0) continue;
            const t = s[q] / (s[q] - s[q | bit]);
            x += (q & 1) + (bit === 1 ? t : 0);
            y += ((q >> 1) & 1) + (bit === 2 ? t : 0);
            z += (q >> 2) + (bit === 4 ? t : 0);
            count++;
          }
          x = ox + (a + x / count) * cell; y = oy + (b + y / count) * cell; z = oz + (c + z / count) * cell;
          const left = x, low = y, front = z;
          let gx = 0, gy = 0, gz = 0;
          for (let pass = 0; pass < 2; pass++) {
            // Four corners of a tetrahedron give the gradient and the value together.
            const p = field(x + step, y - step, z - step), q = field(x - step, y - step, z + step);
            const r = field(x - step, y + step, z - step), t = field(x + step, y + step, z + step);
            gx = p - q - r + t; gy = -p - q + r + t; gz = -p + q - r + t;
            const slope = size(gx, gy, gz) || 1;
            if (pass === 0) {
              const move = clamp((p + q + r + t) / 4 / (slope / (4 * step)), -cell, cell) / slope;
              x = clamp(x - gx * move, left - cell / 2, left + cell / 2);
              y = clamp(y - gy * move, low - cell / 2, low + cell / 2);
              z = clamp(z - gz * move, front - cell / 2, front + cell / 2);
            }
            gx /= slope; gy /= slope; gz /= slope;
          }
          let shut = 0;
          for (let r = 1, weight = .5; r <= 4; r++, weight *= .62) {
            const far = cell * 2.2 ** r;
            shut += weight * clamp(1 - field(x + gx * far, y + gy * far, z + gz * far) / far, 0, 1);
          }
          shape.paint(x, y, z, values);
          cells[at] = position.length / 3;
          position.push(x, y, z);
          normal.push(gx * 32767, gy * 32767, gz * 32767, clamp(1 - shut, 0, 1) * 32767);
          for (const v of values) paint.push(Math.round(clamp(v, 0, 1) * 255));
        }

  // One quad for every grid edge that crosses the surface.
  const jump = [1, row, slab];
  for (let n = 0; n < blocks.length; n += 3)
    for (let c = blocks[n + 2]; c < blocks[n + 2] + BLOCK; c++)
      for (let b = blocks[n + 1]; b < blocks[n + 1] + BLOCK; b++)
        for (let a = blocks[n]; a < blocks[n] + BLOCK; a++) {
          const at = a + b * row + c * slab, here = samples[at] < 0;
          for (let axis = 0; axis < 3; axis++) {
            if (here === samples[at + jump[axis]] < 0) continue;
            const u = jump[(axis + 1) % 3], v = jump[(axis + 2) % 3];
            const p = cells[at], q = cells[at - u], r = cells[at - u - v], t = cells[at - v];
            if (p < 0 || q < 0 || r < 0 || t < 0) continue;
            if (here) index.push(p, q, r, p, r, t);
            else index.push(p, r, q, p, t, r);
          }
        }
  return { position: Float32Array.from(position), normal: Int16Array.from(normal), paint: Uint8Array.from(paint),
    index: Uint32Array.from(index) };
}
