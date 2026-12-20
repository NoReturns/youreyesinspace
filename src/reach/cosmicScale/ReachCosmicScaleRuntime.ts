import type { ReachVoyageDirector } from '../ReachVoyageDirector';
import type { ReachPanoramaFrame } from '../ReachPanorama';
import { createCosmicScaleFinale, type CosmicScaleFinaleHandle } from './ReachCosmicScaleFinale';

/** Application surface required to drive the accepted R3 cosmic-scale presentation in production. */
export interface CosmicScaleHost {
  readonly time: { jd: number; advance(dt: number): void };
  readonly camera: unknown;
  readonly universe: unknown;
  readonly engine: { render(): void; width: number; height: number; camera: { fov: number }; renderer: unknown };
  readonly panorama: import('../ReachPanorama').ReachPanoramaContract | null;
  readonly reach: ReachVoyageDirector | null;
  galaxyBoost: number;
  galaxySprites: { mat: { uniforms: Record<string, { value: number; base?: number }> } };
  farSprites: { mat: { uniforms: Record<string, { value: number; base?: number }> } }[];
  starPoints: { mat: unknown };
  procPoints: { views: { mat: unknown }[] };
  clouds: Map<number, unknown>;
  readonly bodies: { byId: Map<string, { apparentRadiusPx?: number }> };
  cosmicFinaleRef: CosmicScaleFinaleHandle | null;
  setCosmicFinaleRef(value: CosmicScaleFinaleHandle | null): void;
}

export function syncPrimaryCosmicScale(
  host: CosmicScaleHost,
  shared: { finale?: number } | null,
  dt: number,
): CosmicScaleFinaleHandle | null {
  const director = host.reach;
  if (!director) return host.cosmicFinaleRef;
  if (director.cosmicScaleActive) {
    let finale = director.cosmicScalePresentation ?? host.cosmicFinaleRef;
    if (!finale) {
      finale = createCosmicScaleFinale(
        { ...director.cosmicScaleClock.durations, start: director.cosmicScaleClock.elapsed },
        host.panorama,
      );
      director.attachCosmicScalePresentation(finale);
      host.setCosmicFinaleRef(finale);
    }
    finale.tick(dt, shared, host);
    if (finale.presentationError) director.noteCosmicScaleAssetFailure();
    return finale;
  }
  if (host.cosmicFinaleRef || director.cosmicScalePresentation) {
    host.cosmicFinaleRef?.dispose();
    director.detachCosmicScalePresentation();
    host.setCosmicFinaleRef(null);
  }
  return null;
}

export function syncFollowerCosmicScale(
  host: CosmicScaleHost,
  shared: ReachPanoramaFrame | null,
  dt: number,
): CosmicScaleFinaleHandle | null {
  if (!shared || shared.finale === undefined || !shared.finaleDurations) {
    if (host.cosmicFinaleRef) {
      host.cosmicFinaleRef.dispose();
      host.setCosmicFinaleRef(null);
    }
    return null;
  }
  let finale = host.cosmicFinaleRef;
  if (!finale) {
    finale = createCosmicScaleFinale(
      { ...shared.finaleDurations, start: shared.finale },
      host.panorama,
    );
    host.setCosmicFinaleRef(finale);
  }
  finale.tick(dt, shared, host);
  return finale;
}

export function cosmicScaleOrbitLineScale(finale: CosmicScaleFinaleHandle | null, charikloLines: number): number {
  return (finale?.lines ?? 1) * charikloLines;
}