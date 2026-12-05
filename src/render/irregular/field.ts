/**
 * Small toolkit for authoring solid shapes as fields: negative inside, zero on the surface, and close to the
 * distance in kilometres nearby. Only integer hashing and plain arithmetic, so a shape is rebuilt bit for bit.
 */
export const clamp = (x: number, low: number, high: number) => Math.min(high, Math.max(low, x));
export const ramp = (x: number, from: number, to: number) => {
  const t = clamp((x - from) / (to - from), 0, 1);
  return t * t * (3 - 2 * t);
};
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Length of a vector. Math.hypot is several times slower. */
export const size = (x: number, y: number, z = 0) => Math.sqrt(x * x + y * y + z * z);

/** Union with a fillet about `soft` kilometres wide. */
export function join(a: number, b: number, soft: number): number {
  const h = Math.max(soft - Math.abs(a - b), 0) / soft;
  return Math.min(a, b) - h * h * soft * .25;
}
/** Removes `cut` from `solid`, with a rounded lip. */
export const carve = (solid: number, cut: number, soft: number) => -join(-solid, cut, soft);

export function ellipsoid(x: number, y: number, z: number, a: number, b: number, c: number): number {
  const near = size(x / a, y / b, z / c);
  return near < 1e-6 ? -Math.min(a, b, c) : near * (near - 1) / size(x / (a * a), y / (b * b), z / (c * c));
}

/** Random value in 0..1 for one lattice cell. */
export function cellValue(x: number, y: number, z: number, seed: number): number {
  let h = Math.imul(x, 0x27d4eb2d) ^ Math.imul(y, 0x165667b1) ^ Math.imul(z, 0x9e3779b1) ^ Math.imul(seed, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

/** Smooth noise in -0.5..0.5 with features about one unit across. */
export function noise(x: number, y: number, z: number, seed: number): number {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
  let u = x - i, v = y - j, w = z - k;
  u = u * u * u * (u * (u * 6 - 15) + 10);
  v = v * v * v * (v * (v * 6 - 15) + 10);
  w = w * w * w * (w * (w * 6 - 15) + 10);
  const row = (b: number, c: number) => mix(cellValue(i, b, c, seed), cellValue(i + 1, b, c, seed), u);
  return mix(mix(row(j, k), row(j + 1, k), v), mix(row(j, k + 1), row(j + 1, k + 1), v), w) - .5;
}
export function layered(x: number, y: number, z: number, octaves: number, seed: number, gain = .5): number {
  let sum = 0, weight = 1;
  for (let i = 0; i < octaves; i++) {
    sum += weight * noise(x, y, z, seed + i);
    const turn = 1.62 * y + 1.21 * z, lift = -1.62 * x + .73 * y - .97 * z;
    z = -1.21 * x - .97 * y + 1.30 * z + 5.3; x = turn + 11.7; y = lift + 3.1;
    weight *= gain;
  }
  return sum;
}
