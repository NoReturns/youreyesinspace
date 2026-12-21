import type { RecipeChannel } from './ReachRecipeRevisions';

// This module must stay free of runtime imports. ReachRecipeRevisions reads it while initializing, inside an
// import cycle that includes ReachStellarPhotosphereIntegration and ReachV18IntegrationGate; a value taken from
// either of those can still be unset at that point, which silently drops the stellar recipes from the registry.
declare const __REACH_V18_INTEGRATION_CANDIDATE__: boolean | undefined;
declare const __REACH_V18_PRODUCTION_SUCCESSOR__: boolean | undefined;
/** Same condition as REACH_V18_SUCCESSOR_RUNTIME in ReachV18IntegrationGate. */
export const STELLAR_REVISIONS_ENABLED: boolean =
  (typeof __REACH_V18_INTEGRATION_CANDIDATE__ !== 'undefined' && __REACH_V18_INTEGRATION_CANDIDATE__)
  || (typeof __REACH_V18_PRODUCTION_SUCCESSOR__ !== 'undefined' && __REACH_V18_PRODUCTION_SUCCESSOR__);

/** Accepted photosphere revision of each integrated star. */
export const STELLAR_PHOTOSPHERE_REVISIONS = Object.freeze({
  'star:c80155': 2,
  sun: 2,
  'star:c15247': 1,
  'star:c29786': 1,
});
export type IntegratedStellarDestinationId = keyof typeof STELLAR_PHOTOSPHERE_REVISIONS;
export const INTEGRATED_STELLAR_DESTINATIONS = Object.freeze(
  Object.keys(STELLAR_PHOTOSPHERE_REVISIONS) as IntegratedStellarDestinationId[]);

export function isIntegratedStellarDestination(destinationId: string): destinationId is IntegratedStellarDestinationId {
  return Object.hasOwn(STELLAR_PHOTOSPHERE_REVISIONS, destinationId);
}

/** Accepted S2 recipe revision for a new visit on the V18 successor (`accepted` channel). */
export function integrationStellarRecipeRevision(destinationId: string, channel: RecipeChannel): number | undefined {
  if (!STELLAR_REVISIONS_ENABLED || channel !== 'accepted' || !isIntegratedStellarDestination(destinationId)) return undefined;
  return STELLAR_PHOTOSPHERE_REVISIONS[destinationId];
}
