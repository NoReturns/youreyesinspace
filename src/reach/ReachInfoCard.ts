import type { ReachDestinationRef, ReachStop } from './ReachDestinations';

const EDGE_INSET_PX = 32;
const VERTICAL_INSET_PX = 48;
const SUBJECT_GAP_PX = 16;

export type ReachInfoSide = 'left' | 'right';
export interface ReachInfoPlacement {
  side: ReachInfoSide;
  vertical: 'center' | 'top' | 'bottom';
  width: number;
  availableHeight: number;
  edgeInset: number;
  verticalInset: number;
}

export interface ReachObservation {
  stop: ReachStop;
  elapsed: number;
  remaining: number;
  departing: boolean;
  departureFadeLimit?: number;
}

export function reachInfoTarget(observation: ReachObservation | null, primary: boolean,
  resolve: (stop: ReachStop) => ReachDestinationRef): ReachDestinationRef | null {
  return primary && observation ? resolve(observation.stop) : null;
}

export function reachInfoSide(projectedX: number, previous: ReachInfoSide | null): ReachInfoSide {
  if (projectedX < -0.18) return 'right';
  if (projectedX > -0.06) return 'left';
  return previous ?? 'left';
}

export function reachInfoPlacement(projectedX: number, projectedY: number, radiusPx: number,
  viewportWidth: number, viewportHeight: number, previous: ReachInfoSide | null): ReachInfoPlacement {
  const side = reachInfoSide(projectedX, previous);
  const x = (projectedX + 1) * viewportWidth / 2;
  const y = (1 - projectedY) * viewportHeight / 2;
  const edgeInset = Math.min(EDGE_INSET_PX, viewportWidth / 4);
  const verticalInset = Math.min(VERTICAL_INSET_PX, viewportHeight / 4);
  const maxWidth = Math.min(400, viewportWidth - 2 * edgeInset);
  const maxHeight = viewportHeight - 2 * verticalInset;
  const clearance = (side === 'left' ? x : viewportWidth - x) - radiusPx - edgeInset - SUBJECT_GAP_PX;
  if (clearance >= 160) return { side, vertical: 'center', width: Math.min(maxWidth, clearance),
    availableHeight: Math.max(0, maxHeight - 16), edgeInset, verticalInset };
  const above = y - radiusPx - verticalInset - SUBJECT_GAP_PX;
  const below = viewportHeight - y - radiusPx - verticalInset - SUBJECT_GAP_PX;
  return { side, vertical: above >= below ? 'top' : 'bottom', edgeInset, verticalInset,
    width: Math.min(maxWidth, viewportWidth / 2 - edgeInset),
    availableHeight: Math.min(maxHeight, Math.max(80, above, below)) };
}

/** Stage 1 composition reserves the left edge across the entire authored shot. */
export function reachStage1ReviewInfoPlacement(viewportWidth: number, viewportHeight: number): ReachInfoPlacement {
  const edgeInset = Math.min(EDGE_INSET_PX, viewportWidth / 4);
  const verticalInset = Math.min(VERTICAL_INSET_PX, viewportHeight / 4);
  return { side: 'left', vertical: 'center', width: Math.min(340, viewportWidth - 2 * edgeInset),
    availableHeight: Math.max(0, viewportHeight - 2 * verticalInset), edgeInset, verticalInset };
}

export function reachInfoOpacity(observation: ReachObservation | null): number {
  if (!observation) return 0;
  const duration = observation.elapsed + observation.remaining;
  if (duration <= 0) return 0;
  const fadeDuration = Math.min(5, duration / 4);
  const departureFade = Math.min(fadeDuration, observation.departureFadeLimit ?? fadeDuration);
  return Math.max(0, Math.min(1, observation.elapsed / fadeDuration,
    observation.departing ? observation.remaining / departureFade : 1));
}
