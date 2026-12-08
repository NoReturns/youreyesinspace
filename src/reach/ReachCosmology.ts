import { C_KM_S } from '../core/constants';
import { convertReachDistance, type ReachDistance } from './ReachDistanceUnits';

export const REACH_REFERENCE_COSMOLOGY = Object.freeze({
  id: 'flat-lambda-cdm-70-030-v1',
  hubbleKmPerSecondPerMpc: 70,
  omegaMatter: 0.30,
  omegaLambda: 0.70,
  scaleFactorAtObservation: 1,
  radiation: 'omitted',
} as const);

type CosmologicalDistance<Convention extends string> = ReachDistance<'Mpc'> & Readonly<{ convention: Convention }>;

export type ReachCosmologicalDistances = Readonly<{
  cosmologyId: typeof REACH_REFERENCE_COSMOLOGY.id;
  lookbackTime: Readonly<{ value: number; unit: 'Gyr' }>;
  lightTravel: CosmologicalDistance<'light-travel'>;
  comoving: CosmologicalDistance<'present-epoch-comoving'>;
  luminosity: CosmologicalDistance<'luminosity'>;
  angularDiameter: CosmologicalDistance<'angular-diameter'>;
}>;

const INTEGRATION_TOLERANCE = 1e-13;

function integrate(integrand: (x: number) => number): number {
  function refine(a: number, b: number, fa: number, fm: number, fb: number,
    whole: number, tolerance: number, depth: number): number {
    const mid = (a + b) / 2;
    const leftMid = integrand((a + mid) / 2);
    const rightMid = integrand((mid + b) / 2);
    const left = (mid - a) * (fa + 4 * leftMid + fm) / 6;
    const right = (b - mid) * (fm + 4 * rightMid + fb) / 6;
    const delta = left + right - whole;
    if (Math.abs(delta) <= 15 * tolerance) return left + right + delta / 15;
    if (depth === 0) throw new RangeError('Cosmological integral did not converge');
    return refine(a, mid, fa, leftMid, fm, left, tolerance / 2, depth - 1)
      + refine(mid, b, fm, rightMid, fb, right, tolerance / 2, depth - 1);
  }
  const a = integrand(0);
  const m = integrand(0.5);
  const b = integrand(1);
  return refine(0, 1, a, m, b, (a + 4 * m + b) / 6, INTEGRATION_TOLERANCE, 20);
}

/** Hogg's flat FLRW measures relative to Earth today, with no radiation term. */
export function reachCosmologicalDistances(redshift: number): ReachCosmologicalDistances {
  if (!Number.isFinite(redshift) || redshift < 0)
    throw new RangeError('Cosmological redshift must be finite and nonnegative');

  const { id, hubbleKmPerSecondPerMpc, omegaMatter, omegaLambda } = REACH_REFERENCE_COSMOLOGY;
  const expansion = 1 + redshift;
  const root = Math.sqrt(expansion);
  // u = sqrt(scale factor). Integrate on [0, 1] across the u interval.
  // This keeps the integrands smooth at high z and avoids cancellation near z=0.
  const widthNumerator = redshift / root;
  const span = widthNumerator / (root + 1);
  const u = (t: number) => 1 - span * t;
  const weight = (t: number) => 1 / Math.sqrt(omegaMatter + omegaLambda * u(t) ** 6);
  const hubbleDistance = C_KM_S / hubbleKmPerSecondPerMpc;
  const scale = 2 * hubbleDistance / (root + 1) * widthNumerator;
  const comoving = scale * integrate(weight);
  const lightTravel = scale * integrate(t => weight(t) * u(t) ** 2);
  const luminosity = comoving * expansion;
  if (!Number.isFinite(luminosity)) throw new RangeError('Luminosity distance is outside the numeric range');

  return {
    cosmologyId: id,
    lookbackTime: {
      value: convertReachDistance({ value: lightTravel, unit: 'Mpc' }, 'ly').value / 1e9,
      unit: 'Gyr',
    },
    lightTravel: { value: lightTravel, unit: 'Mpc', convention: 'light-travel' },
    comoving: { value: comoving, unit: 'Mpc', convention: 'present-epoch-comoving' },
    luminosity: { value: luminosity, unit: 'Mpc', convention: 'luminosity' },
    angularDiameter: { value: comoving / expansion, unit: 'Mpc', convention: 'angular-diameter' },
  };
}
