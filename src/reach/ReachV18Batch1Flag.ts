declare const __REACH_V18_BATCH1__: boolean | undefined;
/**
 * Set only by the isolated V18 Batch 1 build (Screensaver DeveloperTools/v18-batch01/build.mjs). Everywhere else
 * the voyage, jump tokens, recipes and timing catalogue are exactly the accepted 250-destination set.
 */
export const REACH_V18_BATCH1: boolean = typeof __REACH_V18_BATCH1__ !== 'undefined' && __REACH_V18_BATCH1__;
