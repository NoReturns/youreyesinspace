// Validate the Stage 4A lens pilot against accepted V17 gallery and replay fixtures.
// Supply --gallery <gallery-checkpoints.json> and --baseline <cycle-result.json>. --out saves native fixture pairs.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { rolldown } from 'rolldown';
import * as THREE from 'three';

const { values: options } = parseArgs({ options: { out: { type: 'string' }, baseline: { type: 'string' }, gallery: { type: 'string' }, stage4b: { type: 'boolean' }, stage4c: { type: 'boolean' }, stage4d: { type: 'boolean' }, stage4e: { type: 'boolean' }, 'stage4f-reference': { type: 'string' }, 'stage4g-evidence': { type: 'string' }, 'stellar-fixtures': { type: 'boolean' }, 'member-fixtures': { type: 'boolean' }, 'prior-catalogue': { type: 'string' }, 'prior-shadow': { type: 'string' } } });
const stage4gEvidence = options['stage4g-evidence'] && resolve(options['stage4g-evidence']);
const stellarStage = options.stage4c || options.stage4d || options.stage4e;
const consolidated = options.stage4b || stellarStage;
assert.ok(!options['stellar-fixtures'] || stellarStage, 'Stellar fixtures require Stage 4C or later');
assert.ok(!options['member-fixtures'] || options.stage4d, 'Member fixtures require the version 6 route');
const out = options.out && resolve(options.out);
const priorCatalogue = options['prior-catalogue'] && JSON.parse(readFileSync(resolve(options['prior-catalogue']), 'utf8'));
const priorShadow = options['prior-shadow'] && JSON.parse(readFileSync(resolve(options['prior-shadow']), 'utf8'));
assert.ok(options.baseline && options.gallery, 'Supply the accepted V17 replay and gallery fixtures');
const baseline = JSON.parse(readFileSync(resolve(options.baseline), 'utf8'));
const observations = JSON.parse(readFileSync(resolve(options.gallery), 'utf8'));
process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const release = JSON.parse(readFileSync('scripts/reach-production-release.json', 'utf8'));

// Each module's exported landmark lists are collected below, so a new stage needs one line here.
const landmarkModules = ['ReachStage1', 'ReachStage2', 'ReachStage3',
  ...[12, 13, 14].flatMap(version => [1, 2, 3, 4].map(stage => `ReachV${version}Stage${stage}`)),
  'ReachV15Preview', ...[16, 17].flatMap(version => [1, 2, 3, 4].map(stage => `ReachV${version}Stage${stage}`))];
const entry = `
  export * as pilot from './src/reach/ReachPilotRoute.ts';
  export * as science from './src/reach/ReachPilotAstronomy.ts';
  export * as deep from './src/reach/ReachDeepCatalogue.ts';
  export * as stellar from './src/reach/ReachStellarCatalogue.ts';
  export * as stellarData from './src/reach/ReachStellarWaypoints.ts';
  export * as member from './src/reach/ReachGalaxyMemberCatalogue.ts';
  export * as extended from './src/reach/ReachExtendedCatalogue.ts';
  export * as stage4eLayers from './src/reach/ReachV17Stage4Layers.ts';
  export { reachV17Stage1Samples } from './src/reach/ReachV17Stage1Samples.ts';
  export { Rng } from './src/gen/SystemGenerator.ts';
  export { galaxyBasisFromSky } from './src/galaxy/frames.ts';
  export * as astronomy from './src/reach/ReachAstronomicalDistance.ts';
  export * as metric from './src/reach/ReachNavigation.ts';
  export * as solar from './src/reach/ReachSolarEphemeris.ts';
  export * as kernels from './src/reach/ReachKernelEphemeris.ts';
  export * as kepler from './src/math/kepler.ts';
  export * as accumulator from './src/reach/ReachDistanceAccumulator.ts';
  export * as director from './src/reach/ReachVoyageDirector.ts';
  export * as journey from './src/reach/JourneyState.ts';
  export { REACH_LENS_ASTRONOMY } from './src/reach/ReachLensAstronomy.ts';
  export { createAlphaCentauriPreviewSystem } from './src/reach/ReachAlphaCentauri.ts';
  export { CameraController } from './src/camera/CameraController.ts';
  export { TimeSystem } from './src/core/TimeSystem.ts';
  export { Universe } from './src/core/Universe.ts';
  export { StarCatalog } from './src/data/StarCatalog.ts';
  export { ReachTiming } from './src/reach/ReachTiming.ts';
  ${landmarkModules.map(name => `export * as landmarks${name} from './src/reach/${name}.ts';`).join('\n')}
`;
const bundle = await rolldown({
  input: '\0reach-production-cycle', transform: { define: { 'import.meta.env.DEV': 'false' } },
  external: id => id === 'three' || id.includes('i18n'),
  plugins: [{
    name: 'reach-production-cycle',
    resolveId(id, importer) {
      if (id === '\0reach-production-cycle') return id;
      if (id.endsWith('?raw') && importer) return `${resolve(dirname(importer), id.slice(0, -4))}?raw`;
    },
    load(id) {
      if (id === '\0reach-production-cycle') return entry;
      if (id.endsWith('?raw')) return `export default ${JSON.stringify(readFileSync(id.slice(0, -4), 'utf8'))};`;
    },
  }],
});
const output = await bundle.generate({ format: 'cjs' });
await bundle.close();
const module = { exports: {} };
new Function('require', 'module', 'exports', output.output[0].code)(
  id => id === 'three' ? THREE : { _: text => text, fixed: String, fmtNum: String, localeTag: () => 'en' },
  module, module.exports);
const { director: directorModule, journey, REACH_LENS_ASTRONOMY,
  createAlphaCentauriPreviewSystem, CameraController, TimeSystem, Universe, StarCatalog, ReachTiming } = module.exports;
const { ReachVoyageDirector, REACH_PRODUCTION_ROUTE: route,
  REACH_DESTINATION_JUMP_STOPS, reachDestinationTestRoute } = directorModule;
const { parseReachJourney, REACH_JOURNEY_KEY } = journey;
const definitions = [...new Map(landmarkModules.flatMap(name => Object.entries(module.exports[`landmarks${name}`])
  .filter(([key]) => /^REACH_.*LANDMARKS$/.test(key)).flatMap(([, list]) => list)).map(def => [def.id, def])).values()];

const sha256 = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const ids = route.stops.map(stop => stop.id);
const jumpIds = REACH_DESTINATION_JUMP_STOPS.map(stop => stop.id);
const checksum = sha256(ids);
assert.equal(route.version, release.version);
assert.equal(REACH_JOURNEY_KEY, release.journeyKey);
assert.equal(ids.length, release.destinations);
assert.equal(new Set(ids).size, release.destinations);
assert.equal(checksum, release.routeSha256, 'approved outbound order');
assert.equal(sha256(jumpIds), release.jumpTokenSha256, 'approved numeric jump tokens');
assert.equal(ids.at(-1), release.turnaround);
assert.equal(jumpIds[release.turnaroundToken], release.turnaround);
assert.deepEqual(jumpIds.slice().sort(), ids.slice().sort());
for (const [token, id] of jumpIds.entries())
  assert.deepEqual(reachDestinationTestRoute(token === 0 ? 2 : 0, token).stops[1], route.stops.find(stop => stop.id === id));
assert.equal(reachDestinationTestRoute(0, jumpIds.length), null);

const bin = readFileSync('public/data/stars.bin');
const catalog = new StarCatalog(bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength),
  JSON.parse(readFileSync('public/data/star-names.json', 'utf8')));
const input = { flush: () => ({ dx: 0, dy: 0, wheel: 0, pinch: 0, panX: 0, panY: 0 }), down: () => false };
const fov = 50 * Math.PI / 180;
class BoundedTiming extends ReachTiming { travel() { return 3; } }
function make(saved, selected = route) {
  const time = new TimeSystem(new Date('2026-12-03T12:00:00Z'));
  const world = new Universe(catalog, createAlphaCentauriPreviewSystem(catalog), true, true,
    definitions.filter(def => (selected === 'calibrated' || typeof selected === 'function' ? route : selected)
      .stops.some(stop => stop.id === def.id)));
  if (saved) {
    time.jd = saved.simulation.jd;
    time.setRate(saved.simulation.rate);
    world.switchTo(saved.frame.starId, time.jd, time.t);
  }
  world.update(time.jd, time.t);
  if (selected === 'calibrated') selected = module.exports.pilot.reachAstronomicalPilotRoute(world, options.stage4e ? '4E' : options.stage4d ? '4D' : options.stage4c ? '4C' : consolidated ? '4B' : '4A');
  if (typeof selected === 'function') selected = selected(world);
  const camera = new CameraController(world);
  const director = new ReachVoyageDirector(world, camera, time, new BoundedTiming('production', () => 0.5),
    saved, undefined, selected, fov);
  return { time, world, camera, director };
}
function step(run) {
  run.time.advance(0.5);
  run.world.update(run.time.jd, run.time.t);
  if (!run.director.directing) run.camera.update(0.5, input, 2560, 1440, fov);
  run.director.update(0.5, false);
  assert.ok(run.camera.position.toArray().every(Number.isFinite));
  assert.ok(run.camera.quaternion.toArray().every(Number.isFinite));
}
function same(a, b, tag) {
  assert.ok(a.camera.position.distanceTo(b.camera.position) <= Math.max(1, a.camera.position.length() * 1e-14), tag);
  assert.ok(a.camera.quaternion.angleTo(b.camera.quaternion) < 1e-6, tag);
  const { elapsed, ...phase } = a.director.capture().phase;
  const { elapsed: replayedElapsed, ...replayedPhase } = b.director.capture().phase;
  assert.ok(Math.abs(elapsed - replayedElapsed) < 1e-9, tag);
  assert.deepEqual(phase, replayedPhase, tag);
  assert.deepEqual(a.director.capture().odometer, b.director.capture().odometer, tag);
  assert.ok(Math.abs((a.director.encounterProgress ?? -1) - (b.director.encounterProgress ?? -1)) < 1e-12, tag);
}
const hasTarget = (run, frame = run.world.current.starId) => id => ids.includes(id) ||
  !!run.world.get(id) || !!run.world.system(frame).get(id) || !!run.world.system('c0').get(id);

const expectedLegs = ids.slice(1).map((id, index) => [ids[index], id]);
expectedLegs.push(...expectedLegs.slice().reverse().map(([a, b]) => [b, a]));
assert.equal(expectedLegs.length, release.directedLegs);

if (stage4gEvidence) {
  const { verifyStage4G } = await import('./test-reach-stage4g.mjs');
  await verifyStage4G({ ...module.exports, make, step, same, hasTarget, ids, expectedLegs, baseline, root: stage4gEvidence });
  process.exit(0);
}
if (options['stage4f-reference']) {
  const { verifySolarEphemerides } = await import('./test-reach-solar-ephemeris.mjs');
  verifySolarEphemerides({ ...module.exports, make, step, same, hasTarget, ids, expectedLegs, baseline, out,
    reference: JSON.parse(readFileSync(resolve(options['stage4f-reference']), 'utf8')),
    priorCatalogue, priorShadow });
  process.exit(0);
}

const { pilot, science, deep, metric, accumulator } = module.exports;
const { stellar, stellarData } = module.exports;
const member = module.exports.member;
const { extended } = module.exports;
const scope = options.stage4e ? extended.REACH_EXTENDED_CATALOGUE
  : options.stage4d ? member.REACH_GALAXY_MEMBER_CATALOGUE
  : options.stage4c ? stellar.REACH_STELLAR_CATALOGUE
  : consolidated ? deep.REACH_DEEP_CATALOGUE : science.REACH_PILOT_CATALOGUE;
const stage4BIds = consolidated ? [...deep.REACH_DEEP_CATALOGUE.keys()].filter(id => !science.REACH_PILOT_CATALOGUE.has(id)) : [];
const stellarIds = stellarStage ? [...stellar.REACH_STELLAR_CATALOGUE.keys()].filter(id => !deep.REACH_DEEP_CATALOGUE.has(id)) : [];
const memberIds = options.stage4d ? [...scope.keys()].filter(id => !stellar.REACH_STELLAR_CATALOGUE.has(id)) : [];
const extendedIds = options.stage4e ? [...scope.keys()].filter(id => !member.REACH_GALAXY_MEMBER_CATALOGUE.has(id)) : [];
const fixtureIds = options.stage4e ? [...extendedIds, 'l-crabpsr'] : memberIds;
const classify = options.stage4e ? extended.reachExtendedStatus : options.stage4d ? member.reachGalaxyMemberStatus : options.stage4c ? stellar.reachStellarStatus : deep.reachDeepStatus;
const cardRows = options.stage4e ? extended.reachExtendedDistanceRows : options.stage4d ? member.reachGalaxyMemberDistanceRows : options.stage4c ? stellar.reachStellarDistanceRows
  : consolidated ? deep.reachDeepDistanceRows : science.reachPilotDistanceRows;
const v17 = make(null);
const next = make(null, 'calibrated');
const routeInput = next.director.route;
const legacy = pilot.reachUncalibratedV17Anchors(v17.world);
const epoch = next.time.jd;
const point = (fn, id, jd) => {
  const p = fn(id, jd);
  return p.originKm.map((origin, i) => origin + p.offsetKm[i]);
};
const rows = expectedLegs.map(([from, to], index) => {
  const endpointCount = Number(scope.has(from)) + Number(scope.has(to));
  const beforeKm = v17.director.makeLeg(from, to).distanceKm;
  const measured = next.director.makeLeg(from, to).distanceKm;
  assert.ok(Math.abs(beforeKm-measured) <= Math.max(beforeKm * 2e-12, 4e-7) || endpointCount);
  return { index: index + 1, from, to, classification: ['legacy','mixed','calibrated'][endpointCount], beforeKm,
    afterKm: endpointCount ? measured : beforeKm,
    beforeFromKm: point(legacy, from, epoch), beforeToKm: point(legacy, to, epoch),
    afterFromKm: point(routeInput.navigation.anchorFor, from, epoch), afterToKm: point(routeInput.navigation.anchorFor, to, epoch) };
});
function sum(values) {
  let result=0, correction=0;
  for (const value of values) {
    const corrected=value-correction, next=result+corrected;
    correction=(next-result)-corrected; result=next;
  }
  return result;
}
const archived = baseline;
assert.equal(archived.checksum, release.routeSha256);
assert.equal(archived.reconstructed, release.reconstructions);
assert.deepEqual(archived.jumpIds, jumpIds);
const counts=Object.fromEntries(['legacy','mixed','calibrated'].map(kind=>[kind,rows.filter(row=>row.classification===kind).length]));
const shadow={epoch, counts, beforeKm:sum(rows.map(row=>row.beforeKm)), afterKm:sum(rows.map(row=>row.afterKm)), rows};
assert.equal(shadow.beforeKm,2.0363692228687987e24);

let parts=accumulator.REACH_ZERO_DISTANCE;
const totals=new Map();
for(const leg of archived.legs){
  const direction=totals.size<249 ? 'outbound':'inbound';
  const distance=metric.recalibratedLegKm(routeInput.navigation.anchorFor(leg.fromId,leg.departureJd),
    routeInput.navigation.anchorFor(leg.toId,leg.departureJd));
  totals.set(direction+'|'+leg.fromId,{parts,km:accumulator.reachDistanceKm(parts)});
  parts=accumulator.addReachDistance(parts,distance);
}
const lensIds = REACH_LENS_ASTRONOMY.map(record => record.destinationId);
const caseIds = new Set(options.stage4e ? [...science.REACH_PILOT_CATALOGUE.keys(), ...fixtureIds]
  : options['member-fixtures'] ? [...science.REACH_PILOT_CATALOGUE.keys(), ...memberIds]
  : options['stellar-fixtures'] ? [...science.REACH_PILOT_CATALOGUE.keys(), ...stellarIds, ...memberIds] : scope.keys());
const scopedStellarIds = stellarIds.filter(id => caseIds.has(id));
const approaches = new Set();
for (const id of [...lensIds, ...stage4BIds.filter(id => caseIds.has(id)), ...scopedStellarIds, ...fixtureIds]) {
  const i = ids.indexOf(id);
  if (i > 0) approaches.add('outbound|' + ids[i - 1] + '|departure|0.84');
  if (i + 1 < ids.length) approaches.add('inbound|' + ids[i + 1] + '|departure|0.84');
}
const paired={}; const rejected={}; const precision={};
const invariance = options.stage4e ? verifyExtendedIsolation() : options.stage4d ? verifyGalaxyMemberIsolation() : undefined;
for(const [key, saved] of Object.entries(observations.observations ?? observations)){
  const [direction,id,phase]=key.split('|');
  if ((!caseIds.has(id) && !approaches.has(key)) || !saved.camera) continue;
  if (consolidated && !approaches.has(key) && !['0.35','0.48','0.5','0.84'].includes(key.split('|')[3])) continue;
  const adjusted=structuredClone(saved);
  adjusted.itinerary={id:routeInput.id,version:routeInput.version};
  adjusted.cycleItineraryVersion=routeInput.version;
  adjusted.metric=routeInput.navigation.metric;
  const previous=phase==='cruise'?saved.odometer.leg.fromId:id;
  const total=totals.get(direction+'|'+previous);
  adjusted.odometer.completedDistanceParts=total.parts;
  adjusted.odometer.completedKm=total.km;
  if(adjusted.odometer.leg){
    const leg=adjusted.odometer.leg;
    leg.distanceKm=metric.recalibratedLegKm(routeInput.navigation.anchorFor(leg.fromId,leg.departureJd),
      routeInput.navigation.anchorFor(leg.toId,leg.departureJd));
  }
  const parsed=parseReachJourney(JSON.stringify(adjusted),routeInput,hasTarget(next, adjusted.frame.starId));
  if(!parsed){rejected[key]=adjusted;continue;}
  const old=make(saved), calibrated=make(parsed,'calibrated');
  assert.deepEqual(old.camera.position.toArray(),calibrated.camera.position.toArray(),key);
  assert.deepEqual(old.camera.quaternion.toArray(),calibrated.camera.quaternion.toArray(),key);
  const origin=calibrated.world.current.origin;
  const focus=calibrated.director.point(calibrated.director.stops[saved.routeIndex])
    ?? calibrated.director.destination(calibrated.director.stops[saved.routeIndex]).position;
  const relative=calibrated.camera.position.distanceTo(focus);
  precision[key]={scientificKm: Math.hypot(...routeInput.navigation.anchorFor(id,epoch).originKm),
    numericalWorldKm:Math.hypot(...calibrated.camera.position.clone().add(origin).toArray()),
    renderingFrameKm:calibrated.camera.position.length(), localStandoffKm:relative};
  for(let stepIndex=0;stepIndex<4;stepIndex++){
    step(old);step(calibrated);
    assert.deepEqual(old.camera.position.toArray(),calibrated.camera.position.toArray(),key);
    assert.deepEqual(old.camera.quaternion.toArray(),calibrated.camera.quaternion.toArray(),key);
  }
  assert.equal(parseReachJourney(JSON.stringify({...adjusted,metric:'legacy'}),routeInput,hasTarget(next, adjusted.frame.starId)),null);
  assert.equal(parseReachJourney(JSON.stringify({...adjusted,itinerary:{...adjusted.itinerary,version:1}}),routeInput,hasTarget(next, adjusted.frame.starId)),null);
  if (consolidated) {
    assert.equal(parseReachJourney(JSON.stringify({ ...adjusted, itinerary: { ...adjusted.itinerary, version: 2 } }),
      routeInput, hasTarget(next, adjusted.frame.starId)), null, 'Stage 4A checkpoints cannot enter the consolidated pilot');
    assert.equal(parseReachJourney(JSON.stringify({ ...adjusted, itinerary: { ...adjusted.itinerary, version: 3 },
      cycleItineraryVersion: 3 }), routeInput, hasTarget(next, adjusted.frame.starId)), null, 'Stage 4B checkpoints stay in version 3');
    if (stellarStage) {
      const earlier = { ...adjusted, itinerary: { ...adjusted.itinerary, version: 4 }, cycleItineraryVersion: 4 };
      assert.equal(parseReachJourney(JSON.stringify(earlier), routeInput, hasTarget(next, adjusted.frame.starId)), null);
    }
  }
  if (options.stage4d || options.stage4e) {
    const v5 = { ...adjusted, itinerary: { ...adjusted.itinerary, version: 5 }, cycleItineraryVersion: 5 };
    assert.equal(parseReachJourney(JSON.stringify(v5), routeInput, hasTarget(next, adjusted.frame.starId)), null);
  }
  if (options.stage4e) {
    const v6 = { ...adjusted, itinerary: { ...adjusted.itinerary, version: 6 }, cycleItineraryVersion: 6 };
    assert.equal(parseReachJourney(JSON.stringify(v6), routeInput, hasTarget(next, adjusted.frame.starId)), null);
    if (adjusted.odometer.leg?.distanceKm === 0) {
      const drifted = structuredClone(adjusted);
      drifted.odometer.leg.distanceKm = 1;
      assert.equal(parseReachJourney(JSON.stringify(drifted), routeInput, hasTarget(next, adjusted.frame.starId)), null, key);
      assert.deepEqual(old.director.capture().phase, calibrated.director.capture().phase, key);
    }
  }
  if (adjusted.odometer.leg?.distanceKm > 0) {
    const drifted=structuredClone(adjusted);
    drifted.odometer.leg.distanceKm *= (1 + Number.EPSILON);
    assert.equal(parseReachJourney(JSON.stringify(drifted),routeInput,hasTarget(next, adjusted.frame.starId)).odometer.leg.distanceKm,
      adjusted.odometer.leg.distanceKm, key);
    drifted.odometer.leg.distanceKm *= (1 + 16 * Number.EPSILON);
    assert.equal(parseReachJourney(JSON.stringify(drifted),routeInput,hasTarget(next, adjusted.frame.starId)), null, key);
  }
  const resumed = parseReachJourney(JSON.stringify(calibrated.director.capture()), routeInput, hasTarget(calibrated));
  assert.ok(resumed, key);
  const reopened = make(resumed, 'calibrated');
  for (let i = 0; i < 2; i++) {
    step(calibrated);
    step(reopened);
    same(calibrated, reopened, key);
  }
  paired[key]={saved,calibrated:adjusted};
}
const catalogue = [...scope].map(([id, x]) => ({ ...x, rows: cardRows(id), legacy: point(legacy, id, epoch) }));
const binaryPair=paired['outbound|cygx1|observe|0.48'];
const binaryV17=make(binaryPair.saved);
const binaryPilot=make(binaryPair.calibrated,'calibrated');
const binaryAt=(world,jd) => {
  world.update(jd,0);
  return world.current.bodies.map(body=>[body.id,body.position.toArray()]);
};
const binaryNow=binaryAt(binaryPilot.world,epoch);
const binaryLater=binaryAt(binaryPilot.world,epoch+1);
assert.deepEqual(binaryNow,binaryAt(binaryV17.world,epoch));
assert.deepEqual(binaryLater,binaryAt(binaryV17.world,epoch+1));
assert.notDeepEqual(binaryNow,binaryLater);
assert.deepEqual(routeInput.navigation.anchorFor('cygx1',epoch),routeInput.navigation.anchorFor('cygx1',epoch+1));
const {record:lens}=science.REACH_PILOT_CATALOGUE.get('galaxy:g57');
const {reachNavigationAnchor}=module.exports.astronomy;
const alteredSource={...lens.source,sightline:{raDeg:0,decDeg:0},
  observation:{...lens.source.observation,redshift:9}};
assert.deepEqual(reachNavigationAnchor(lens),reachNavigationAnchor({...lens,source:alteredSource}));
const stage4A = pilot.reachAstronomicalPilotRoute(v17.world);
const stage3Anchor = (id, jd) => lensIds.includes(id) ? legacy(id, jd) : stage4A.navigation.anchorFor(id, jd);
const preserved = id => science.REACH_PILOT_CATALOGUE.has(id) && !lensIds.includes(id);
for (const row of rows) {
  row.stage3Km = preserved(row.from) || preserved(row.to)
    ? metric.recalibratedLegKm(stage3Anchor(row.from, epoch), stage3Anchor(row.to, epoch))
    : row.beforeKm;
}
shadow.stage3Km = sum(rows.map(row => row.stage3Km));
assert.equal(shadow.stage3Km, 2.860426774044717e24);
assert.equal(science.REACH_PILOT_CATALOGUE.size, 10);
shadow.calibratedDestinations = scope.size;
shadow.legacyDestinations = route.stops.length - shadow.calibratedDestinations;
if (consolidated) {
  shadow.unresolvedDestinations = ids.filter(id => classify(id) === 'unresolved').length;
  shadow.provisionalDestinations = ids.filter(id => classify(id) === 'provisional').length;
  shadow.verifiedUnchangedDestinations = catalogue.filter(({ record, legacy, point }) =>
    stage4BIds.includes(record.destinationId) && Math.hypot(...legacy.map((value, i) => value - point.originKm[i]))
      <= Math.hypot(...legacy) * 1e-12).length;
}

const previous = science.REACH_PILOT_CATALOGUE;
for (const row of rows) {
  row.stage4AKm = previous.has(row.from) || previous.has(row.to)
    ? metric.recalibratedLegKm(stage4A.navigation.anchorFor(row.from, epoch), stage4A.navigation.anchorFor(row.to, epoch))
    : row.beforeKm;
  row.deltaV17Km = row.afterKm - row.beforeKm;
  row.deltaStage4AKm = row.afterKm - row.stage4AKm;
}
shadow.stage4AKm = sum(rows.map(row => row.stage4AKm));
assert.equal(shadow.stage4AKm, 2.9035349846568484e24);
shadow.outboundKm = sum(rows.slice(0, 249).map(row => row.afterKm));
shadow.inboundKm = sum(rows.slice(249).map(row => row.afterKm));
shadow.deltaV17Km = shadow.afterKm - shadow.beforeKm;
shadow.deltaStage4AKm = shadow.afterKm - shadow.stage4AKm;
shadow.routeSha256 = checksum;
shadow.jumpSha256 = sha256(jumpIds);
if (options.stage4c) {
  assert.equal(routeInput.version, 5);
  assert.equal(scope.size - deep.REACH_DEEP_CATALOGUE.size, stellarData.REACH_STELLAR_WAYPOINTS.length);
  const priorRoute = pilot.reachAstronomicalPilotRoute(v17.world, '4B');
  assert.notEqual(metric.reachDevelopmentJourneyKey(routeInput), metric.reachDevelopmentJourneyKey(priorRoute));
  shadow.provisionalEdges = rows.filter(({from,to}) => [from,to].some(id => classify(id) === 'provisional')).length;
  shadow.fullyCalibratedEdges = rows.filter(({from,to}) => [from,to].every(id => classify(id) === 'calibrated')).length;
  for (const id of stellarIds) {
    assert.ok(ids.includes(id), id);
    assert.deepEqual(routeInput.navigation.anchorFor(id, epoch + 365), routeInput.navigation.anchorFor(id, epoch), id);
    assert.match(cardRows(id)[0][1], /(?:pc|kpc).*light-years/);
  }
  for (const [id] of stellarData.REACH_UNRESOLVED_STELLAR_WAYPOINTS) {
    assert.ok(ids.includes(id) && !scope.has(id), id);
    assert.equal(classify(id), 'unresolved');
    assert.deepEqual(routeInput.navigation.anchorFor(id,epoch), legacy(id,epoch));
  }
  const aquarii = scope.get('l-v16-r-aquarii');
  assert.equal(aquarii.record.target.sightline.raDeg.toFixed(6), '355.956098');
  assert.equal(aquarii.record.target.observation.distance.value, 218);
}
if (priorShadow) {
  assert.equal(shadow.epoch, priorShadow.epoch);
  assert.equal(shadow.routeSha256, priorShadow.routeSha256);
  assert.equal(shadow.jumpSha256, priorShadow.jumpSha256);
  assert.equal(rows.length, priorShadow.rows.length);
  rows.forEach((row, index) => {
    const old = priorShadow.rows[index];
    assert.deepEqual([row.from, row.to, row.beforeKm], [old.from, old.to, old.beforeKm]);
    const stage = options.stage4e ? 'Stage4DKm' : options.stage4d ? 'Stage4CKm' : 'Stage4BKm';
    row[stage[0].toLowerCase() + stage.slice(1)] = old.afterKm;
    row['delta' + stage] = row.afterKm - old.afterKm;
  });
  const stage = options.stage4e ? 'Stage4DKm' : options.stage4d ? 'Stage4CKm' : 'Stage4BKm';
  shadow[stage[0].toLowerCase() + stage.slice(1)] = priorShadow.afterKm;
  shadow['delta' + stage] = shadow.afterKm - priorShadow.afterKm;
}
if (priorCatalogue) {
  for (const { record, anchor, point } of priorCatalogue) {
    const current = scope.get(record.destinationId);
    assert.ok(current, record.destinationId);
    assert.deepEqual(current.record, record, record.destinationId);
    assert.deepEqual(current.anchor, anchor, record.destinationId);
    assert.deepEqual(current.point, point, record.destinationId);
    if (options.stage4e) assert.deepEqual(cardRows(record.destinationId), member.reachGalaxyMemberDistanceRows(record.destinationId));
    if (options.stage4d) assert.deepEqual(cardRows(record.destinationId),
      stellar.reachStellarDistanceRows(record.destinationId), record.destinationId);
  }
}
if (consolidated) {
  assert.notEqual(metric.reachDevelopmentJourneyKey(routeInput), metric.reachDevelopmentJourneyKey(stage4A));
  assert.notEqual(metric.reachDevelopmentJourneyKey(routeInput),
    metric.reachDevelopmentJourneyKey({ ...routeInput, version: 3 }));
  assert.throws(() => deep.reachDeepLegacyAnchor(() => { throw new Error('legacy fallback'); })('l-v14-herculesa', epoch),
    /Missing Stage 4B calibrated/);
  for (const id of [...stage4BIds.filter(id => caseIds.has(id)), ...scopedStellarIds, ...fixtureIds]) {
    for (const direction of ['outbound', 'inbound']) {
      const turnaround = id === release.turnaround;
      for (const phase of ['cruise', id === 'alpha-centauri-ab' ? 'binary' : 'observe', 'departure']) {
        if (turnaround && (direction === 'outbound') !== (phase === 'cruise')) continue;
        assert.ok(Object.keys(paired).some(key => key.startsWith([direction, id, phase].join('|')+'|')),
          'Missing restore fixture: ' + [direction, id, phase].join('|') + '; rejected ' + Object.keys(rejected).slice(0, 10).join(', '));
      }
    }
  }
  const { resolveReachDistance } = module.exports.astronomy;
  const representative = [
    ['l-v13-circinusmasers', 4.2, 'proxy', 'provisional'],
    ['l-v13-ngc4522', 16.5, 'proxy', 'provisional'],
    ['l-markarian-chain', 16.9, 'direct', 'calibrated'],
    ['l-v12-ngc4532', 13.8, 'proxy', 'provisional'],
    ['galaxy:g56', 0.022507, 'direct', 'calibrated'],
    ['l-v15-am0644', 0.02203, 'direct', 'calibrated'],
    ['l-ngc4650a', 2725 / 70, 'proxy', 'provisional'],
    ['l-v16-taffy', 0.0146, 'proxy', 'provisional'],
    ['l-v15-cloud9', 4.4, 'proxy', 'provisional'],
    ['l-v16-magellanic-stream', 49, 'proxy', 'provisional'],
    ['l-v16-virgo-bridge', 16.5, 'proxy', 'provisional'],
    ['l-v15-arp194', 10500 / 299792.458, 'proxy', 'provisional'],
    ['l-v15-rbh1', 0.964, 'direct', 'calibrated'],
    ['l-v14-quipu', 0.0326, 'direct', 'calibrated'],
  ];
  const astronomicalSite = new Map([
    ['l-v14-quipu', [68.4099, -13.2591]],
    ['l-v15-cloud9', [15 * (12 + 51 / 60 + 51.33 / 3600), 40 + 18 / 60 + 5.46 / 3600]],
    ['l-v16-taffy', [15 * (1 / 60 + 40.1 / 3600), 23 + 29 / 60 + 24.6 / 3600]],
    ['l-v15-rbh1', [40 + 25 / 60 + 51.3 / 3600, -(8 + 20 / 60 + 46.26 / 3600)]],
    ['galaxy:g56', [15 * (22 + 36 / 60 + 3.602 / 3600), 33 + 58 / 60 + 33.18 / 3600]],
  ]);
  for (const [id, radiusInput, association, status] of representative) {
    const { record } = scope.get(id);
    assert.equal(record.kind, 'extended', id);
    const { observation, sightline } = record.waypoint;
    const input = observation.redshift ?? observation.distance.value;
    assert.ok(Math.abs(input - radiusInput) < (id === 'l-ngc4650a' ? 0.05 : 1e-9), id);
    assert.equal(observation.association, association, id);
    assert.equal(deep.reachDeepStatus(id), status, id);
    if (astronomicalSite.has(id)) {
      const [ra, dec] = astronomicalSite.get(id);
      assert.ok(Math.hypot(sightline.raDeg - ra, sightline.decDeg - dec) < 0.000002, id);
    }
  }
  const expected = new Map([
    ['l-v14-at2022tsd', [0.2564, 'proxy', 50.0452625, 8.74878611]],
    ['l-v14-herculesa', [0.1549, 'direct', 252.783286, 4.993208]],
    ['l-v14-gw170817', [40.7, 'proxy', 197.450341598, -23.3814675445]],
    ['galaxy:g36', [7.576, 'direct', 184.7396, 47.30397]],
    ['l-v14-bootes', [15500 / 299792.458, 'proxy', 222.945833, 45.795556]],
  ]);
  for (const id of stage4BIds) {
    const { record, anchor, point: scientific } = scope.get(id);
    const target = record.kind === 'extended' ? record.waypoint : record.target;
    const { sightline, observation } = target;
    assert.equal(sightline.frame, 'icrs');
    assert.equal(sightline.epoch, 'J2000');
    assert.match(sightline.reference, /^https:/);
    assert.match(observation.provenance.reference, /^https:/);
    if (expected.has(id)) assert.deepEqual([observation.redshift ?? observation.distance.value,
      observation.association, sightline.raDeg, sightline.decDeg], expected.get(id));
    const ra = sightline.raDeg * Math.PI / 180;
    const dec = sightline.decDeg * Math.PI / 180;
    const obliquity = 84381.448 / 3600 * Math.PI / 180;
    const x = Math.cos(dec) * Math.cos(ra), y = Math.cos(dec) * Math.sin(ra), z = Math.sin(dec);
    const expectedDir = [x, z * Math.cos(obliquity) - y * Math.sin(obliquity),
      -y * Math.cos(obliquity) - z * Math.sin(obliquity)];
    const actualKm = Math.hypot(...scientific.originKm);
    const parsecKm = 149597870.7 * 648000 / Math.PI;
    if (observation.kind === 'observed-redshift') {
      const [comoving, light] = referenceDistances(observation.redshift);
      assert.ok(Math.abs(actualKm / (comoving * parsecKm * 1e6) - 1) < 2e-11, id);
      assert.ok(Math.abs(anchor.distance.quantities.lightTravel.value / light - 1) < 2e-11, id);
      assert.throws(() => resolveReachDistance({ ...observation, peculiarVelocityKmS: -1 }), RangeError);
    } else {
      const scale = { kpc: 1e3, Mpc: 1e6 }[observation.distance.unit];
      assert.ok(Math.abs(actualKm / (observation.distance.value * parsecKm * scale) - 1) < 2e-11, id);
    }
    assert.ok(Math.hypot(...scientific.originKm.map((value, i) => value / actualKm - expectedDir[i])) < 2e-8, id);
    const invalidTarget = { ...target, sightline: { ...target.sightline, raDeg: 361 } };
    assert.throws(() => reachNavigationAnchor(record.kind === 'extended' ? { ...record, waypoint: invalidTarget }
      : { ...record, target: invalidTarget }), RangeError);
  }
}
const componentDistances = [];
for (const record of REACH_LENS_ASTRONOMY) {
  const lensAnchor = reachNavigationAnchor(record);
  assert.equal(lensAnchor.subject, record.lens.subject);
  assert.equal(lensAnchor.position.frame, 'icrf-to-j2000-ecliptic-y-up');
  assert.deepEqual(reachNavigationAnchor({ ...record, source: { ...record.source, sightline: { raDeg: 0, decDeg: 0 } },
    additionalDeflectors: [] }), lensAnchor);
  assert.throws(() => reachNavigationAnchor({ ...record, navigationPlane: 'source',
    source: { ...record.source, sightline: { ...record.source.sightline, kind: 'observed-image' } } }), RangeError);
  const otherPlane = referenceDistances(record.source.observation.redshift)[0];
  assert.notEqual(lensAnchor.distance.navigation.value, otherPlane);
  const incoming = Object.values(paired).find(pair => pair.calibrated.destinationId === record.destinationId
    && pair.calibrated.phase.kind === 'cruise');
  assert.ok(incoming);
  const wrong = structuredClone(incoming.calibrated);
  const chord = wrong.odometer.leg;
  const sourceAtWrongDepth = lensAnchor.position;
  const scale = otherPlane / lensAnchor.distance.navigation.value;
  chord.distanceKm = metric.recalibratedLegKm(routeInput.navigation.anchorFor(chord.fromId, chord.departureJd),
    { originKm: [sourceAtWrongDepth.x * scale, sourceAtWrongDepth.y * scale, sourceAtWrongDepth.z * scale], offsetKm: [0,0,0] });
  assert.equal(parseReachJourney(JSON.stringify(wrong), routeInput, hasTarget(next)), null, record.destinationId);
  for (const component of [record.lens, ...(record.additionalDeflectors ?? []), record.source]) {
    const [comovingMpc, lightTravelMpc] = referenceDistances(component.observation.redshift);
    const actual = module.exports.astronomy.resolveReachDistance(component.observation);
    assert.ok(Math.abs(actual.navigation.value / comovingMpc - 1) < 1e-11, component.subject);
    assert.ok(Math.abs(actual.quantities.lightTravel.value / lightTravelMpc - 1) < 1e-11, component.subject);
    componentDistances.push({ destinationId: record.destinationId, ...component, comovingMpc, lightTravelMpc });
  }
  const len = lensAnchor.distance.navigation.value * 3.0856775814913673e19;
  const ra = record.lens.sightline.raDeg * Math.PI / 180;
  const dec = record.lens.sightline.decDeg * Math.PI / 180;
  const tilt = 84381.448 * Math.PI / (180 * 3600);
  const x = Math.cos(dec) * Math.cos(ra), y = Math.cos(dec) * Math.sin(ra), z = Math.sin(dec);
  const expected = [x, z * Math.cos(tilt) - y * Math.sin(tilt), -y * Math.cos(tilt) - z * Math.sin(tilt)];
  assert.ok(Math.hypot(...['x','y','z'].map((axis, i) => lensAnchor.position[axis] / len - expected[i])) < 2e-8);
  for (const direction of ['outbound','inbound'])
    for (const phase of ['cruise','observe','departure'])
      assert.ok(Object.keys(paired).some(key => key.startsWith([direction, record.destinationId, phase].join('|')+'|')), record.destinationId);
}
function referenceDistances(z) {
  // Independent composite Simpson integration in log(1+z).
  const n = 16384;
  const h = Math.log1p(z) / n;
  let comoving = 0, light = 0;
  for (let i = 0; i <= n; i++) {
    const scale = Math.exp(i * h);
    const weight = (i === 0 || i === n) ? 1 : i % 2 === 0 ? 2 : 4;
    const term = weight / Math.sqrt(0.30 * scale ** 3 + 0.70);
    comoving += scale * term;
    light += term;
  }
  return [comoving, light].map(value => value * h / 3 * 299792.458 / 70);
}
for (const row of rows) {
  if (!(consolidated ? scope.has(row.from) || scope.has(row.to) : lensIds.includes(row.from) || lensIds.includes(row.to))) continue;
  const chord = Math.hypot(...row.afterToKm.map((position, i) => position - row.afterFromKm[i]));
  assert.ok(Math.abs(chord - row.afterKm) <= Math.max(row.afterKm * 2e-12, 4e-7), [row.from, row.to]);
}
assert.notEqual(metric.reachDevelopmentJourneyKey(routeInput),
  metric.reachDevelopmentJourneyKey({ ...routeInput, version: 1 }));
function verifyGalaxyMemberIsolation() {
  assert.equal(routeInput.version, 6);
  assert.equal(next.director.stops[0].id, 'earth');
  assert.equal(priorCatalogue?.length, 161);
  assert.equal(scope.size, priorCatalogue.length + memberIds.length);
  assert.equal(archived.timing.expected.roundTrip, 290084);
  const stage4C = pilot.reachAstronomicalPilotRoute(v17.world, '4C');
  assert.equal(stage4C.version, 5);
  assert.notEqual(metric.reachDevelopmentJourneyKey(stage4C), metric.reachDevelopmentJourneyKey(routeInput));
  const affected = rows.filter(row => memberIds.includes(row.from) || memberIds.includes(row.to));
  for (const [index, row] of rows.entries())
    if (!affected.includes(row)) assert.equal(row.afterKm, priorShadow.rows[index].afterKm);
  for (const id of memberIds) {
    assert.deepEqual(routeInput.navigation.anchorFor(id, epoch + 365), routeInput.navigation.anchorFor(id, epoch));
    const association = scope.get(id).record.target.observation.association;
    assert.match(cardRows(id)[0][1], association === 'proxy' ? /host proxy/ : /kpc/);
    assert.ok(Object.isFrozen(cardRows(id)) && cardRows(id).every(Object.isFrozen));
  }

  const originalPlane = Universe.prototype.galaxyPlanePoint;
  function withVisualPlane(mutation) {
    let changed = 0;
    Universe.prototype.galaxyPlanePoint = function (index, ra, dec) {
      const baseline = originalPlane.call(this, index, ra, dec);
      const result = mutation.call(this, index, ra, dec, baseline);
      if (!result.equals(baseline)) changed++;
      return result;
    };
    try { return { run: make(null, 'calibrated'), changed }; }
    finally { Universe.prototype.galaxyPlanePoint = originalPlane; }
  }
  const perturbOrientation = (pa, inclination) => function (index, ra, dec, baseline) {
    // Replace the authored basis for the four affected host discs, preserving host centres.
    const authored = [[35, 77], [23, 54], [170, 35], [45, 60]][index - 1];
    if (!authored) return baseline;
    const dir = this.galaxies.position(index).normalize();
    const basis = module.exports.galaxyBasisFromSky(dir, authored[0] + pa, authored[1] + inclination, new THREE.Matrix3());
    const offset = index * 3;
    this.galaxies.normal.set(basis.elements.slice(3, 6), offset);
    this.galaxies.major.set(basis.elements.slice(0, 3), offset);
    return originalPlane.call(this, index, ra, dec);
  };
  function assertNavigation(run) {
    assert.deepEqual(ids.map(id => run.director.route.navigation.anchorFor(id, epoch)),
      ids.map(id => routeInput.navigation.anchorFor(id, epoch)));
    for (const row of affected)
      assert.equal(run.director.makeLeg(row.from, row.to).distanceKm, row.afterKm);
  }
  const mutations = [
    ['disc inclination', perturbOrientation(0, 13)],
    ['host position angle', perturbOrientation(31, 0)],
    ['presentation offsets', (_index, _ra, _dec, baseline) => baseline.clone().add(new THREE.Vector3(10, 20, -30))],
  ].map(([name, mutation]) => {
    const {run, changed} = withVisualPlane(mutation);
    assert.ok(changed > 0, name);
    assertNavigation(run);
    return {name, changed};
  });
  const fixtureId = 'l-g1';
  const fixtureStop = routeInput.stops.find(stop => stop.id === fixtureId);
  const scaled = make(null, 'calibrated');
  const landmark = scaled.world.landmark(fixtureId);
  const baseRadius = scaled.director.pointRadius(fixtureStop);
  landmark.def.radiusPc *= 2;
  assert.equal(scaled.director.pointRadius(fixtureStop), baseRadius * 2);
  assertNavigation(scaled);
  mutations.push({name: 'local scene scale', changed: 1});
  const framed = make(null, 'calibrated');
  const framedStop = routeInput.stops.find(stop => stop.id === 'l-ngc1850');
  const originalVantage = framed.director.pointVantage.bind(framed.director);
  const incoming = new THREE.Vector3(1, 2, 3);
  const beforeVantage = originalVantage(framedStop, incoming);
  assert.ok(beforeVantage, framedStop.id);
  framed.director.pointVantage = (stop, vector) => {
    const vantage = originalVantage(stop, vector);
    return stop.id === framedStop.id ? { ...vantage, direction: new THREE.Vector3(1, 0, 0) } : vantage;
  };
  assert.notDeepEqual(framed.director.pointVantage(framedStop, incoming), beforeVantage);
  assertNavigation(framed);
  mutations.push({name: 'component framing', changed: 1});
  return {mutations, invariantVectorsPerMutation: ids.length, invariantDirectedChordsPerMutation: affected.length,
    priorAnchorsPreserved: priorCatalogue.length};
}

function verifyScientificChanges() {
  const reverseCases = [];
  for (const id of options.stage4e ? extendedIds : memberIds) {
    const saved = paired['outbound|' + id + '|observe|0.48'].calibrated;
    const original = make(saved, 'calibrated');
    const {navigation} = original.director.route;
    const record = scope.get(id).record;
    const field = record.kind === 'extended' ? 'waypoint' : 'target';
    const component = record[field];
    const changedRecord = { ...record, [field]: { ...component,
      observation: { ...component.observation, measurementInterval: undefined,
        distance: { ...component.observation.distance, value: component.observation.distance.value * 1.25 } } } };
    const altered = science.reachScientificCatalogue([changedRecord]).get(id).point;
    const changed = make(saved, { ...original.director.route, navigation: { ...navigation,
      anchorFor: (target, jd) => target === id ? altered : navigation.anchorFor(target, jd) } });
    assert.notDeepEqual(navigation.anchorFor(id, epoch), altered);
    const stop = routeInput.stops.find(entry => entry.id === id);
    const localPoint = director => director.point(stop) ?? director.destination(stop).position;
    assert.deepEqual(localPoint(original.director).toArray(), localPoint(changed.director).toArray());
    const edge = rows.find(row => row.to === id);
    assert.notEqual(original.director.makeLeg(edge.from, id).distanceKm, changed.director.makeLeg(edge.from, id).distanceKm);
    for (let i = 0; i < 4; i++) {
      assert.deepEqual(original.camera.position.toArray(), changed.camera.position.toArray(), id);
      assert.deepEqual(original.camera.quaternion.toArray(), changed.camera.quaternion.toArray(), id);
      step(original);
      step(changed);
    }
    reverseCases.push(id);
  }
  return reverseCases;
}
function verifyExtendedIsolation() {
  assert.equal(routeInput.version, 7);
  assert.equal(priorCatalogue?.length, 173);
  assert.equal(scope.size, 173 + extendedIds.length);
  assert.equal(next.director.stops[0].id, 'earth');
  assert.equal(archived.timing.expected.roundTrip, 290084);
  const prior = pilot.reachAstronomicalPilotRoute(v17.world, '4D');
  assert.equal(prior.version, 6);
  assert.notEqual(metric.reachDevelopmentJourneyKey(prior), metric.reachDevelopmentJourneyKey(routeInput));
  const affected = rows.filter(row => extendedIds.includes(row.from) || extendedIds.includes(row.to));
  for (const [index, row] of rows.entries()) {
    if (!affected.includes(row)) assert.equal(row.afterKm, priorShadow.rows[index].afterKm);
  }
  for (const id of extendedIds) {
    const { record, point } = scope.get(id);
    assert.equal(record.kind, 'extended');
    assert.deepEqual(routeInput.navigation.anchorFor(id, epoch + 365), point);
    assert.equal(cardRows(id)[1][1], record.waypoint.subject);
    assert.equal(cardRows(id)[0][1].includes('provisional proxy'), record.waypoint.observation.association === 'proxy');
    assert.ok(Object.isFrozen(cardRows(id)) && cardRows(id).every(Object.isFrozen));
  }
  const shared = [['l-m1', 'l-crabpsr'], ['sgra', 'galaxy:g0']];
  for (const [left, right] of shared) {
    assert.deepEqual(routeInput.navigation.anchorFor(left, epoch), routeInput.navigation.anchorFor(right, epoch));
    assert.equal(next.director.makeLeg(left, right).distanceKm, 0);
    assert.equal(next.director.makeLeg(right, left).distanceKm, 0);
  }
  const run = make(null, 'calibrated');
  const navigation = run.director.route.navigation;
  const vectors = ids.map(id => structuredClone(navigation.anchorFor(id, epoch)));
  const stage4e = module.exports.stage4eLayers;
  const sharedUniforms = {
    basis: { value: new THREE.Matrix3() }, center: { value: new THREE.Vector3() },
    pxPerRad: { value: 1 }, skyRadius: { value: 1 }, opacity: { value: 1 },
  };
  const materials = stage4e.makeReachV17Stage4Materials('radcliffe', sharedUniforms);
  const [mesh] = stage4e.makeReachV17Stage4Meshes('radcliffe', materials);
  const [material] = materials;
  const radcliffe = run.world.landmark('l-v17-radcliffe');
  const particles = [];
  module.exports.reachV17Stage1Samples.radioarc((x, y, z) => particles.push(x, y, z), new module.exports.Rng(194));
  const geometry = new THREE.BufferGeometry();
  const positions = new THREE.Float32BufferAttribute(particles, 3);
  geometry.setAttribute('position', positions);
  assert.ok(positions.count > 0);
  const mutations = [
    ['nebula mesh extent', () => mesh.geometry.scale(1.5, 1.2, 1)],
    ['particle distribution', () => {
      const old = positions.getX(0);
      positions.setX(0, old + 20);
      assert.notEqual(positions.getX(0), old);
    }],
    ['cloud density distribution', () => material.uniforms.map.value.image.data.reverse()],
    ['artistic depth', () => mesh.scale.setZ(3)],
    ['local scene scale', () => { radcliffe.def.radiusPc *= 2; }],
    ['camera orientation', () => run.camera.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), 0.7)],
    ['presentation centre', () => radcliffe.positionPc.add(new THREE.Vector3(8, -3, 6))],
    ['animation state', () => stage4e.updateReachV17Stage4Materials('radcliffe', materials, 0.9)],
    ['reconstructed structural orientation', () => sharedUniforms.basis.value.set(0, 1, 0, -1, 0, 0, 0, 0, 1)],
  ].map(([name, change]) => {
    change();
    assert.deepEqual(ids.map(id => navigation.anchorFor(id, epoch)), vectors, name);
    for (const row of affected) assert.equal(run.director.makeLeg(row.from, row.to).distanceKm, row.afterKm, name);
    return name;
  });
  geometry.dispose();
  mesh.geometry.dispose();
  for (const material of materials) material.dispose();
  return {mutations, invariantVectorsPerMutation: ids.length, invariantDirectedChordsPerMutation: affected.length,
    priorAnchorsPreserved: priorCatalogue.length, shared};
}

if (invariance) invariance.reverseCases = verifyScientificChanges();
if (options.stage4e) {
  const zeroCruises = Object.entries(paired).filter(([key, pair]) => key.split('|')[2] === 'cruise'
    && pair.calibrated.odometer.leg.distanceKm === 0 && ['l-m1', 'l-crabpsr'].includes(pair.calibrated.odometer.leg.toId));
  assert.deepEqual(new Set(zeroCruises.map(([key]) => key.split('|')[0])), new Set(['outbound', 'inbound']));
  invariance.zeroCruises = zeroCruises.map(([key]) => key);
}
if (out) {
  mkdirSync(out,{recursive:true});
  if (invariance) writeFileSync(join(out, 'invariance.json'), JSON.stringify(invariance, null, 2));
  for(const [file, data] of Object.entries({shadow,paired,rejected,precision,catalogue,componentDistances,binary:{binaryNow,binaryLater}}))
    writeFileSync(join(out,file+'.json'),JSON.stringify(data,null,2));
}
console.log(JSON.stringify({shadow:{...shadow,rows:undefined}, paired:Object.keys(paired).length,
  rejected:Object.keys(rejected), catalogue:catalogue.map(({record,rows})=>[record.destinationId,rows])}));
assert.equal(Object.keys(rejected).length,0);
