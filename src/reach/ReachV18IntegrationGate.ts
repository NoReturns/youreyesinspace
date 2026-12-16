import { REACH_LOCAL_ROUTE_ID } from './ReachNavigation';
import { REACH_METRIC_ROUTE_BASELINE_STOP_COUNT } from './JourneyState';
import { REACH_V18_BATCH1 } from './ReachV18Batch1Flag';
import { REACH_V18_BATCH2 } from './ReachV18Batch2Flag';
import { REACH_V18_BATCH3 } from './ReachV18Batch3Flag';

/** Isolated 257-stop successor remains development-gated until owner authorizes production catalogue activation. */
export const REACH_V18_INTEGRATION_SUCCESSOR_ACTIVE: boolean =
  REACH_V18_BATCH1 && REACH_V18_BATCH2 && REACH_V18_BATCH3;

export const REACH_V18_INTEGRATION_ITINERARY_VERSION = 10;

export function reachV18IntegrationRouteId(routeId: string): boolean {
  return routeId === REACH_LOCAL_ROUTE_ID;
}

/** Production bundles without all three batch flags keep the 250-stop baseline stop count. */
export function reachV18ProductionItineraryLocked(stopCount: number): boolean {
  return stopCount === REACH_METRIC_ROUTE_BASELINE_STOP_COUNT || !REACH_V18_INTEGRATION_SUCCESSOR_ACTIVE;
}