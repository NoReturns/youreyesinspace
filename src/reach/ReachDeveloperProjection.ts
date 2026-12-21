import type { ReachPanoramaContract } from './ReachPanorama';

interface DeveloperProjectionContract {
  schema: 1;
  mode: 'cylindrical';
  sessionId: string;
}

/**
 * An ordinary URL cannot select the experimental renderer. A development build
 * and a frozen document-start bootstrap object must both opt in. Stage A2 may
 * inject this object into disposable WebView2 documents before navigation.
 */
export function readReachDeveloperProjection(panorama: ReachPanoramaContract | null):
  'rectilinear' | 'cylindrical' {
  const value = (window as Window & { __reachDeveloperProjection?: unknown }).__reachDeveloperProjection;
  if (value === undefined) return 'rectilinear';
  if (!(import.meta.env.DEV || import.meta.env.VITE_REACH_CYLINDRICAL_DEV === '1'))
    throw new Error('Cylindrical projection requires a developer build');
  if (!panorama || typeof value !== 'object' || value === null || !Object.isFrozen(value))
    throw new Error('Invalid developer cylindrical bootstrap');
  const contract = value as Partial<DeveloperProjectionContract>;
  if (contract.schema !== 1 || contract.mode !== 'cylindrical'
    || contract.sessionId !== panorama.sessionId)
    throw new Error('Developer cylindrical bootstrap disagrees with panorama session');
  return 'cylindrical';
}
