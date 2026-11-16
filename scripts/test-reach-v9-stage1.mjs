import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { rolldown } from 'rolldown';
import * as THREE from 'three';

const entry = `
  export { ReachVoyageDirector, REACH_V9_STAGE1_STOPS, REACH_PRODUCTION_ROUTE,
    reachPreviewRoute } from './src/reach/ReachVoyageDirector.ts';
  export { destinationRef, destinationSystem } from './src/reach/ReachDestinations.ts';
  export { parseReachJourney, reachStopIdsForVersion, V8_STOP_IDS,
    REACH_ITINERARY_VERSION } from './src/reach/JourneyState.ts';
  export { CameraController } from './src/camera/CameraController.ts';
  export { TimeSystem } from './src/core/TimeSystem.ts';
  export { Universe } from './src/core/Universe.ts';
  export { StarCatalog } from './src/data/StarCatalog.ts';
  export { ReachTiming } from './src/reach/ReachTiming.ts';
  export { PARSEC_KM } from './src/core/constants.ts';
  export { LANDMARKS } from './src/data/landmarks.ts';
  export { LANDMARK_IMAGES } from './src/data/landmarkImages.ts';
  export { raDecToScene } from './src/math/frames.ts';
  export { reachInfoTarget } from './src/reach/ReachInfoCard.ts';
`;
const bundle = await rolldown({ input: '\0reach-v9-stage1-test',
  external: (id) => id === 'three' || id.includes('i18n'),
  plugins: [{ name: 'reach-v9-stage1-test',
    resolveId(id, importer) {
      if (id === '\0reach-v9-stage1-test') return id;
      if (id.endsWith('?raw') && importer) return `${resolve(dirname(importer), id.slice(0, -4))}?raw`;
    },
    load(id) {
      if (id === '\0reach-v9-stage1-test') return entry;
      if (id.endsWith('?raw')) return `export default ${JSON.stringify(readFileSync(id.slice(0, -4), 'utf8'))};`;
    },
  }],
});
const output = await bundle.generate({ format: 'cjs' });
await bundle.close();
const module = { exports: {} };
new Function('require', 'module', 'exports', output.output[0].code)(
  (id) => id === 'three' ? THREE : { _: (s) => s, fixed: String, fmtNum: String, localeTag: () => 'en' },
  module, module.exports);
const { ReachVoyageDirector, REACH_V9_STAGE1_STOPS, REACH_PRODUCTION_ROUTE, reachPreviewRoute,
  destinationRef, destinationSystem, parseReachJourney, reachStopIdsForVersion, V8_STOP_IDS,
  REACH_ITINERARY_VERSION, CameraController, TimeSystem, Universe, StarCatalog, ReachTiming,
  PARSEC_KM, LANDMARKS, LANDMARK_IMAGES, raDecToScene, reachInfoTarget } = module.exports;
const v8Hash = createHash('sha256').update(JSON.stringify(V8_STOP_IDS)).digest('hex');
console.log('V8 ordered IDs SHA-256:', v8Hash);
assert.equal(v8Hash, '610c3064f5faac9f788a1dc44234a84dca961559da9caec4a1fcd921242facfd');
assert.equal(REACH_ITINERARY_VERSION, 9);
assert.equal(REACH_PRODUCTION_ROUTE.version, 9);
assert.equal(REACH_PRODUCTION_ROUTE.id, 'solar-system-41');
assert.equal(REACH_PRODUCTION_ROUTE.stops.length, 112);
assert.deepEqual(REACH_PRODUCTION_ROUTE.stops.slice(0, 86).map((s) => s.id), V8_STOP_IDS);
assert.equal(reachStopIdsForVersion(10), null);
assert.equal(reachPreviewRoute('v9'), null);
const route = reachPreviewRoute('v9-stage1');
assert.equal(route.id, 'preview:v9-stage1');
assert.equal(route.version, 1, 'fixture version is not a production V9 declaration');
assert.equal(route.repeat, true, 'loop permits testing the final target departure');
assert.deepEqual(route.stops.slice(1), REACH_V9_STAGE1_STOPS);
assert.equal(new Set(route.stops.map((s) => s.id)).size, 4, 'no duplicate fixture destinations');
const v1Index = LANDMARKS.findIndex((l) => l.id === 'l-m31v1');
assert.equal(v1Index, 23, 'existing indexed stellar identity must remain stable');
assert.deepEqual(route.stops.map((s) => s.id), ['earth', 'l-ngc346', 'star:l23', 'l-ngc604']);
assert.deepEqual(REACH_V9_STAGE1_STOPS.map(destinationRef), [
  { kind: 'landmark', landmarkId: 'l-ngc346' },
  { kind: 'star', starId: 'l23' },
  { kind: 'landmark', landmarkId: 'l-ngc604' },
]);
for (const stop of REACH_V9_STAGE1_STOPS) assert.ok(!V8_STOP_IDS.includes(stop.id));
for (const id of ['star:l15', 'l-30dor', 'l-sn1987a', 'star:l17']) assert.ok(V8_STOP_IDS.includes(id));
console.log('PASS stable identities, encounter types, V8 list/order and no production V9 registration');

const bin = readFileSync('public/data/stars.bin');
const catalog = new StarCatalog(bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength),
  JSON.parse(readFileSync('public/data/star-names.json', 'utf8')));
const input = { flush: () => ({ dx: 0, dy: 0, wheel: 0, pinch: 0, panX: 0, panY: 0 }), down: () => false };
const fov = 50 * Math.PI / 180;
// Short deterministic phases, without changing the production timing table.
class FixtureTiming extends ReachTiming {
  travel() { return 2; }
  observe() { return 1; }
  departure() { return 0.5; }
}
function makeRun(saved = null, selectedRoute = route) {
  const time = new TimeSystem(new Date('2026-11-16T00:00:00Z'));
  if (saved) { time.setRate(saved.simulation.rate); time.jd = saved.simulation.jd; }
  const universe = new Universe(catalog);
  universe.switchTo(saved?.frame.starId ?? destinationSystem(selectedRoute.stops[0]), time.jd, time.t);
  universe.update(time.jd, time.t);
  const camera = new CameraController(universe);
  const director = new ReachVoyageDirector(universe, camera, time, new FixtureTiming('preview'),
    saved, undefined, selectedRoute, fov);
  return { universe, camera, director, time };
}
function step(run) {
  const dt = 0.1;
  run.time.advance(dt); run.universe.update(run.time.jd, run.time.t);
  if (!run.director.directing) run.camera.update(dt, input, 1280, 720, fov);
  run.director.update(dt, false);
  assert.ok(run.camera.position.toArray().every(Number.isFinite));
}
function until(run, match) {
  for (let i = 0; i < 150; i++) { step(run); const s = run.director.capture(); if (match(s)) return s; }
  throw new Error('Stage 1 phase not reached within deterministic bound');
}
function hasBody(universe, id) {
  const stop = route.stops.find((s) => s.id === id);
  if (stop) {
    const ref = destinationRef(stop);
    if (ref.kind === 'landmark') return !!universe.landmark(ref.landmarkId);
    const system = universe.system(ref.kind === 'star' ? ref.starId : ref.systemId);
    return !!(ref.kind === 'star' ? system.star : system.get(ref.bodyId));
  }
  return !!universe.get(id) || !!universe.system('c0').get(id);
}
function restart(run, state) {
  const parsed = parseReachJourney(JSON.stringify(state), route, (id) => hasBody(run.universe, id));
  assert.ok(parsed, `${state.destinationId} ${state.phase.kind} validates`);
  assert.equal(parseReachJourney(JSON.stringify(state), REACH_PRODUCTION_ROUTE, () => true), null);
  const restored = makeRun(parsed);
  assert.equal(restored.camera.position.distanceTo(run.camera.position), 0);
  assert.ok(restored.camera.quaternion.angleTo(run.camera.quaternion) < 1e-6);
  for (let i = 0; i < 3; i++) {
    step(run); step(restored);
    const a = run.director.capture(), b = restored.director.capture();
    assert.equal(b.destinationId, a.destinationId); assert.equal(b.phase.kind, a.phase.kind);
    assert.ok(restored.camera.position.distanceTo(run.camera.position) < 1e7, 'continued large-coordinate position');
    assert.ok(restored.camera.quaternion.angleTo(run.camera.quaternion) < 1e-5);
    assert.ok(Math.abs(b.odometer.completedKm - a.odometer.completedKm) < 1e-3);
    assert.deepEqual(b.odometer.leg, a.odometer.leg);
  }
  return restored;
}
let run = makeRun();
const targets = ['l-ngc346', 'l-m31v1', 'l-ngc604'].map((id) => run.universe.landmark(id));
assert.ok(targets.every(Boolean));
assert.deepEqual(run.universe.extraSystem('l23').bodies().map((body) => body.id), ['l-m31v1'],
  'authored V1 system contains only the existing star, with no invented planets');
const hosts = targets.map((l) => run.universe.galaxies.rawName(l.galaxy));
assert.deepEqual(targets.map((l) => l.galaxy), [4, 1, 2], 'SMC, M31, M33 host identities');
let previousDistance = 0;
for (const l of targets) {
  const d = l.positionPc.length(), host = run.universe.galaxies.position(l.galaxy);
  assert.ok(Number.isFinite(d) && d > previousDistance);
  assert.ok(d > host.length() * 0.8 && d < host.length() * 1.2);
  assert.ok(l.positionPc.clone().normalize().dot(raDecToScene(l.def.ra, l.def.dec)) > 0.999999999);
  if (l.systemId) assert.ok(run.universe.system(l.systemId).origin.distanceTo(l.positionPc.clone().multiplyScalar(PARSEC_KM)) < 1e3);
  console.log(`${l.def.id}: host=${hosts[targets.indexOf(l)]}, distancePc=${d}, system=${l.systemId}`);
  previousDistance = d;
}
console.log('PASS finite host-relative positions, sightlines, outbound distance order and stellar frame');
let completed = 0;
for (let index = 1; index < route.stops.length; index++) {
  const stop = route.stops[index], target = targets[index - 1];
  const cruise = until(run, (s) => s.destinationId === stop.id && s.phase.kind === 'cruise' && s.phase.elapsed > 0.1);
  const origin = run.universe.current.origin;
  const worldTarget = target.positionPc.clone().multiplyScalar(PARSEC_KM);
  const previousTarget = index === 1 ? run.universe.system('c0').get('earth').position : targets[index - 2].positionPc.clone().multiplyScalar(PARSEC_KM);
  const distance = worldTarget.distanceTo(previousTarget);
  assert.ok(Math.abs(cruise.odometer.leg.distanceKm - distance) / distance < 1e-8);
  assert.equal(run.camera.autopilot.kind, stop.profile === 'landmark' ? 'gotoPoint' : 'goto');
  const aimed = run.camera.autopilot.point ?? run.camera.autopilot.target.position;
  assert.ok(aimed.clone().add(origin).distanceTo(worldTarget) < 1e4);
  const invalid = structuredClone(cruise); invalid.camera.flight.targetId = 'missing-v9-target';
  assert.equal(parseReachJourney(JSON.stringify(invalid), route, (id) => hasBody(run.universe, id)), null);
  run = restart(run, cruise);
  const observe = until(run, (s) => s.destinationId === stop.id && s.phase.kind === 'observe' && s.phase.elapsed > 0.1);
  completed += cruise.odometer.leg.distanceKm;
  assert.ok(Math.abs(observe.odometer.completedKm - completed) / completed < 1e-12);
  assert.equal(observe.odometer.leg, null);
  assert.deepEqual(reachInfoTarget(run.director.observation, true, destinationRef), destinationRef(stop));
  assert.equal(run.camera.target === null, stop.profile === 'landmark');
  if (stop.profile === 'landmark') assert.equal(run.camera.anchor.name, stop.label);
  else assert.equal(run.camera.target.id, 'l-m31v1');
  run = restart(run, observe);
  const depart = until(run, (s) => s.destinationId === stop.id && s.phase.kind === 'departure' && s.phase.elapsed > 0.1);
  assert.equal(depart.phase.nextId, route.stops[(index + 1) % route.stops.length].id);
  assert.equal(depart.phase.sourceId, target.def.id);
  run = restart(run, depart);
  console.log(`PASS ${stop.id} approach, observation, departure/progression, odometer and three fresh reconstructions`);
}
until(run, (s) => s.destinationId === 'earth' && s.phase.kind === 'observe');
assert.ok(run.director.distanceTravelledKm > completed, 'final target departs and return leg completes');
assert.throws(() => makeRun(null, { ...route, stops: [route.stops[0],
  { id: 'missing', profile: 'landmark', ref: { kind: 'landmark', landmarkId: 'missing' } }] }), /Reach landmark missing/);
assert.throws(() => makeRun(null, { ...route, stops: [route.stops[0],
  { id: 'missing', profile: 'star', ref: { kind: 'body', systemId: 'c0', bodyId: 'missing' } }] }), /Reach destination missing/);
for (const [id, hash] of [['l-ngc346', '1385aff660c53a5ccb3b30775d123022ab34e85ab1fddbba19010419c5f84f61'],
  ['l-ngc604', '0487bc8bbfece099ef701315c07a589e5925a4f57c25a557dd3ea5d6e3434259']]) {
  const asset = `public/nebulae/${LANDMARK_IMAGES[id].file}.jpg`;
  assert.equal(createHash('sha256').update(readFileSync(asset)).digest('hex'), hash);
}
console.log('PASS no unrelated-body fallback, final departure, offline asset identities; 9 reconstruction cases total');
