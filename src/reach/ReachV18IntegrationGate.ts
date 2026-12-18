import { REACH_LOCAL_ROUTE_ID } from './ReachNavigation';
import { REACH_METRIC_ROUTE_BASELINE_STOP_COUNT } from './JourneyState';
import { REACH_V18_BATCH1 } from './ReachV18Batch1Flag';
import { REACH_V18_BATCH2 } from './ReachV18Batch2Flag';
import { REACH_V18_BATCH3 } from './ReachV18Batch3Flag';
import { REACH_V18_INTEGRATION_COMA } from './ReachV18ComaFlag';
import { REACH_V18_INTEGRATION_SATURN } from './ReachV18SaturnFlag';

declare const __REACH_V18_INTEGRATION_CANDIDATE__: boolean | undefined;
declare const __REACH_V18_PRODUCTION_SUCCESSOR__: boolean | undefined;
declare const __REACH_COSMIC_SCALE_FINALE__: boolean | undefined;

/** Release-intended integration bundle (Batches 1–3 successor); still not ordinary production entry. */
export const REACH_V18_INTEGRATION_CANDIDATE: boolean =
  typeof __REACH_V18_INTEGRATION_CANDIDATE__ !== 'undefined' && __REACH_V18_INTEGRATION_CANDIDATE__;
/** Ordinary production package with the 259-stop V18 successor active (no planner-only integration gate). */
export const REACH_V18_PRODUCTION_SUCCESSOR: boolean =
  typeof __REACH_V18_PRODUCTION_SUCCESSOR__ !== 'undefined' && __REACH_V18_PRODUCTION_SUCCESSOR__;
/** V18 successor presentations (stellar, survey, Saturn traversal, Boötes/Coma) on production or integration builds. */
export const REACH_V18_SUCCESSOR_RUNTIME: boolean =
  REACH_V18_INTEGRATION_CANDIDATE || REACH_V18_PRODUCTION_SUCCESSOR;
/** FINALE-04 production integration: accepted R3 presentation after terminal-stop return to Earth. */
export const REACH_COSMIC_SCALE_FINALE: boolean =
  typeof __REACH_COSMIC_SCALE_FINALE__ !== 'undefined' && __REACH_COSMIC_SCALE_FINALE__;

/** Isolated 257/258-stop successor remains development-gated until owner authorizes production catalogue activation. */
export const REACH_V18_INTEGRATION_SUCCESSOR_ACTIVE: boolean =
  REACH_V18_BATCH1 && REACH_V18_BATCH2 && REACH_V18_BATCH3;

/** Closed Batches 1–3 insertions only. Coma (+1) when integration coma flag is enabled and DESI-only pack ships;
 * Saturn's A-ring traversal (+1) when the Stage 03D flag is enabled. */
export const REACH_V18_SUCCESSOR_STOP_COUNT: number = 250 + 7 + (REACH_V18_INTEGRATION_COMA ? 1 : 0) + (REACH_V18_INTEGRATION_SATURN ? 1 : 0);

export const REACH_V18_INTEGRATION_ITINERARY_VERSION = 10;

export function reachV18IntegrationRouteId(routeId: string): boolean {
  return routeId === REACH_LOCAL_ROUTE_ID;
}

/** Production bundles without all three batch flags keep the 250-stop baseline stop count. */
export function reachV18ProductionItineraryLocked(stopCount: number): boolean {
  return stopCount === REACH_METRIC_ROUTE_BASELINE_STOP_COUNT || !REACH_V18_INTEGRATION_SUCCESSOR_ACTIVE;
}