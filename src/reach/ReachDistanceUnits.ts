import { AU_KM, C_KM_S, DAY_S, YEAR_D } from '../core/constants';

// IAU nominal parsec and Julian light-year. Legacy renderer constants are rounded.
const SECONDS_PER_JULIAN_YEAR = DAY_S * YEAR_D;
const KM_PER_PARSEC = AU_KM * 648_000 / Math.PI;
const KM_PER_UNIT = {
  km: 1,
  AU: AU_KM,
  ly: C_KM_S * SECONDS_PER_JULIAN_YEAR,
  pc: KM_PER_PARSEC,
  kpc: 1e3 * KM_PER_PARSEC,
  Mpc: 1e6 * KM_PER_PARSEC,
  Gpc: 1e9 * KM_PER_PARSEC,
} as const;

export type ReachDistanceUnit = keyof typeof KM_PER_UNIT;
export type ReachDistance<Unit extends ReachDistanceUnit = ReachDistanceUnit> = Readonly<{
  value: number;
  unit: Unit;
}>;

export function convertReachDistance<Unit extends ReachDistanceUnit>(
  distance: ReachDistance, unit: Unit,
): ReachDistance<Unit> {
  if (!Object.hasOwn(KM_PER_UNIT, distance.unit) || !Object.hasOwn(KM_PER_UNIT, unit))
    throw new RangeError('Invalid distance unit');
  if (!Number.isFinite(distance.value) || distance.value < 0)
    throw new RangeError('Distance must be finite and nonnegative');
  const value = distance.value * (KM_PER_UNIT[distance.unit] / KM_PER_UNIT[unit]);
  if (!Number.isFinite(value) || (value === 0 && distance.value > 0))
    throw new RangeError('Converted distance is outside the numeric range');
  return { value, unit };
}
