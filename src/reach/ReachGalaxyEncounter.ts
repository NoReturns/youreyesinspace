import { Vector3 } from 'three';
import type { GalaxyIndex } from '../galaxy/galaxies';
import type { GalaxyModel } from '../galaxy/GalaxyModel';
import type { ReachStop } from './ReachDestinations';
import { PARSEC_KM } from '../core/constants';

/** Canonical existing GalaxyModel IDs; catalogue only, never a search/fallback match. */
export function reachGalaxyIndex(galaxies: GalaxyIndex, id: string): number {
  const index = /^g(0|[1-9]\d*)$/.test(id) ? Number(id.slice(1)) : -1;
  if (!Number.isSafeInteger(index) || index < 0 || index >= galaxies.catalogCount)
    throw new Error(`Reach galaxy missing: ${id}`);
  return index;
}

/** Same incoming/normal blend as App.goToGalaxy, with FOV and morphology-aware scale.
 * All positions/radii passed to the camera are km; model basis/centre remain scene pc.
 */
export function reachGalaxyVantage(model: GalaxyModel, fromCenter: Vector3, verticalFovRad: number,
  presentation?: ReachStop['galaxyPresentation']): {
  direction: Vector3; distanceKm: number; up?: Vector3;
} {
  if (!(verticalFovRad > 0 && verticalFovRad < Math.PI)) throw new Error('Invalid galaxy observation FOV');
  const normal = new Vector3().setFromMatrix3Column(model.basis, 1).normalize();
  // Give authored silhouettes and arms room inside the primary panorama slice.
  const fraction = presentation === 'edge-on' ? 0.36 : presentation === 'face-on' ? 0.29
    : model.p.type === 'E' ? 0.32 : model.p.type === 'Irr' ? 0.38 : 0.42;
  const distanceKm = model.radius * PARSEC_KM / Math.sin(Math.atan(fraction * Math.tan(verticalFovRad / 2)));
  if (presentation) {
    const discAxis = new Vector3().setFromMatrix3Column(model.basis, 2).normalize();
    if (presentation === 'face-on') return { direction: normal, distanceKm, up: discAxis };
    // A small elevation lets the disc read as a thin sheet against the sky.
    const direction = discAxis.addScaledVector(normal, 0.035).normalize();
    return { direction, distanceKm, up: normal };
  }
  const direction = fromCenter.lengthSq() > 0 ? fromCenter.clone().normalize() : normal.clone();
  if (direction.dot(normal) < 0) normal.negate();
  if (model.p.type !== 'E') direction.lerp(normal, 0.55).normalize();
  return { direction, distanceKm };
}

/** Keep the active named encounter visible within the existing three-cloud budget.
 * Without a galaxy encounter, retain the previous live-cloud order before filling vacancies.
 */
export function reachGalaxyCloudSlots(wanted: ReadonlySet<number>, live: readonly number[], target: number | null): number[] {
  const slots: number[] = target !== null && wanted.has(target) ? [target] : [];
  for (const i of [...live, ...wanted]) {
    if (slots.length === 3) break;
    if (wanted.has(i) && !slots.includes(i)) slots.push(i);
  }
  return slots;
}
