// Base 2^36 keeps both integer digits exact and the residual finer than 1 cm.
const BLOCK_KM = 2 ** 36;
const MAJOR_BLOCK_KM = BLOCK_KM ** 2;

export type ReachDistanceParts = readonly [majorBlocks: number, blocks: number, remainderKm: number];
export const REACH_ZERO_DISTANCE: ReachDistanceParts = Object.freeze([0, 0, 0]);

export function isReachDistanceParts(value: unknown): value is ReachDistanceParts {
  return Array.isArray(value) && value.length === 3
    && Number.isSafeInteger(value[0]) && value[0] >= 0
    && Number.isSafeInteger(value[1]) && value[1] >= 0 && value[1] < BLOCK_KM
    && Number.isFinite(value[2]) && value[2] >= 0 && value[2] < BLOCK_KM;
}

export function addReachDistance(total: ReachDistanceParts, km: number): ReachDistanceParts {
  if (!Number.isFinite(km) || km < 0) throw new RangeError('Invalid distance increment');
  const remainder = total[2] + km % BLOCK_KM;
  const blocks = total[1] + Math.floor((km % MAJOR_BLOCK_KM) / BLOCK_KM) + Math.floor(remainder / BLOCK_KM);
  const majorBlocks = total[0] + Math.floor(km / MAJOR_BLOCK_KM) + Math.floor(blocks / BLOCK_KM);
  if (!Number.isSafeInteger(majorBlocks)) throw new RangeError('Distance total exceeds supported precision');
  return [majorBlocks, blocks % BLOCK_KM, remainder % BLOCK_KM];
}

/** Legacy callers and the HUD receive a rounded scalar. The split value is authoritative. */
export function reachDistanceKm([major, blocks, remainder]: ReachDistanceParts): number {
  return major * MAJOR_BLOCK_KM + (blocks * BLOCK_KM + remainder);
}

export function compareReachDistance(a: ReachDistanceParts, b: ReachDistanceParts): number {
  return a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
}
