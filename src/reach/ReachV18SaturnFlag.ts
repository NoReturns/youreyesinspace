declare const __REACH_V18_INTEGRATION_SATURN__: boolean | undefined;

/**
 * Stage 03D: Saturn's reconstructed rings (S1 sheet and B-ring sector) in place of the production ring annulus, and the
 * Treatment C A-ring traversal as its own encounter after Saturn. Off unless the integration-candidate build sets
 * __REACH_V18_INTEGRATION_SATURN__. Ordinary builds keep the production rings and the accepted itinerary.
 */
export const REACH_V18_INTEGRATION_SATURN: boolean =
  typeof __REACH_V18_INTEGRATION_SATURN__ !== 'undefined' && __REACH_V18_INTEGRATION_SATURN__;
