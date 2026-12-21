import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, resolve } from 'node:path';

const universe = new URL('../', import.meta.url);
const output = process.argv[2] ? resolve(process.argv[2]) : null;
process.chdir(fileURLToPath(universe));
const fixture = readFileSync(new URL('scripts/test-reach-v9-integration.mjs', universe), 'utf8')
  .split('const route = REACH_V9_ROUTE;')[0]
  .replace("from 'rolldown'", `from '${new URL('node_modules/rolldown/dist/index.mjs', universe)}'`)
  .replace("from 'three'", `from '${new URL('node_modules/three/build/three.module.js', universe)}'`)
  .replace('export { ReachVoyageDirector,', 'export { REACH_V13_ROUTE, REACH_V12_ROUTE, reachSpatialObservationSeconds, ReachVoyageDirector,')
  .replace('  export { LANDMARKS }', `  export { REACH_STAGE1_LANDMARKS } from './src/reach/ReachStage1.ts';
  export { REACH_STAGE2_LANDMARKS } from './src/reach/ReachStage2.ts';
  export { REACH_STAGE3_LANDMARKS } from './src/reach/ReachStage3.ts';
  export { REACH_V12_STAGE1_LANDMARKS } from './src/reach/ReachV12Stage1.ts';
  export { REACH_V12_STAGE2_LANDMARKS } from './src/reach/ReachV12Stage2.ts';
  export { REACH_V12_STAGE3_LANDMARKS } from './src/reach/ReachV12Stage3.ts';
  export { REACH_V13_STAGE1_LANDMARKS } from './src/reach/ReachV13Stage1.ts';
  export { REACH_V13_STAGE2_LANDMARKS } from './src/reach/ReachV13Stage2.ts';
  export { REACH_V13_STAGE3_LANDMARKS } from './src/reach/ReachV13Stage3.ts';
  export { REACH_V13_STAGE4_LANDMARKS } from './src/reach/ReachV13Stage4.ts';
  export { REACH_V12_STAGE4_LANDMARKS, FIREWORKS_EVENTS, FIREWORKS_PULSE_SECONDS, fireworksCue } from './src/reach/ReachV12Stage4.ts';
  export { LANDMARKS }`)
  .replaceAll('V9_STOP_IDS, REACH_V9_JOURNEY_KEY', 'V9_STOP_IDS, REACH_V13_JOURNEY_KEY, REACH_V12_JOURNEY_KEY, REACH_V9_JOURNEY_KEY')
  .replace('const { ReachVoyageDirector,', 'const { REACH_V13_STAGE1_LANDMARKS, REACH_V13_STAGE2_LANDMARKS, REACH_V13_STAGE3_LANDMARKS, REACH_V13_STAGE4_LANDMARKS, REACH_V12_STAGE1_LANDMARKS, REACH_V12_STAGE2_LANDMARKS, REACH_V12_STAGE3_LANDMARKS, REACH_V12_STAGE4_LANDMARKS, FIREWORKS_EVENTS, FIREWORKS_PULSE_SECONDS, fireworksCue, REACH_STAGE1_LANDMARKS, REACH_STAGE2_LANDMARKS, REACH_STAGE3_LANDMARKS, REACH_V13_ROUTE, REACH_V12_ROUTE, reachSpatialObservationSeconds, ReachVoyageDirector,');

const source = fixture + `
const route = REACH_V13_ROUTE;
const ids = route.stops.map(stop => stop.id);
const priorIds = REACH_V12_ROUTE.stops.map(stop => stop.id);
const added = route.stops.filter(stop => stop.id.startsWith('l-v13-'));
const checksum = createHash('sha256').update(JSON.stringify(ids)).digest('hex');
assert.equal(createHash('sha256').update(JSON.stringify(priorIds)).digest('hex'),
  '19f3144586285edb5b5b13d81a5add7707dfc22ad14f78a8a70346e488691e20');
assert.equal(route.version, 13);
assert.equal(ids.length, 164);
assert.equal(new Set(ids).size, 164);
assert.deepEqual(route.stops.filter(stop => !added.includes(stop)), REACH_V12_ROUTE.stops);
assert.equal(added.length, 20);
assert.equal(ids[0], 'earth');
assert.equal(ids.at(-1), 'm87star');
assert.equal(route.stops.filter(stop => stop.developerEncounter).length, 51);
const definitions = [REACH_STAGE1_LANDMARKS, REACH_STAGE2_LANDMARKS, REACH_STAGE3_LANDMARKS,
  REACH_V12_STAGE1_LANDMARKS, REACH_V12_STAGE2_LANDMARKS, REACH_V12_STAGE3_LANDMARKS, REACH_V12_STAGE4_LANDMARKS, REACH_V13_STAGE1_LANDMARKS, REACH_V13_STAGE2_LANDMARKS, REACH_V13_STAGE3_LANDMARKS, REACH_V13_STAGE4_LANDMARKS].flat();
const fov = 50 * Math.PI / 180;
class BoundedTiming extends ReachTiming {
  travel() { return 3; }
  observe() { return 2; }
  departure() { return 2; }
}
function make(saved, selected = route) {
  const time = new TimeSystem(new Date('2026-11-26T12:00:00Z'));
  const world = new Universe(catalog, createAlphaCentauriPreviewSystem(catalog), true, true,
    definitions.filter(def => selected.stops.some(stop => stop.id === def.id)));
  if (saved) {
    time.jd = saved.simulation.jd;
    time.setRate(saved.simulation.rate);
    world.switchTo(saved.frame.starId, time.jd, time.t);
  }
  world.update(time.jd, time.t);
  const camera = new CameraController(world);
  const director = new ReachVoyageDirector(world, camera, time, new BoundedTiming('production'),
    saved, undefined, selected, fov);
  return { time, world, camera, director };
}
function step(run) {
  run.time.advance(0.1);
  run.world.update(run.time.jd, run.time.t);
  if (!run.director.directing) run.camera.update(0.1, input, 2560, 1440, fov);
  run.director.update(0.1, false);
  assert.ok(run.camera.position.toArray().every(Number.isFinite));
  assert.ok(run.camera.quaternion.toArray().every(Number.isFinite));
}
function same(a, b, tag) {
  const { camera, director } = a;
  assert.ok(camera.position.distanceTo(b.camera.position) <= Math.max(1, camera.position.length() * 1e-14), tag);
  assert.ok(camera.quaternion.angleTo(b.camera.quaternion) < 1e-6, tag);
  const { elapsed, ...phase } = director.capture().phase;
  const { elapsed: replayedElapsed, ...replayedPhase } = b.director.capture().phase;
  assert.ok(Math.abs(elapsed - replayedElapsed) < 1e-9, tag);
  assert.deepEqual(phase, replayedPhase, tag);
  assert.deepEqual(director.capture().odometer, b.director.capture().odometer, tag);
  assert.ok(Math.abs((director.encounterProgress ?? -1) - (b.director.encounterProgress ?? -1)) < 1e-12, tag);
}
const expectedLegs = ids.slice(1).map((id, index) => [ids[index], id]);
expectedLegs.push(...expectedLegs.slice().reverse().map(([a, b]) => [b, a]));
const run = make(null);
const fresh = run.director.capture();
const legs = [], recorded = {}, observations = {}, fireworks = {};
const alphaShots = new Map();
let continuations = [];
let priorCruise = false, reconstructed = 0, spatialReconstructed = 0, steps = 0, sagittariusSeconds;
for (; run.director.roundTrips === 0 && steps < 85_000; steps++) {
  step(run);
  for (const [rebuilt, tag] of continuations) {
    step(rebuilt);
    same(run, rebuilt, tag + ' continuation');
  }
  continuations = [];
  const state = run.director.capture();
  const { phase, destinationId, direction, routeIndex } = state;
  const isCruise = phase.kind === 'cruise';
  if (isCruise && !priorCruise) legs.push(state.odometer.leg);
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
        const rebuild = make(parsed);
        same(run, rebuild, tag);
        const cue = fireworksCue(rebuild.director.encounterProgress);
        assert.deepEqual(cue, fireworksCue(run.director.encounterProgress));
        if (point === 'during') assert.equal(cue.index, index);
        else assert.equal(cue, null);
        const events = [];
        while (rebuild.director.capture().phase.kind === 'observe') {
          const current = fireworksCue(rebuild.director.encounterProgress);
          if (current && events.at(-1) !== current.index) events.push(current.index);
          step(rebuild);
        }
        assert.deepEqual(events, FIREWORKS_EVENTS.map((_, i) => i).slice(index + Number(point === 'after')));
        fireworks[tag] = { state, cue, events };
      }
    });
  }
  const fractions = (destinationId.startsWith('l-v12-') || destinationId.startsWith('l-v13-')) && phase.kind === 'observe'
    ? [0.12, 0.48, 0.56, 0.78, 0.83, 0.96] : destinationId === 'l-hoag' && phase.kind === 'observe' ? [0.12, 0.48, 0.70, 0.78, 0.83, 0.90, 0.96]
    : spatial && phase.kind === 'observe' ? [0.12, 0.48, 0.83]
    : spatial && phase.kind === 'departure' ? [0.25, 0.84] : [0.48];
  for (const fraction of fractions) {
    const tag = [direction, destinationId, phase.kind, fraction, ...(phase.kind==='binary'?[phase.shot]:[])].join('|');
    if (phase.elapsed < phase.duration * fraction || Object.hasOwn(recorded, tag)) continue;
    recorded[tag] = true;
    const has = id => ids.includes(id) || !!run.world.get(id) || !!run.world.system('c0').get(id);
    const parsed = parseReachJourney(JSON.stringify(state), route, has);
    assert.ok(parsed, tag);
    const rebuilt = make(parsed);
    same(run, rebuilt, tag);
    if (spatial) {
      spatialReconstructed++;
      if (phase.kind === 'observe') assert.equal(phase.duration, reachSpatialObservationSeconds(spatial), tag);
      observations[tag] = state;
    } else if (['l-lich', 'sgra', 'cenastar', 'm87star', 'lmcx1', 'm31star', 'jupiter', 'galaxy:g1'].includes(destinationId)) {
      observations[tag] = state;
    }
    continuations.push([rebuilt, tag]);
    reconstructed++;
  }
}
assert.ok(steps < 85_000);
assert.equal(legs.length, 326);
assert.deepEqual(legs.map(leg => [leg.fromId, leg.toId]), expectedLegs);
assert.equal(spatialReconstructed, 16 * 2 * 6 + 8 + 35 * 2 * 9);
assert.equal(Object.keys(fireworks).length, 24);
for (const { id } of added) for (const direction of ['outbound', 'inbound'])
  for (const [phase, fraction] of [['cruise', 0.48], ['observe', 0.48], ['departure', 0.84]])
    assert.ok(observations[[direction, id, phase, fraction].join('|')], id);
const final = run.director.capture();
assert.equal(final.destinationId, 'earth');
assert.equal(final.direction, 'outbound');
assert.equal(final.odometer.roundTrips, 1);
const totalKm = legs.reduce((sum, leg) => sum + leg.distanceKm, 0);
assert.ok(Math.abs(final.odometer.completedKm - totalKm) / totalKm < 1e-12);
const prior = make(null, REACH_V12_ROUTE).director.capture();
const priorRaw = JSON.stringify(prior);
assert.equal(parseReachJourney(priorRaw, route, () => true), null);
assert.equal(parseReachJourney(JSON.stringify(final), REACH_V12_ROUTE, () => true), null);
assert.equal(REACH_V13_JOURNEY_KEY, 'the-reach:journey:v13');
assert.equal(parseReachJourney('{invalid', route, () => true), null);
const keys = new Map([[REACH_V12_JOURNEY_KEY, priorRaw]]);
globalThis.window = { localStorage: { getItem: key => keys.get(key) ?? null, setItem: (key, value) => keys.set(key, value) } };
const store = new LocalStorageReachJourneyStore(REACH_V13_JOURNEY_KEY);
for (const [id, version] of [['preview:v13-stage4-placement', 1], ['preview:v13-stage4-continuity', 1], ['preview:destination-queue', 1]]) {
  const raw=JSON.stringify({...fresh,itinerary:{id,version},cycleItineraryVersion:version});
  keys.set(REACH_V13_JOURNEY_KEY,raw);
  assert.deepEqual(inspectReachJourneyStore(store,route,()=>true),{state:null,canWrite:false});
  assert.equal(keys.get(REACH_V13_JOURNEY_KEY),raw);
}
keys.delete(REACH_V13_JOURNEY_KEY);
assert.equal(store.read(), null);
assert.equal(saveReachJourney(store, fresh), true);
assert.equal(keys.get(REACH_V12_JOURNEY_KEY), priorRaw);
assert.equal(inspectReachJourneyStore(store, route, () => true).state.destinationId, 'earth');
assert.equal(saveReachJourney(store, final), true);
assert.equal(inspectReachJourneyStore(store, route, () => true).state.odometer.roundTrips, 1);

const alphaSeconds = [...alphaShots.values()].reduce((sum, duration) => sum + duration, 0);
assert.ok(alphaShots.size > 1 && sagittariusSeconds > 0);
const timing = Object.fromEntries([['min', 0], ['expected', 0.5], ['max', 1]].map(([key, draw]) => {
  const timer = new ReachTiming('production', () => draw);
  const observe = stop => stop.developerEncounter ? reachSpatialObservationSeconds(stop.developerEncounter) : stop.id === 'alpha-centauri-ab' ? alphaSeconds
    : stop.id === 'sgra' ? sagittariusSeconds : timer.observe(stop);
  const byId = new Map(route.stops.map(stop => [stop.id, stop]));
  const totals = { travel: 0, observation: 0, departure: 0, outbound: 0 };
  for (const [index, [source, destination]] of expectedLegs.entries()) {
    const from = byId.get(source), to = byId.get(destination);
    const travel = timer.travel(to), observation = observe(from), departure = timer.departure(from);
    totals.travel += travel;
    totals.observation += observation;
    totals.departure += departure;
    if (index < ids.length - 1) totals.outbound += travel + observation + departure;
  }
  return [key, { ...totals, roundTrip: totals.travel + totals.observation + totals.departure }];
}));

export default { ids, legs, checksum, reconstructed, spatialReconstructed, steps, final, fresh, prior,
  observations, fireworks, holds: Object.fromEntries(added.map(stop => [stop.id, reachSpatialObservationSeconds(stop.developerEncounter)])), timing, alphaSeconds, sagittariusSeconds };
`;

let result;
try {
  ({ default: result } = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64')));
} catch (error) {
  console.error(error.message, error.actual ?? '', error.expected ?? '');
  process.exit(1);
}
const { observations, fireworks, ...summary } = result;
if (output) {
  writeFileSync(join(output,'cycle-result.json'), JSON.stringify(summary,null,2)+'\n');
  writeFileSync(join(output,'checkpoints.json'), JSON.stringify({observations,fireworks}));
}
console.log(summary.ids.length, summary.legs.length, summary.reconstructed, summary.spatialReconstructed, summary.checksum, summary.timing);
