import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { rolldown } from 'rolldown';
import * as THREE from 'three';

const entry = `
  export { ReachVoyageDirector, REACH_V9_STAGE3_STOPS, REACH_PRODUCTION_ROUTE,
    reachPreviewRoute } from './src/reach/ReachVoyageDirector.ts';
  export { destinationRef, destinationSystem } from './src/reach/ReachDestinations.ts';
  export { parseReachJourney, reachStopIdsForVersion, V8_STOP_IDS,
    REACH_ITINERARY_VERSION } from './src/reach/JourneyState.ts';
  export { reachGalaxyIndex, reachGalaxyVantage, reachGalaxyCloudSlots } from './src/reach/ReachGalaxyEncounter.ts';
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
const bundle = await rolldown({ input: '\0reach-v9-stage3-test',
  external: (id) => id === 'three' || id.includes('i18n'),
  plugins: [{ name: 'reach-v9-stage3-test',
    resolveId(id, importer) {
      if (id === '\0reach-v9-stage3-test') return id;
      if (id.endsWith('?raw') && importer) return `${resolve(dirname(importer), id.slice(0, -4))}?raw`;
    },
    load(id) {
      if (id === '\0reach-v9-stage3-test') return entry;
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
const { ReachVoyageDirector, REACH_V9_STAGE3_STOPS, REACH_PRODUCTION_ROUTE, reachPreviewRoute,
  destinationRef, destinationSystem, parseReachJourney, reachStopIdsForVersion, V8_STOP_IDS,
  REACH_ITINERARY_VERSION, CameraController, TimeSystem, Universe, StarCatalog, ReachTiming,
  PARSEC_KM, LANDMARKS, LANDMARK_IMAGES, raDecToScene, reachInfoTarget, reachGalaxyIndex, reachGalaxyVantage, reachGalaxyCloudSlots } = module.exports;
const v8Hash = createHash('sha256').update(JSON.stringify(V8_STOP_IDS)).digest('hex');
assert.equal(v8Hash, '610c3064f5faac9f788a1dc44234a84dca961559da9caec4a1fcd921242facfd');
assert.equal(REACH_ITINERARY_VERSION, 9);
assert.equal(REACH_PRODUCTION_ROUTE.version, 9);
assert.deepEqual(REACH_PRODUCTION_ROUTE.stops.slice(0, 86).map((s) => s.id), V8_STOP_IDS);
assert.equal(V8_STOP_IDS.length, 86);
assert.equal(reachStopIdsForVersion(10), null);
assert.equal(reachPreviewRoute('v9'), null);
assert.deepEqual(reachPreviewRoute('v9-stage1').stops.map((s) => s.id), ['earth', 'l-ngc346', 'star:l23', 'l-ngc604']);
const route = reachPreviewRoute('v9-stage3');
assert.equal(route.id, 'preview:v9-stage3'); assert.equal(route.version, 1);
assert.deepEqual(route.stops.slice(1), REACH_V9_STAGE3_STOPS);
assert.deepEqual(route.stops.map((s) => s.id), ['earth', ...['g3','g4','g5','g1','g6','g2','g16','g14','g20','g19','g17','g22','g36','g23','g24','g25'].map((id) => `galaxy:${id}`)]);
assert.ok(REACH_V9_STAGE3_STOPS.every((s) => s.profile === 'galaxy' && destinationSystem(s) === 'c0'));
console.log('PASS catalogue IDs, isolated Stage 3 route, Stage 1 identities, and unchanged V8 order/version');

const bin = readFileSync('public/data/stars.bin');
const catalog = new StarCatalog(bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength),
  JSON.parse(readFileSync('public/data/star-names.json', 'utf8')));
const input = { flush: () => ({ dx: 0, dy: 0, wheel: 0, pinch: 0, panX: 0, panY: 0 }), down: () => false };
const fov = 50 * Math.PI / 180;
class FixtureTiming extends ReachTiming {
  travel() { return 4; }
  observe() { return 2; }
  departure() { return 1; }
}
function makeRun(saved = null, selected = route) {
  const time = new TimeSystem(new Date('2026-11-16T00:00:00Z'));
  if (saved) { time.jd = saved.simulation.jd; time.setRate(saved.simulation.rate); }
  const universe = new Universe(catalog);
  universe.switchTo(saved?.frame.starId ?? destinationSystem(selected.stops[0]), time.jd, time.t);
  universe.update(time.jd, time.t);
  const camera = new CameraController(universe);
  const director = new ReachVoyageDirector(universe, camera, time, new FixtureTiming('preview'), saved, undefined, selected, fov);
  return { universe, camera, director, time };
}
function step(run) {
  const dt = 0.1; run.time.advance(dt); run.universe.update(run.time.jd, run.time.t);
  if (!run.director.directing) run.camera.update(dt, input, 1280, 720, fov);
  run.director.update(dt, false);
  assert.ok(run.camera.position.toArray().every(Number.isFinite));
}
function until(run, match) {
  for (let i = 0; i < 250; i++) { step(run); const state = run.director.capture(); if (match(state)) return state; }
  throw new Error('Galaxy phase not reached within deterministic bound');
}
function hasBody(u, id) {
  const stop = route.stops.find((s) => s.id === id);
  if (stop?.ref?.kind === 'galaxy') {
    try { reachGalaxyIndex(u.galaxies, stop.ref.galaxyId); return true; } catch { return false; }
  }
  return !!u.get(id) || !!u.system('c0').get(id);
}
let restores = 0;
function restart(run, state, label) {
  const parsed = parseReachJourney(JSON.stringify(state), route, (id) => hasBody(run.universe, id));
  assert.ok(parsed, `${label} checkpoint validates`);
  assert.equal(parseReachJourney(JSON.stringify(state), REACH_PRODUCTION_ROUTE, () => true), null);
  const copy = makeRun(parsed);
  assert.equal(copy.camera.position.distanceTo(run.camera.position), 0);
  assert.ok(copy.camera.quaternion.angleTo(run.camera.quaternion) < 1e-6);
  assert.equal(copy.camera.reference.id, 'sun'); assert.equal(copy.camera.target, null);
  assert.equal(!!copy.camera.anchor, state.phase.kind !== 'cruise');
  if (copy.camera.anchor) {
    assert.equal(copy.camera.anchor.radius, run.camera.anchor.radius);
    assert.equal(copy.camera.anchor.name, run.camera.anchor.name);
    assert.equal(copy.camera.anchor.position.distanceTo(run.camera.anchor.position), 0);
  }
  for (let i = 0; i < 2; i++) {
    step(run); step(copy);
    const a = run.director.capture(), b = copy.director.capture();
    assert.deepEqual(b.phase, a.phase); assert.deepEqual(b.odometer, a.odometer);
    assert.ok(copy.camera.position.distanceTo(run.camera.position) < 1e7, 'same path at extragalactic floating-point scale');
    assert.ok(copy.camera.quaternion.angleTo(run.camera.quaternion) < 1e-6);
  }
  restores++; return copy;
}
let run = makeRun();
const radii = [4950,2900,1250,23000,2600,9000,10000,13500,5500,13500,12500,26000,20000,11500,14500,20000];
const types = ['Irr','Irr','E','S','E','S','S','SB','Irr','S','S0','S','SB','S','S0','E'];
const distancesMpc = [0.05,0.061,0.76,0.78,0.82,0.84,1.9,3.5,3.5,3.6,3.8,6.4,7.2,8.6,9.6,16.4];
assert.equal(new Set(REACH_V9_STAGE3_STOPS.map((s) => s.id)).size,16);
for (const old of reachPreviewRoute('v9-stage2').stops.slice(1))
  assert.deepEqual(REACH_V9_STAGE3_STOPS.find((s) => s.id === old.id),old);
const identities = [];
let sum = 0, previousDistance = 0;
const ratios = [];
for (let i = 1; i < route.stops.length; i++) {
  const stop = route.stops[i], index = reachGalaxyIndex(run.universe.galaxies, stop.ref.galaxyId);
  const model = run.universe.galaxies.model(index);
  assert.equal(model.p.id, stop.ref.galaxyId); assert.equal(model.p.catalog, true);
  assert.equal(model.radius, radii[i - 1]); assert.equal(model.p.type, types[i - 1]);
  assert.ok(model.center.length() >= previousDistance - 1, 'nondecreasing distance with equal-distance catalogues'); previousDistance = model.center.length();
  assert.ok(Math.abs(model.center.length() - distancesMpc[i-1]*1e6) < distancesMpc[i-1], 'catalogue position/distance');
  identities.push({id:stop.id,label:stop.label,index,type:model.p.type,radiusPc:model.radius,centerPc:model.center.toArray(),distancePc:model.center.length()});
  const normal = new THREE.Vector3().setFromMatrix3Column(model.basis, 1);
  assert.ok(Math.abs(normal.length() - 1) < 1e-5);
  const center = model.center.clone().multiplyScalar(PARSEC_KM);
  let cruise = until(run, (s) => s.destinationId === stop.id && s.phase.kind === 'cruise' && s.phase.elapsed > 0.1);
  const flight = run.camera.autopilot;
  assert.equal(flight.kind, 'gotoPoint'); assert.equal(flight.target, null);
  assert.ok(flight.point.distanceTo(center) < 1e4);
  const expected = reachGalaxyVantage(model, flight.r0, fov);
  assert.ok(flight.dir1.distanceTo(expected.direction) < 1e-12);
  assert.ok(Math.abs(flight.dist1 - expected.distanceKm) / expected.distanceKm < 1e-12);
  assert.ok(flight.dist1 > model.radius * PARSEC_KM * 3 && flight.dist1 < model.radius * PARSEC_KM * 8,
    'whole-galaxy view lies in fully visible near-cloud range, outside containing-galaxy sprite hiding');
  if (model.p.type !== 'E') assert.ok(Math.abs(flight.dir1.dot(normal)) > 0.55, 'avoid edge-on disc/irregular view');
  ratios.push(flight.dist1 / (model.radius * PARSEC_KM));
  const source = i === 1 ? run.universe.get('earth').position
    : run.universe.galaxies.model(reachGalaxyIndex(run.universe.galaxies, route.stops[i - 1].ref.galaxyId)).center.clone().multiplyScalar(PARSEC_KM);
  assert.ok(Math.abs(cruise.odometer.leg.distanceKm - center.distanceTo(source)) / center.distanceTo(source) < 1e-12);
  const leg = cruise.odometer.leg.distanceKm;
  run = restart(run, cruise, `${stop.id} travel`);
  cruise = until(run, (s) => s.destinationId === stop.id && s.phase.kind === 'cruise' && s.phase.elapsed > 3);
  run = restart(run, cruise, `${stop.id} approach`);
  const invalid = structuredClone(cruise); invalid.camera.flight.targetId = 'galaxy:g999';
  assert.equal(parseReachJourney(JSON.stringify(invalid), route, (id) => hasBody(run.universe, id)), null);
  const observe = until(run, (s) => s.destinationId === stop.id && s.phase.kind === 'observe' && s.phase.elapsed > 0.1);
  sum += leg; assert.ok(Math.abs(observe.odometer.completedKm - sum) / sum < 1e-12);
  assert.equal(observe.odometer.leg, null);
  assert.equal(run.camera.target, null); assert.equal(run.camera.reference.id, 'sun');
  assert.equal(run.camera.anchor.name, stop.label);
  assert.ok(run.camera.anchor.position.distanceTo(center) < 1e4);
  const toGalaxy = center.clone().sub(run.camera.position);
  const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(run.camera.quaternion);
  assert.ok(forward.dot(toGalaxy.clone().normalize()) > 0.999999, 'galaxy centre in view');
  const fraction = Math.tan(Math.asin(model.radius * PARSEC_KM / toGalaxy.length())) / Math.tan(fov / 2);
  assert.ok(fraction >= 0.30 && fraction <= 0.44, 'useful bounded angular framing');
  assert.deepEqual(reachInfoTarget(run.director.observation, true, destinationRef), stop.ref);
  run = restart(run, observe, `${stop.id} observation`);
  const departure = until(run, (s) => s.destinationId === stop.id && s.phase.kind === 'departure' && s.phase.elapsed > 0.1);
  assert.equal(departure.phase.sourceId, stop.id);
  assert.equal(departure.phase.nextId, route.stops[(i + 1) % route.stops.length].id);
  run = restart(run, departure, `${stop.id} departure`);
  console.log(`PASS ${stop.id}: ${model.p.type}, radius=${model.radius} pc, centre=${model.center.length()} pc, observation=${ratios.at(-1)} radii; travel/approach/observe/departure restarts`);
}
assert.equal(new Set(ratios.map((x) => x.toFixed(5))).size, 3, 'morphology changes framing, not a single constant');
until(run, (s) => s.destinationId === 'earth' && s.phase.kind === 'observe');
assert.ok(run.director.distanceTravelledKm > sum);
for (const id of ['g999', 'g-1', 'g01', 'M31', 'g55', 'g1.5']) {
  assert.throws(() => reachGalaxyIndex(run.universe.galaxies, id), /Reach galaxy missing/);
  assert.throws(() => makeRun(null, { ...route, stops: [route.stops[0],
    { id: `galaxy:${id}`, profile: 'galaxy', ref: { kind: 'galaxy', galaxyId: id } }] }), /Reach galaxy missing/);
}
const single = { id: 'preview:galaxy-initial', version: 1, repeat: false, stops: [route.stops[1]] };
assert.equal(makeRun(null, single).director.capture().camera.targetId, 'galaxy:g3');
const originalPoint = run.universe.galaxies.model(1);
assert.throws(() => reachGalaxyVantage(originalPoint, new THREE.Vector3(), 0), /Invalid galaxy observation FOV/);
console.log(`PASS ${restores} independent reconstructions, exactly-once odometer, final departure, invalid IDs, initial galaxy and invalid FOV`);

assert.throws(() => makeRun(null, { ...route, stops: [route.stops[0], { ...route.stops[1], id: 'wrong-alias' }] }), /Reach galaxy identity mismatch/);
console.log('PASS mismatched galaxy route identity rejected explicitly');

const crowded = new Set([1, 2, 3, 25]);
assert.deepEqual(reachGalaxyCloudSlots(crowded, [1, 2, 3], 25), [25, 1, 2]);
assert.deepEqual(reachGalaxyCloudSlots(crowded, [1, 2, 3], null), [1, 2, 3]);
assert.deepEqual(reachGalaxyCloudSlots(crowded, [25, 1, 2], 25), [25, 1, 2]);
for (const stop of REACH_V9_STAGE3_STOPS) {
  const g = run.universe.galaxies, i = reachGalaxyIndex(g, stop.ref.galaxyId), model = g.model(i);
  const view = reachGalaxyVantage(model, model.center.clone().negate(), fov);
  const cameraPc = model.center.clone().addScaledVector(view.direction, view.distanceKm / PARSEC_KM);
  const wanted = new Set();
  for (let k = 0; k < g.count; k++) if (g.position(k).distanceTo(cameraPc) < g.radius[k] * 18) wanted.add(k);
  const previous = [...wanted].filter((k) => k !== i).slice(0, 3);
  const slots = reachGalaxyCloudSlots(wanted, previous, i);
  assert.equal(slots[0], i); assert.ok(slots.length <= 3);
}
console.log('PASS active galaxy cloud priority in crowded fields, bounded slots and unchanged non-galaxy allocation order');

writeFileSync('C:/Storage/Screensaver/development/v9-stage3-evidence/identities.json',JSON.stringify(identities,null,2));
