import { REACH_NEARBY_OBSERVATION_RADII, type ReachStop } from './ReachDestinations';
import { BARNARD_PHOTOSPHERE_S2, S2_PHOTOSPHERES, type PhotosphereProfile } from '../render/stellar/PhotosphereProfile';
import { isIntegratedStellarDestination, STELLAR_PHOTOSPHERE_REVISIONS, STELLAR_REVISIONS_ENABLED,
  type IntegratedStellarDestinationId } from './ReachStellarRevisions';
export { integrationStellarRecipeRevision, isIntegratedStellarDestination,
  type IntegratedStellarDestinationId } from './ReachStellarRevisions';

/** Panorama encounter-motion id for the integrated stellar photosphere presentation clock. */
export const STELLAR_PHOTOSPHERE_MOTION_ID = 'stellar-photosphere';

const INTEGRATED = {
  'star:c80155': { profile: BARNARD_PHOTOSPHERE_S2, measured: true as const },
  sun: { profile: S2_PHOTOSPHERES.sol, measured: false as const, nearbyObservationRadii: true as const },
  'star:c15247': { profile: S2_PHOTOSPHERES['epsilon-eridani'], measured: false as const },
  'star:c29786': { profile: S2_PHOTOSPHERES.sirius, measured: false as const },
} satisfies Record<IntegratedStellarDestinationId, { profile: PhotosphereProfile; measured: boolean;
  nearbyObservationRadii?: true }>;

export interface StellarPhotosphereBinding {
  destinationId: IntegratedStellarDestinationId;
  revision: number;
  profile: PhotosphereProfile;
  applyMeasured: boolean;
  observationRadii?: number;
}

export function stellarPhotosphereBinding(destinationId: string, revision: number): StellarPhotosphereBinding | null {
  if (!STELLAR_REVISIONS_ENABLED || !isIntegratedStellarDestination(destinationId)) return null;
  const row = INTEGRATED[destinationId];
  if (STELLAR_PHOTOSPHERE_REVISIONS[destinationId] !== revision) return null;
  return {
    destinationId,
    revision,
    profile: row.profile,
    applyMeasured: row.measured,
    observationRadii: 'nearbyObservationRadii' in row && row.nearbyObservationRadii
      ? REACH_NEARBY_OBSERVATION_RADII : undefined,
  };
}

export function effectiveStarPresentation(stop: ReachStop, revision: number): ReachStop['starPresentation'] {
  const binding = stellarPhotosphereBinding(stop.id, revision);
  if (binding?.observationRadii) {
    return { observationDistanceRadii: binding.observationRadii, surfaceMotion: 0.6, coronaMotion: 0.2, colorWarmth: 0 };
  }
  return stop.starPresentation;
}