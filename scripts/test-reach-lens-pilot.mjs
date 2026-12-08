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

const { values: options } = parseArgs({ options: { out: { type: 'string' }, baseline: { type: 'string' }, gallery: { type: 'string' } } });
const out = options.out && resolve(options.out);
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
  export * as astronomy from './src/reach/ReachAstronomicalDistance.ts';
  export * as metric from './src/reach/ReachNavigation.ts';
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
    definitions.filter(def => (selected === 'calibrated' ? route : selected).stops.some(stop => stop.id === def.id)));
  if (saved) {
    time.jd = saved.simulation.jd;
    time.setRate(saved.simulation.rate);
    world.switchTo(saved.frame.starId, time.jd, time.t);
  }
  world.update(time.jd, time.t);
  if (selected === 'calibrated') selected = module.exports.pilot.reachAstronomicalPilotRoute(world);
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


const { pilot, science, metric, accumulator } = module.exports;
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
  const endpointCount = Number(science.REACH_PILOT_CATALOGUE.has(from)) + Number(science.REACH_PILOT_CATALOGUE.has(to));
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
const caseIds = new Set([...science.REACH_PILOT_CATALOGUE.keys()]);
const approaches = new Set();
for (const id of lensIds) {
  const i = ids.indexOf(id);
  approaches.add('outbound|' + ids[i - 1] + '|departure|0.84');
  approaches.add('inbound|' + ids[i + 1] + '|departure|0.84');
}
const paired={}; const rejected={}; const precision={};
for(const [key, saved] of Object.entries(observations.observations ?? observations)){
  const [direction,id,phase]=key.split('|');
  if ((!caseIds.has(id) && !approaches.has(key)) || !saved.camera) continue;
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
  const parsed=parseReachJourney(JSON.stringify(adjusted),routeInput,hasTarget(next));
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
  assert.equal(parseReachJourney(JSON.stringify({...adjusted,metric:'legacy'}),routeInput,hasTarget(next)),null);
  assert.equal(parseReachJourney(JSON.stringify({...adjusted,itinerary:{...adjusted.itinerary,version:1}}),routeInput,hasTarget(next)),null);
  if (adjusted.odometer.leg?.distanceKm > 0) {
    const drifted=structuredClone(adjusted);
    drifted.odometer.leg.distanceKm *= (1 + Number.EPSILON);
    assert.equal(parseReachJourney(JSON.stringify(drifted),routeInput,hasTarget(next)).odometer.leg.distanceKm,
      adjusted.odometer.leg.distanceKm, key);
    drifted.odometer.leg.distanceKm *= (1 + 16 * Number.EPSILON);
    assert.equal(parseReachJourney(JSON.stringify(drifted),routeInput,hasTarget(next)), null, key);
  }
  const resumed = parseReachJourney(JSON.stringify(calibrated.director.capture()), routeInput, hasTarget(next));
  assert.ok(resumed, key);
  const reopened = make(resumed, 'calibrated');
  for (let i = 0; i < 2; i++) {
    step(calibrated);
    step(reopened);
    same(calibrated, reopened, key);
  }
  paired[key]={saved,calibrated:adjusted};
}
const catalogue=[...science.REACH_PILOT_CATALOGUE].map(([id,x])=>({...x,
  rows:science.reachPilotDistanceRows(id),legacy:point(legacy,id,epoch)}));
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
const stage3Anchor = (id, jd) => lensIds.includes(id) ? legacy(id, jd) : routeInput.navigation.anchorFor(id, jd);
const preserved = id => science.REACH_PILOT_CATALOGUE.has(id) && !lensIds.includes(id);
for (const row of rows) {
  row.stage3Km = preserved(row.from) || preserved(row.to)
    ? metric.recalibratedLegKm(stage3Anchor(row.from, epoch), stage3Anchor(row.to, epoch))
    : row.beforeKm;
}
shadow.stage3Km = sum(rows.map(row => row.stage3Km));
assert.equal(shadow.stage3Km, 2.860426774044717e24);
assert.equal(science.REACH_PILOT_CATALOGUE.size, 10);
shadow.calibratedDestinations = science.REACH_PILOT_CATALOGUE.size;
shadow.legacyDestinations = route.stops.length - shadow.calibratedDestinations;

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
  if (!lensIds.includes(row.from) && !lensIds.includes(row.to)) continue;
  const chord = Math.hypot(...row.afterToKm.map((position, i) => position - row.afterFromKm[i]));
  assert.ok(Math.abs(chord / row.afterKm - 1) < 2e-12, [row.from, row.to]);
}
assert.notEqual(metric.reachDevelopmentJourneyKey(routeInput),
  metric.reachDevelopmentJourneyKey({ ...routeInput, version: 1 }));
if (out) {
  mkdirSync(out,{recursive:true});
  for(const [file, data] of Object.entries({shadow,paired,rejected,precision,catalogue,componentDistances,binary:{binaryNow,binaryLater}}))
    writeFileSync(join(out,file+'.json'),JSON.stringify(data,null,2));
}
console.log(JSON.stringify({shadow:{...shadow,rows:undefined}, paired:Object.keys(paired).length,
  rejected:Object.keys(rejected), catalogue:catalogue.map(({record,rows})=>[record.destinationId,rows])}));
assert.equal(Object.keys(rejected).length,0);
