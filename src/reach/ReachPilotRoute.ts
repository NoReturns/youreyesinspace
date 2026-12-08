import { PARSEC_KM } from '../core/constants';
import { StarSystem } from '../core/StarSystem';
import type { Universe } from '../core/Universe';
import { destinationRef, type ReachRoute } from './ReachDestinations';
import { reachGalaxyIndex } from './ReachGalaxyEncounter';
import { REACH_PRODUCTION_ROUTE } from './ReachVoyageDirector';
import { REACH_PILOT_CATALOGUE, reachPilotNavigation } from './ReachPilotAstronomy';
import { REACH_DEEP_CATALOGUE, reachDeepLegacyAnchor } from './ReachDeepCatalogue';
import { REACH_STELLAR_CATALOGUE } from './ReachStellarCatalogue';
import type { ReachKmVector, ReachNavigationPoint } from './ReachNavigation';

const zero: ReachKmVector = [0, 0, 0];

/** Explicit V17 compatibility model for stops outside the calibrated catalogue.
 * A separate orbit evaluator keeps checkpoint validation from changing the visible scene.
 */
export function reachUncalibratedV17Anchors(universe: Universe) {
  const stops = new Map(REACH_PRODUCTION_ROUTE.stops.map(stop => [stop.id, stop]));
  const bodies = new Map<string, { frame: StarSystem; jd: number }>();
  const fixed = new Map<string, ReachNavigationPoint>();
  return (id: string, jd: number): ReachNavigationPoint => {
    const stop = stops.get(id);
    if (!stop) throw new Error(`Unknown V17 legacy waypoint: ${id}`);
    const cached = fixed.get(id);
    if (cached) return cached;
    const ref = destinationRef(stop);
    if (ref.kind === 'landmark' || ref.kind === 'galaxy') {
      const position = ref.kind === 'landmark'
        ? universe.landmark(ref.landmarkId)?.positionPc.clone()
        : universe.galaxies.position(reachGalaxyIndex(universe.galaxies, ref.galaxyId));
      if (!position) throw new Error(`Missing V17 legacy waypoint: ${id}`);
      const point = { originKm: position.multiplyScalar(PARSEC_KM).toArray(), offsetKm: zero };
      fixed.set(id, point);
      return point;
    }

    const systemId = ref.kind === 'star' ? ref.starId : ref.systemId;
    let evaluator = bodies.get(systemId);
    if (!evaluator) {
      const model = universe.system(systemId);
      evaluator = {
        frame: new StarSystem(model.id, model.starId, model.catalogIndex, model.origin.clone(),
          model.bodies.map(body => body.data), [], []),
        jd: NaN,
      };
      if (bodies.size >= 3) bodies.delete(bodies.keys().next().value!);
      bodies.set(systemId, evaluator);
    }
    if (evaluator.jd !== jd) {
      evaluator.frame.update(jd, 0);
      evaluator.jd = jd;
    }
    const body = ref.kind === 'star' ? evaluator.frame.star : evaluator.frame.get(ref.bodyId);
    if (!body) throw new Error(`Missing V17 legacy body: ${id}`);
    return { originKm: evaluator.frame.origin.toArray(), offsetKm: body.position.toArray() };
  };
}

/** The Stage 4A route remains available to its isolated regression fixtures. */
export function reachAstronomicalPilotRoute(universe: Universe, stage: '4A' | '4B' | '4C' = '4A'): ReachRoute {
  const legacy = reachUncalibratedV17Anchors(universe);
  const catalogue = stage === '4C' ? REACH_STELLAR_CATALOGUE
    : stage === '4B' ? REACH_DEEP_CATALOGUE : REACH_PILOT_CATALOGUE;
  const version = stage === '4C' ? 5 : stage === '4B' ? 4 : 2;
  return {
    ...REACH_PRODUCTION_ROUTE,
    id: 'development:v17-astronomical-pilot', version,
    preserveV17Presentation: true,
    navigation: reachPilotNavigation(stage === '4A' ? legacy : reachDeepLegacyAnchor(legacy), catalogue),
  };
}
