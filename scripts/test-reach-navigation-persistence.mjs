import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, renameSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { rolldown } from 'rolldown';
import * as THREE from 'three';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const entry = [
  ['nav', 'reach/ReachNavigation'], ['total', 'reach/ReachDistanceAccumulator'],
  ['astronomy', 'reach/ReachAstronomicalDistance'], ['cosmology', 'reach/ReachCosmology'],
  ['journey', 'reach/JourneyState'], ['voyage', 'reach/ReachVoyageDirector'],
  ['points', 'reach/ReachV14Stage3'], ['alpha', 'reach/ReachAlphaCentauri'],
  ['timing', 'reach/ReachTiming'], ['camera', 'camera/CameraController'],
  ['time', 'core/TimeSystem'], ['world', 'core/Universe'], ['stars', 'data/StarCatalog'],
].map(([name, path]) => `export * as ${name} from './src/${path}.ts';`).join('\n');
const virtual = '\0reach-navigation-persistence';
const bundle = await rolldown({
  input: virtual, transform: { define: { 'import.meta.env.DEV': 'false' } },
  external: id => id === 'three' || id.includes('i18n'),
  plugins: [{
    name: 'reach-navigation-persistence',
    resolveId(id, importer) {
      if (id === virtual) return id;
      if (id.endsWith('?raw') && importer) return `${resolve(dirname(importer), id.slice(0, -4))}?raw`;
    },
    load(id) {
      if (id === virtual) return entry;
      if (id.endsWith('?raw')) return `export default ${JSON.stringify(readFileSync(id.slice(0, -4), 'utf8'))};`;
    },
  }],
});
const { output } = await bundle.generate({ format: 'cjs' });
await bundle.close();
const module = { exports: {} };
new Function('require', 'module', 'exports', output[0].code)(
  id => id === 'three' ? THREE : { _: text => text, fixed: String, fmtNum: String, localeTag: () => 'en' },
  module, module.exports);
const { nav, total, astronomy, cosmology, journey, voyage, points, alpha, timing, camera, time, world, stars } = module.exports;
const { parseReachJourney, inspectReachJourneyStore, saveReachJourney, LocalStorageReachJourneyStore } = journey;

const zero = [0, 0, 0];
const point = (originKm, offsetKm = zero) => ({ originKm, offsetKm });
const near = (actual, expected, label) =>
  assert.ok(Math.abs(actual / expected - 1) <= 2e-12, `${label}: ${actual} vs ${expected}`);
const shared = [1e23, -5e22, 2e22];
assert.equal(nav.recalibratedLegKm(point(shared), point(shared)), 0);
assert.equal(nav.recalibratedLegKm(point(shared), point(shared, [1, 0, 0])), 1);
assert.equal(nav.recalibratedLegKm(point(shared, [1, 2, 3]), point(shared, [4, 6, 3])), 5);
const au = 149597870.7;
near(nav.recalibratedLegKm(point(shared), point(shared, [au, 0, 0])), au, 'AU beside common origin');
const delta = 2 ** 60; // An exact origin delta large enough to round away 1 km from a naive local subtraction.
const shifted = [shared[0] + delta, shared[1], shared[2]];
assert.equal(nav.recalibratedLegKm(point(shared, [delta, 0, 0]), point(shifted, [1, 0, 0])), 1);
assert.equal(nav.recalibratedLegKm(point(shifted, [1, 0, 0]), point(shared, [delta, 0, 0])), 1);
near(nav.recalibratedLegKm(point(shared, [delta, 0, 0]), point(shifted, [0, au, 0])), au, 'AU beside split origins');
const radius = 4.628516372237051e23; // 15 Gpc, using the IAU parsec.
near(nav.REACH_MAX_ANCHOR_KM, radius, 'scientific envelope');
near(nav.recalibratedLegKm(point([-radius, 0, 0]), point([radius, 0, 0])), 2 * radius, 'observable diameter');
assert.throws(() => nav.recalibratedLegKm(point([Infinity, 0, 0]), point(zero)), RangeError);
assert.throws(() => nav.recalibratedLegKm(point([1.01 * radius, 0, 0]), point(zero)), RangeError);
assert.throws(() => nav.recalibratedLegKm(point(zero, [4e19, 0, 0]), point(zero)), RangeError);
near(cosmology.reachCosmologicalDistances(1e16).comoving.value, 14154.811364884545, 'reference model horizon');
near(cosmology.reachCosmologicalDistances(1100).comoving.value, 13683.51050994207, 'CMB-scale stress point');
const quasarRadius = 2.7266907257873634e23;
const observed = astronomy.reachNavigationAnchor({
  kind: 'single', destinationId: 'l-v14-j0313',
  target: {
    subject: 'J0313-1806', sightline: { raDeg: 48.432667, decDeg: -18.110111 },
    observation: {
      kind: 'observed-redshift', method: 'spectroscopic', frame: 'as-published', association: 'proxy',
      redshift: 7.6423, provenance: { measuredFor: 'Host [C II]', reference: 'https://arxiv.org/abs/2101.03179' },
    },
  },
}).position;
const quasar = [observed.x, observed.y, observed.z];
near(nav.recalibratedLegKm(point(zero), point(quasar)), quasarRadius, 'J0313 actual sightline');
for (const axis of [[quasarRadius, 0, 0], [0, quasarRadius, 0], [0, 0, quasarRadius]]) {
  near(nav.recalibratedLegKm(point(zero), point(axis)), quasarRadius, 'J0313 same radius on one axis');
}

// BigInt is only the test oracle, applied to exact integers represented by the input doubles.
const block = 2n ** 36n;
const integerKm = ([a, b, c]) => BigInt(a) * block ** 2n + BigInt(b) * block + BigInt(c);
let accumulated = total.REACH_ZERO_DISTANCE;
let exact = 0n;
const longLeg = 2 * radius;
for (let voyageIndex = 0; voyageIndex < 100_000; voyageIndex++) {
  for (const km of [longLeg, 1, 149597871, longLeg]) {
    const next = total.addReachDistance(accumulated, km);
    assert.ok(total.compareReachDistance(next, accumulated) > 0);
    assert.ok(Number.isFinite(total.reachDistanceKm(next)));
    assert.ok(total.reachDistanceKm(next) >= total.reachDistanceKm(accumulated));
    accumulated = next;
    exact += BigInt(km);
  }
}
assert.equal(integerKm(JSON.parse(JSON.stringify(accumulated))), exact);
const oneKmLater = total.addReachDistance(accumulated, 1);
assert.equal(integerKm(oneKmLater) - integerKm(accumulated), 1n);
assert.equal(total.reachDistanceKm(oneKmLater), total.reachDistanceKm(accumulated));
console.log('PASS horizon, six origin families, exact 1 km increments and 100,000 repeated voyages');

const bin = readFileSync('public/data/stars.bin');
const catalog = new stars.StarCatalog(bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength),
  JSON.parse(readFileSync('public/data/star-names.json', 'utf8')));
const quasarDef = points.REACH_V14_STAGE3_LANDMARKS.find(item => item.id === 'l-v14-j0313');
const synthetic = (id, ra) => ({ ...quasarDef, id, name: id, ra, dec: 0,
  distancePc: 14.99e9, radiusPc: 0.055e9 });
const definitions = [quasarDef, synthetic('stage2-west', 180), synthetic('stage2-east', 0)];
const anchors = {
  earth: point(zero),
  moon: point(zero, [384400, 0, 0]),
  'l-v14-j0313': point(quasar),
  'stage2-west': point([-radius, 0, 0]),
  'stage2-east': point([radius, 0, 0]),
};
const stops = [
  { id: 'earth', profile: 'planet' }, { id: 'moon', profile: 'moon' },
  ...definitions.map(({ id }) => ({ id, profile: 'landmark', ref: { kind: 'landmark', landmarkId: id } })),
];
const originalRoute = { id: 'preview:stage2-baseline', version: 1, repeat: true, roundTrip: true, stops };
const route = {
  ...originalRoute, id: 'development:stage2',
  navigation: { metric: nav.REACH_RECALIBRATED_METRIC, anchorFor: id => anchors[id] },
};
const key = nav.reachDevelopmentJourneyKey(route);
assert.notEqual(key, journey.REACH_JOURNEY_KEY);
assert.throws(() => nav.reachDevelopmentJourneyKey({ ...route, id: voyage.REACH_PRODUCTION_ROUTE.id }));
const memory = new Map([[journey.REACH_JOURNEY_KEY, 'existing V17 bytes']]);
globalThis.window = { localStorage: {
  getItem: key => memory.get(key) ?? null,
  setItem: (key, value) => memory.set(key, value),
} };
const scope = LocalStorageReachJourneyStore.forDevelopmentRoute(route);
const hasId = id => ['sun', 'earth', 'moon', ...definitions.map(d => d.id)].includes(id);
const input = { flush: () => ({ dx: 0, dy: 0, wheel: 0, pinch: 0, panX: 0, panY: 0 }), down: () => false };
const fov = 50 * Math.PI / 180;
class FixtureTiming extends timing.ReachTiming {
  observe() { return 1; }
  flyby() { return 2; }
  departure() { return 2; }
  travel() { return 3; }
}
function make(saved = null, selected = route) {
  const clock = new time.TimeSystem(new Date('2026-12-03T12:00:00Z'));
  if (saved) { clock.jd = saved.simulation.jd; clock.setRate(saved.simulation.rate); }
  const universe = new world.Universe(catalog, alpha.createAlphaCentauriPreviewSystem(catalog), true, true, definitions);
  if (saved) universe.switchTo(saved.frame.starId, clock.jd, clock.t);
  universe.update(clock.jd, clock.t);
  const view = new camera.CameraController(universe);
  const director = new voyage.ReachVoyageDirector(universe, view, clock, new FixtureTiming('production', () => 0.5),
    saved, undefined, selected, fov);
  return { clock, universe, view, director };
}
function step({ clock, universe, view, director }) {
  clock.advance(0.25);
  universe.update(clock.jd, clock.t);
  if (!director.directing) view.update(0.25, input, 2560, 1440, fov);
  director.update(0.25, false);
  assert.ok(view.position.toArray().every(Number.isFinite));
  assert.ok(view.quaternion.toArray().every(Number.isFinite));
}
function parse(raw) { return parseReachJourney(raw, route, hasId); }

const [mode, fixturePath] = process.argv.slice(2);
if (mode === '--resume') {
  const checkpoint = parse(readFileSync(fixturePath, 'utf8'));
  assert.ok(checkpoint && checkpoint.phase.kind === 'cruise');
  const resumed = make(checkpoint);
  assert.deepEqual(resumed.director.capture(), checkpoint);
  for (let steps = 0; resumed.director.roundTrips === checkpoint.odometer.roundTrips && steps < 300; steps++)
    step(resumed);
  assert.equal(resumed.director.roundTrips, checkpoint.odometer.roundTrips + 1);
  assert.ok(parse(JSON.stringify(resumed.director.capture())));
  console.log('PASS separate-process extreme cruise restore and continuation');
} else {
  const run = make();
  const rebuilds = new Set();
  const samples = new Map();
  let pending = null;
  let lastKm = 0;
  for (let i = 0; run.director.roundTrips < 1 && i < 400; i++) {
    const state = run.director.capture();
    const tag = `${state.direction}|${state.destinationId}|${state.phase.kind}`;
    if (pending) {
      assert.deepEqual(state, pending.rebuilt.director.capture(), pending.tag);
      pending = null;
    }
    assert.ok(lastKm <= run.director.distanceTravelledKm, tag);
    lastKm = run.director.distanceTravelledKm;
    const threshold = state.phase.kind === 'observe' ? 0 : state.phase.duration / 2;
    if (!rebuilds.has(tag) && state.phase.elapsed >= threshold) {
      assert.ok(saveReachJourney(scope, state));
      const recovered = inspectReachJourneyStore(scope, route, hasId);
      assert.equal(recovered.canWrite, true);
      assert.deepEqual(recovered.state, JSON.parse(JSON.stringify(state)), tag);
      const rebuilt = make(recovered.state);
      assert.deepEqual(rebuilt.director.capture(), state, tag);
      step(rebuilt);
      pending = { rebuilt, tag };
      rebuilds.add(tag);
      samples.set(tag, state);
    }
    step(run);
  }
  assert.equal(run.director.roundTrips, 1);
  const final = run.director.capture();
  assert.equal(final.destinationId, 'earth');
  assert.ok(parse(JSON.stringify(final)));
  for (let i = 0; run.director.capture().phase.kind !== 'flyby' && i < 40; i++) step(run);
  const nextMoon = run.director.capture();
  assert.equal(nextMoon.destinationId, 'moon');
  assert.equal(nextMoon.phase.kind, 'flyby');
  assert.deepEqual(nextMoon.odometer.completedDistanceParts,
    total.addReachDistance(final.odometer.completedDistanceParts, 384400));
  const oppositeOut = samples.get('outbound|stage2-east|cruise');
  const oppositeBack = samples.get('inbound|stage2-west|cruise');
  for (const sample of [oppositeOut, oppositeBack]) {
    near(sample.odometer.leg.distanceKm, 2 * radius, 'director opposite-side leg');
    assert.ok(Math.hypot(...sample.camera.flight.startOffset) > 8e23);
    const approach = structuredClone(sample);
    approach.camera.flight.endDistance = nav.REACH_MAX_PRESENTATION_KM;
    assert.ok(parse(JSON.stringify(approach)));
    const restoredApproach = make(parse(JSON.stringify(approach)));
    step(restoredApproach);
    assert.ok(parse(JSON.stringify(restoredApproach.director.capture())));
    approach.camera.flight.endDistance *= 1.01;
    assert.equal(parse(JSON.stringify(approach)), null);
  }
  const departure = structuredClone(samples.get('inbound|stage2-east|departure'));
  departure.phase.offset = [nav.REACH_MAX_PRESENTATION_KM, 0, 0];
  departure.phase.endRadius = nav.REACH_MAX_PRESENTATION_KM;
  assert.ok(parse(JSON.stringify(departure)));
  const restoredDeparture = make(parse(JSON.stringify(departure)));
  step(restoredDeparture);
  assert.ok(parse(JSON.stringify(restoredDeparture.director.capture())));
  departure.phase.endRadius *= 1.01;
  assert.equal(parse(JSON.stringify(departure)), null);
  const j = samples.get('outbound|l-v14-j0313|observe');
  for (const axis of [[quasarRadius, 0, 0], [0, quasarRadius, 0], [0, 0, quasarRadius]]) {
    assert.ok(parse(JSON.stringify({ ...j, camera: { ...j.camera, position: axis } })));
  }
  const old = make(null, originalRoute).director.capture();
  assert.ok(parseReachJourney(JSON.stringify(old), originalRoute, hasId));
  assert.equal(parseReachJourney(JSON.stringify({ ...old, metric: nav.REACH_RECALIBRATED_METRIC }), originalRoute, hasId), null);
  assert.equal(parseReachJourney(JSON.stringify({ ...old, odometer: { ...old.odometer, completedDistanceParts: [0, 0, 0] } }),
    originalRoute, hasId), null);
  for (const mutate of [
    s => { delete s.metric; }, s => { s.metric = 'old'; }, s => { s.itinerary.version++; },
    s => { s.cycleItineraryVersion++; }, s => { s.direction = 'wrong'; },
    s => { s.transitionFromVersion = 17; }, s => { delete s.odometer; },
    s => { delete s.odometer.completedDistanceParts; }, s => { s.odometer.completedDistanceParts = [-1, 0, 0]; },
    s => { s.odometer.completedKm = Infinity; }, s => { s.camera.orientation = [0, 0, 0, 0]; },
    s => { s.camera.position = [Infinity, 0, 0]; }, s => { s.camera.flight.elapsed += 1; },
    s => { s.camera.flight.startOffset = [1.01 * nav.REACH_MAX_CRUISE_OFFSET_KM, 0, 0]; },
    s => { s.odometer.leg.fromId = 'earth'; }, s => { s.odometer.leg.distanceKm = 1; },
    s => { s.odometer.leg.distanceKm = 1e25; },
  ]) {
    const bad = structuredClone(oppositeOut);
    mutate(bad);
    assert.equal(parse(JSON.stringify(bad)), null);
    memory.set(key, JSON.stringify(bad));
    assert.deepEqual(inspectReachJourneyStore(scope, route, hasId), { state: null, canWrite: false });
  }
  assert.equal(parse('{'), null);
  assert.equal(parse(null), null);
  assert.equal(memory.get(journey.REACH_JOURNEY_KEY), 'existing V17 bytes');
  const extended = structuredClone(oppositeOut);
  extended.odometer.completedDistanceParts = accumulated;
  extended.odometer.completedKm = total.reachDistanceKm(accumulated);
  extended.odometer.roundTrips = 100_000;
  assert.ok(parse(JSON.stringify(extended)));
  assert.equal(parse(JSON.stringify({
    ...extended, odometer: { ...extended.odometer, roundTrips: 2 },
  })), null);
  if (mode === '--write' || mode === '--hold') {
    assert.ok(fixturePath);
    writeFileSync(fixturePath + '.tmp', JSON.stringify(extended), { flag: 'wx' });
    renameSync(fixturePath + '.tmp', fixturePath);
  }
  console.log(`PASS ${rebuilds.size} live captures, reconstructions and continuations in both directions`);
  if (mode === '--hold') {
    console.log('Checkpoint flushed; fixture process is waiting for termination');
    await new Promise(() => setInterval(() => {}, 1000));
  }
}
