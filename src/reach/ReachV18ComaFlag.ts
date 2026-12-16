declare const __REACH_V18_INTEGRATION_COMA__: boolean | undefined;

/**
 * Coma Cluster destination (Inside the Crowd). Off unless the integration-candidate build sets
 * __REACH_V18_INTEGRATION_COMA__ and ships a DESI-only population pack (no blended literature tables).
 */
export const REACH_V18_INTEGRATION_COMA: boolean =
  typeof __REACH_V18_INTEGRATION_COMA__ !== 'undefined' && __REACH_V18_INTEGRATION_COMA__;