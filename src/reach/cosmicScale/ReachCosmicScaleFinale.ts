import type { ReachPanoramaContract } from '../ReachPanorama';
// Accepted R3 sources promoted verbatim from FINALE-02 development.
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-expect-error JavaScript module without generated types
import { createFinale } from './finale.js';
// @ts-expect-error JavaScript module without generated types
import { DEFAULTS, parseProfile } from './path.js';

export type CosmicScaleDurations = { outward: number; observation: number; back: number; speed?: number; start?: number };

export interface CosmicScaleFinaleConfig {
  enabled: boolean;
  durations: CosmicScaleDurations;
  /** When assets fail to load, skip the finale instead of blocking the voyage. */
  allowSkipOnError: boolean;
  expeditionFinaleLifecycle: boolean;
}

export interface CosmicScaleFinaleHandle {
  readonly seconds: number;
  readonly covers: boolean;
  readonly lines: number;
  readonly presentationError: string | null;
  readonly presentationReady: boolean;
  tick(dt: number, shared: { finale?: number } | null, app: unknown): void;
  move(app: unknown): void;
  sense(app: unknown): void;
  draw(app: unknown): void;
  dispose(): void;
}

export function profileFromDurations(durations: CosmicScaleDurations): string {
  const start = durations.start ?? 0;
  return `cosmic-${durations.outward}-${durations.observation}-${durations.back}-x1-s${start}`;
}

export function createCosmicScaleFinale(
  profileOrDurations: string | CosmicScaleDurations,
  panorama: ReachPanoramaContract | null,
): CosmicScaleFinaleHandle {
  const profile = typeof profileOrDurations === 'string'
    ? profileOrDurations
    : profileFromDurations(profileOrDurations);
  return createFinale(profile, panorama) as CosmicScaleFinaleHandle;
}

export { DEFAULTS, parseProfile };