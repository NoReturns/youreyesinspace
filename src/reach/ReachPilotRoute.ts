import { PARSEC_KM } from '../core/constants';
import { StarSystem } from '../core/StarSystem';
import type { Universe } from '../core/Universe';
import { destinationRef, type ReachRoute } from './ReachDestinations';
import { reachGalaxyIndex } from './ReachGalaxyEncounter';
import { REACH_PRODUCTION_ROUTE } from './ReachVoyageDirector';
import { REACH_PILOT_CATALOGUE, reachPilotNavigation } from './ReachPilotAstronomy';
import { REACH_DEEP_CATALOGUE, reachDeepLegacyAnchor } from './ReachDeepCatalogue';
import { REACH_STELLAR_CATALOGUE } from './ReachStellarCatalogue';
import { REACH_GALAXY_MEMBER_CATALOGUE } from './ReachGalaxyMemberCatalogue';
import { REACH_CONSOLIDATED_CATALOGUE, REACH_EXTENDED_CATALOGUE } from './ReachExtendedCatalogue';
import { recalibratedLegKm, type ReachKmVector, type ReachLegSnapshot, type ReachNavigationPoint } from './ReachNavigation';
import { REACH_LAST_CONFIRMED_UTC_MS, REACH_SOLAR_REFERENCE_JD_TDB, reachUtcMsToJdTdb, ReachSolarEphemeris } from './ReachSolarEphemeris';

import acceptedOrder from './ReachAudit02Order.json';
import { V18_PLACEMENTS } from './ReachV18Registry';
import { reachNavigationAnchorId } from './ReachV18Saturn';

const audit02Order = V18_PLACEMENTS.reduce((order, { before, ids, after }) => {
  const at = order.indexOf(before);
  if (at < 0 || order[at + 1] !== after) throw new Error('V18 neighbours moved: ' + before);
  return [...order.slice(0, at + 1), ...ids, ...order.slice(at + 1)];
}, acceptedOrder);

const zero: ReachKmVector = [0, 0, 0];

// Stage 4C compatibility vectors for unresolved fields that use the authored
// host disc. Retain their exact old endpoints while the rendered fields remain
// free to move. These are legacy geometry, pending extended-structure review.
const hostFieldCompatibility = new Map<string, ReachKmVector>([
  ['l-30dor', [50973508230054370, -1564909685374661000, 72677199350573870]],
  ['l-ngc346', [543945104479132700, -1662626527398583600, 564526569363810750]],
  ['l-ngc602', [476283132233628540, -1679403551990610200, 514462710453723100]],
  ['l-ngc206', [18917914563060625000, 13839882181729143000, -9673194863882752000]],
  ['l-ngc604', [20307482046217120000, 8580328962850066000, -13408326609759630000]],
]);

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

function audit02Stops() {
  const byId = new Map(REACH_PRODUCTION_ROUTE.stops.map(stop => [stop.id, stop]));
  if (audit02Order.length !== byId.size || new Set(audit02Order).size !== byId.size
    || audit02Order[0] !== 'earth' || audit02Order.at(-2) !== 'l-hoag'
    || audit02Order.at(-1) !== 'l-v14-herculesa') {
    throw new Error('Invalid Audit 02 D-H itinerary');
  }
  return audit02Order.map(id => {
    const stop = byId.get(id);
    if (!stop) throw new Error(`Unknown Audit 02 destination: ${id}`);
    return stop;
  });
}

/** The Stage 4A route remains available to its isolated regression fixtures. */
export function reachAstronomicalPilotRoute(universe: Universe, stage: '4A' | '4B' | '4C' | '4D' | '4E' | '4F' | '4G' | 'D-H' = '4A',
  solar?: ReachSolarEphemeris, wallUtcMs: () => number = Date.now): ReachRoute {
  const v17 = reachUncalibratedV17Anchors(universe);
  const audit02 = stage === 'D-H';
  const longCoverage = stage === '4G' || audit02;
  const legacy = stage === '4D' || stage === '4E' || stage === '4F' || longCoverage ? (id: string, jd: number): ReachNavigationPoint => {
    const originKm = hostFieldCompatibility.get(id);
    return originKm ? { originKm, offsetKm: zero } : v17(id, jd);
  } : v17;
  const catalogue = longCoverage ? REACH_CONSOLIDATED_CATALOGUE : stage === '4E' || stage === '4F' ? REACH_EXTENDED_CATALOGUE
    : stage === '4D' ? REACH_GALAXY_MEMBER_CATALOGUE : stage === '4C' ? REACH_STELLAR_CATALOGUE
    : stage === '4B' ? REACH_DEEP_CATALOGUE : REACH_PILOT_CATALOGUE;
  const version = audit02 ? 10 : longCoverage ? 9 : stage === '4F' ? 8 : stage === '4E' ? 7 : stage === '4D' ? 6 : stage === '4C' ? 5 : stage === '4B' ? 4 : 2;
  const compatibility = stage === '4A' ? legacy : reachDeepLegacyAnchor(legacy);
  const navigation = reachPilotNavigation(compatibility, catalogue);
  if ((stage === '4F' || longCoverage) && !solar) throw new Error('This route requires bundled solar ephemerides');
  if (longCoverage && !solar?.kernel) throw new Error('Stage 4G requires bundled kernel coefficients');
  const anchorFor = (stopId: string, jd: number) => {
    // A stop that shares another stop's navigation anchor (Saturn's A-ring traversal) is measured at that anchor.
    const id = reachNavigationAnchorId(stopId);
    if (!solar?.has(id)) return navigation.anchorFor(id, jd);
    return solar.point(id, jd) ?? solar.point(id, REACH_SOLAR_REFERENCE_JD_TDB)
      ?? compatibility(id, REACH_SOLAR_REFERENCE_JD_TDB);
  };
  // Use the accepted Stage 4F reference chord as the explicitly tagged fallback.
  // A revised long-term kernel may change current science without moving that reference.
  const reference = longCoverage && solar ? new ReachSolarEphemeris(solar.data) : undefined;
  const referencePoint = (id: string) => reference?.point(id, REACH_SOLAR_REFERENCE_JD_TDB)
    ?? (solar?.has(id) ? compatibility(id, REACH_SOLAR_REFERENCE_JD_TDB) : navigation.anchorFor(id, REACH_SOLAR_REFERENCE_JD_TDB));
  const snapshotLeg = (fromStop: string, toStop: string, jd: number): ReachLegSnapshot => {
    const fromId = reachNavigationAnchorId(fromStop), toId = reachNavigationAnchorId(toStop);
    const current = (id: string) => solar!.has(id) ? solar!.point(id, jd) : navigation.anchorFor(id, jd);
    const from = current(fromId);
    const to = current(toId);
    const classification = (id: string) => {
      const solarClass = solar!.data.targets[id]?.classification;
      if (solarClass) return solarClass;
      const fixed = catalogue.get(id);
      if (!fixed) return 'compatibility';
      return fixed.anchor.distance.observation.association === 'proxy' ? 'provisional' : 'evaluated';
    };
    const classes = [classification(fromId), classification(toId)];
    const clockEstimated = [fromId, toId].some(id => solar!.has(id))
      && jd >= reachUtcMsToJdTdb(REACH_LAST_CONFIRMED_UTC_MS, true);
    const revision = `${solar!.kernel!.revision}:${solar!.data.version}`;
    if (!from || !to) return { revision, basis: 'compatibility', from: referencePoint(fromId), to: referencePoint(toId) };
    return { revision, basis: classes.includes('compatibility') ? 'compatibility'
      : clockEstimated || classes.includes('provisional') ? 'provisional' : 'evaluated', from, to };
  };
  return {
    ...REACH_PRODUCTION_ROUTE,
    ...(audit02 ? { stops: audit02Stops() } : {}),
    id: audit02 ? 'development:v17-audit02-dh' : 'development:v17-astronomical-pilot',
    version,
    preserveV17Presentation: true,
    navigation: longCoverage ? {
      ...navigation, anchorFor, snapshotLeg,
      astronomicalEpochJdTdb: () => reachUtcMsToJdTdb(wallUtcMs(), true),
      legKm(fromId, toId, jd) {
        const { from, to } = snapshotLeg(fromId, toId, jd);
        return recalibratedLegKm(from, to);
      },
    } : stage === '4F' && solar ? {
      ...navigation, anchorFor,
      astronomicalEpochJdTdb: () => reachUtcMsToJdTdb(wallUtcMs()),
      legKm(fromId, toId, jd) {
        const epoch = [fromId, toId].some(id => solar.has(id) && !solar.point(id, jd))
          ? REACH_SOLAR_REFERENCE_JD_TDB : jd;
        return recalibratedLegKm(anchorFor(fromId, epoch), anchorFor(toId, epoch));
      },
    } : navigation,
  };
}
