import { REACH_NEARBY_OBSERVATION_RADII, type ReachStop } from './ReachDestinations';
import { BARNARD_PHOTOSPHERE_S2, S2_PHOTOSPHERES, type PhotosphereProfile } from '../render/stellar/PhotosphereProfile';
import { REACH_V18_INTEGRATION_CANDIDATE } from './ReachV18IntegrationGate';
import type { RecipeChannel } from './ReachRecipeRevisions';

/** Panorama encounter-motion id for the integrated stellar photosphere presentation clock. */
export const STELLAR_PHOTOSPHERE_MOTION_ID = 'stellar-photosphere';

const INTEGRATED = {
  'star:c80155': { profile: BARNARD_PHOTOSPHERE_S2, revision: 2, measured: true as const },
  sun: { profile: S2_PHOTOSPHERES.sol, revision: 2, measured: false as const, nearbyObservationRadii: true as const },
  'star:c15247': { profile: S2_PHOTOSPHERES['epsilon-eridani'], revision: 1, measured: false as const },
  'star:c29786': { profile: S2_PHOTOSPHERES.sirius, revision: 1, measured: false as const },
} satisfies Record<string, { profile: PhotosphereProfile; revision: number; measured: boolean;
  nearbyObservationRadii?: true }>;

export type IntegratedStellarDestinationId = keyof typeof INTEGRATED;

export function isIntegratedStellarDestination(destinationId: string): destinationId is IntegratedStellarDestinationId {
  return Object.hasOwn(INTEGRATED, destinationId);
}

export interface StellarPhotosphereBinding {
  destinationId: IntegratedStellarDestinationId;
  revision: number;
  profile: PhotosphereProfile;
  applyMeasured: boolean;
  observationRadii?: number;
}

/** Accepted S2 recipe revision for a new visit on the integration candidate (`accepted` channel). */
export function integrationStellarRecipeRevision(destinationId: string, channel: RecipeChannel): number | undefined {
  if (!REACH_V18_INTEGRATION_CANDIDATE || channel !== 'accepted') return undefined;
  if (!isIntegratedStellarDestination(destinationId)) return undefined;
  return INTEGRATED[destinationId].revision;
}

export function stellarPhotosphereBinding(destinationId: string, revision: number): StellarPhotosphereBinding | null {
  if (!REACH_V18_INTEGRATION_CANDIDATE || !isIntegratedStellarDestination(destinationId)) return null;
  const row = INTEGRATED[destinationId];
  if (row.revision !== revision) return null;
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