// Replay one complete production round trip and restore its checkpoints.
// Usage: node scripts/test-reach-production-cycle.mjs [--out <dir>] [--baseline <cycle-result.json>]
// The expected release is recorded independently in reach-production-release.json.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { rolldown } from 'rolldown';
import * as THREE from 'three';

const { values: options } = parseArgs({ options: { out: { type: 'string' }, baseline: { type: 'string' } } });
const out = options.out && resolve(options.out);
const baseline = options.baseline && JSON.parse(readFileSync(resolve(options.baseline), 'utf8'));
process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const release = JSON.parse(readFileSync('scripts/reach-production-release.json', 'utf8'));

// Each module's exported landmark lists are collected below, so a new stage needs one line here.
const landmarkModules = ['ReachStage1', 'ReachStage2', 'ReachStage3',
  ...[12, 13, 14].flatMap(version => [1, 2, 3, 4].map(stage => `ReachV${version}Stage${stage}`)),
  'ReachV15Preview', ...[16, 17].flatMap(version => [1, 2, 3, 4].map(stage => `ReachV${version}Stage${stage}`))];
const entry = `
  export * as director from './src/reach/ReachVoyageDirector.ts';
  export * as journey from './src/reach/JourneyState.ts';
  export * as fireworks from './src/reach/ReachV12Stage4.ts';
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
const { director: directorModule, journey, fireworks: { FIREWORKS_EVENTS, FIREWORKS_PULSE_SECONDS, fireworksCue },
  createAlphaCentauriPreviewSystem, CameraController, TimeSystem, Universe, StarCatalog, ReachTiming } = module.exports;
const { ReachVoyageDirector, REACH_PRODUCTION_ROUTE: route, REACH_V16_ROUTE, REACH_V15_ROUTE, REACH_V14_ROUTE, REACH_V13_ROUTE,
  REACH_DESTINATION_JUMP_STOPS, reachDestinationTestRoute, reachSpatialObservationSeconds } = directorModule;
const { parseReachJourney, inspectReachJourneyStore, saveReachJourney, LocalStorageReachJourneyStore,
  REACH_JOURNEY_KEY } = journey;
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
    definitions.filter(def => selected.stops.some(stop => stop.id === def.id)));
  if (saved) {
    time.jd = saved.simulation.jd;
    time.setRate(saved.simulation.rate);
    world.switchTo(saved.frame.starId, time.jd, time.t);
  }
  world.update(time.jd, time.t);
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
const hasTarget = run => id => ids.includes(id) || !!run.world.get(id) || !!run.world.system('c0').get(id);

const expectedLegs = ids.slice(1).map((id, index) => [ids[index], id]);
expectedLegs.push(...expectedLegs.slice().reverse().map(([a, b]) => [b, a]));
assert.equal(expectedLegs.length, release.directedLegs);

const denseIds = new Set(['l-sgr-stream', 'galaxy:g0', 'star:l15']);
const lmcIds = new Set(['lmcx1', 'lmcx3', 'm33x7']);
function checkpointFractions(id, kind, spatial) {
  if (kind === 'cruise') return denseIds.has(id) ? [0.12, 0.48, 0.83] : [0.48];
  if (kind === 'observe') {
    if (lmcIds.has(id)) return [0.18, 0.48, 0.84];
    if (/^l-v1[23]-/.test(id)) return [0.12, 0.48, 0.56, 0.78, 0.83, 0.96];
    if (id === 'l-hoag') return [0.12, 0.48, 0.70, 0.78, 0.83, 0.90, 0.96];
    if (spatial) return [0.12, 0.48, 0.83];
  }
  return spatial && kind === 'departure' ? [0.25, 0.84] : [0.48];
}

const run = make(null);
const fresh = run.director.capture();
const legs = [], observations = {}, fireworks = {}, highTotals = [];
const recorded = new Set(), alphaShots = new Map();
let continuations = [];
let priorCruise = false, reconstructed = 0, spatialReconstructed = 0, steps = 0, sagittariusSeconds;
for (; run.director.roundTrips === 0 && steps < 200_000; steps++) {
  step(run);
  for (const [rebuilt, tag] of continuations) {
    step(rebuilt);
    same(run, rebuilt, tag + ' continuation');
  }
  continuations = [];
  const state = run.director.capture();
  const { phase, destinationId, direction, routeIndex } = state;
  const isCruise = phase.kind === 'cruise';
  if (isCruise && !priorCruise) {
    legs.push(state.odometer.leg);
    if (legs.length % 50 === 0) console.log('Legs', legs.length, destinationId);
  }
  priorCruise = isCruise;
  if (phase.kind === 'binary') alphaShots.set(phase.shot, phase.duration);
  if (destinationId === 'sgra' && phase.kind === 'observe') sagittariusSeconds = phase.duration;
  const spatial = route.stops[routeIndex].developerEncounter;
  if (destinationId === 'l-v12-ngc6946' && phase.kind === 'observe') {
    FIREWORKS_EVENTS.forEach((event, index) => {
      for (const [point, seconds] of [['before', event.start - 0.5], ['during', event.start + 2],
        ['after', event.start + FIREWORKS_PULSE_SECONDS + 0.5]]) {
        const tag = [direction, index, point].join('|');
        if (phase.elapsed < seconds || fireworks[tag]) continue;
        const parsed = parseReachJourney(JSON.stringify(state), route, () => true);
        assert.ok(parsed, tag);
        const rebuilt = make(parsed);
        same(run, rebuilt, tag);
        const cue = fireworksCue(rebuilt.director.encounterProgress);
        if (point === 'during') assert.equal(cue.index, index);
        else assert.equal(cue, null);
        const events = [];
        while (rebuilt.director.capture().phase.kind === 'observe') {
          const current = fireworksCue(rebuilt.director.encounterProgress);
          if (current && events.at(-1) !== current.index) events.push(current.index);
          step(rebuilt);
        }
        assert.deepEqual(events, FIREWORKS_EVENTS.map((_, i) => i).slice(index + Number(point === 'after')));
        fireworks[tag] = { state, cue, events };
      }
    });
  }
  for (const fraction of checkpointFractions(destinationId, phase.kind, spatial)) {
    const tag = [direction, destinationId, phase.kind, fraction,
      ...(phase.kind === 'binary' ? [phase.shot] : [])].join('|');
    if (phase.elapsed < phase.duration * fraction || recorded.has(tag)) continue;
    recorded.add(tag);
    const parsed = parseReachJourney(JSON.stringify(state), route, hasTarget(run));
    assert.ok(parsed, tag);
    const rebuilt = make(parsed);
    same(run, rebuilt, tag);
    if (spatial) {
      spatialReconstructed++;
      if (phase.kind === 'observe' && spatial !== 'whirlpool-companion')
        assert.equal(phase.duration, reachSpatialObservationSeconds(spatial), tag);
      observations[tag] = state;
    }
    if (['mars', 'moon', release.turnaround].includes(destinationId) && fraction === 0.48) highTotals.push([tag, state]);
    continuations.push([rebuilt, tag]);
    reconstructed++;
  }
}
assert.ok(steps < 200_000);
assert.deepEqual(legs.map(leg => [leg.fromId, leg.toId]), expectedLegs);
assert.equal(reconstructed, release.reconstructions);
assert.equal(spatialReconstructed, release.spatialReconstructions);
assert.equal(Object.keys(fireworks).length, 24);
const final = run.director.capture();
assert.equal(final.destinationId, 'earth');
assert.equal(final.direction, 'outbound');
assert.equal(final.odometer.roundTrips, 1);
const totalKm = legs.reduce((sum, leg) => sum + leg.distanceKm, 0);
assert.ok(Math.abs(final.odometer.completedKm - totalKm) / totalKm < 1e-12);
console.log('PASS', ids.length, 'destinations,', legs.length, 'directed legs,', reconstructed, 'restorations');

// Saved totals above the former fixed 1e25 km limit restore, advance and keep saving.
const formerLimitKm = 1e25;
const priorTrips = Math.ceil(formerLimitKm / totalKm);
const kinds = new Set();
for (const [tag, state] of highTotals) {
  const saved = { ...state, odometer: { ...state.odometer, roundTrips: priorTrips,
    completedKm: state.odometer.completedKm + priorTrips * totalKm } };
  assert.ok(saved.odometer.completedKm > formerLimitKm);
  let stored = JSON.stringify(saved);
  const store = { read: () => stored, write: value => { stored = value; } };
  const opened = inspectReachJourneyStore(store, route, () => true);
  assert.ok(opened.state && opened.canWrite, tag);
  const resumed = make(opened.state);
  assert.deepEqual(resumed.director.capture().odometer, saved.odometer, tag);
  const before = stored;
  while (resumed.director.capture().phase.kind === state.phase.kind) step(resumed);
  assert.equal(saveReachJourney(store, resumed.director.capture()), true);
  assert.notEqual(stored, before, tag);
  const reopened = inspectReachJourneyStore(store, route, () => true);
  assert.ok(reopened.state && reopened.canWrite, tag);
  same(resumed, make(reopened.state), tag);
  kinds.add(state.phase.kind);
}
assert.deepEqual([...kinds].sort(), ['cruise', 'departure', 'flyby', 'observe']);
// Endurance uses the recorded legs and the director's accumulation order.
let completedKm = 0;
const enduranceTrips = 10_000;
for (let roundTrips = 1; roundTrips <= enduranceTrips; roundTrips++) {
  for (const leg of legs) completedKm += leg.distanceKm;
  if (roundTrips % 1000 === 0 || roundTrips < 10) assert.ok(parseReachJourney(JSON.stringify({ ...final,
    odometer: { completedKm, roundTrips, leg: null } }), route, () => true), `trip ${roundTrips}`);
}
console.log('PASS', highTotals.length, 'checkpoints above', formerLimitKm, 'km and', enduranceTrips, 'accumulated trips');

// Earlier journeys stay in their own slots and cannot restore as this release.
const keys = new Map([[13, REACH_V13_ROUTE], [14, REACH_V14_ROUTE], [15, REACH_V15_ROUTE], [16, REACH_V16_ROUTE]].map(([version, selected]) =>
  [`the-reach:journey:v${version}`, JSON.stringify(make(null, selected).director.capture())]));
const retained = new Map(keys);
for (const raw of retained.values()) assert.equal(parseReachJourney(raw, route, () => true), null);
globalThis.window = { localStorage: { getItem: key => keys.get(key) ?? null, setItem: (key, value) => keys.set(key, value) } };
const store = new LocalStorageReachJourneyStore();
const preview = JSON.stringify({ ...fresh, itinerary: { id: 'preview:destination-queue', version: 1 }, cycleItineraryVersion: 1 });
for (const invalid of [preview, '{invalid']) {
  keys.set(REACH_JOURNEY_KEY, invalid);
  assert.deepEqual(inspectReachJourneyStore(store, route, () => true), { state: null, canWrite: false });
  assert.equal(keys.get(REACH_JOURNEY_KEY), invalid);
}
assert.equal(saveReachJourney(store, final), true);
assert.equal(inspectReachJourneyStore(store, route, () => true).state.odometer.roundTrips, 1);
for (const [key, raw] of retained) assert.equal(keys.get(key), raw);
console.log('PASS versioned storage, retained journeys and rejected checkpoints');

const alphaSeconds = [...alphaShots.values()].reduce((sum, duration) => sum + duration, 0);
const byId = new Map(route.stops.map(stop => [stop.id, stop]));
const timing = Object.fromEntries([['min', 0], ['expected', 0.5], ['max', 1]].map(([key, draw]) => {
  const timer = new ReachTiming('production', () => draw);
  const observe = stop => stop.developerEncounter && stop.developerEncounter !== 'whirlpool-companion'
    ? reachSpatialObservationSeconds(stop.developerEncounter) : stop.id === 'alpha-centauri-ab' ? alphaSeconds
      : stop.id === 'sgra' ? sagittariusSeconds : timer.observe(stop);
  const totals = { travel: 0, observation: 0, departure: 0, outbound: 0 };
  for (const [index, [from, to]] of expectedLegs.entries()) {
    const travel = timer.travel(byId.get(to)), observation = observe(byId.get(from)), departure = timer.departure(byId.get(from));
    totals.travel += travel;
    totals.observation += observation;
    totals.departure += departure;
    if (index < ids.length - 1) totals.outbound += travel + observation + departure;
  }
  return [key, { ...totals, roundTrip: totals.travel + totals.observation + totals.departure }];
}));
const summary = { version: route.version, ids, jumpIds, legs, checksum, reconstructed, spatialReconstructed, steps,
  fresh, final, timing, alphaSeconds, sagittariusSeconds };
if (baseline) {
  for (const key of ['ids', 'jumpIds', 'legs', 'checksum', 'reconstructed', 'spatialReconstructed', 'steps',
    'fresh', 'final', 'timing', 'alphaSeconds', 'sagittariusSeconds'])
    assert.deepEqual(JSON.parse(JSON.stringify(summary[key])), baseline[key], `baseline ${key}`);
  console.log('PASS replay matches the baseline receipt');
}
if (out) {
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, 'cycle-result.json'), JSON.stringify(summary, null, 2) + '\n');
  writeFileSync(join(out, 'checkpoints.json'), JSON.stringify({ observations, fireworks }));
}
