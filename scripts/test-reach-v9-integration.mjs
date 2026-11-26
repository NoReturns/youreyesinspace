import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { rolldown } from 'rolldown';
import * as THREE from 'three';

// Exercise production branches without writing a bundle or touching browser storage.
const entry = `
  export { ReachVoyageDirector, REACH_ITINERARY, REACH_V9_ROUTE, REACH_V8_ROUTE,
    reachLandmarkObservationDistance } from './src/reach/ReachVoyageDirector.ts';
  export { V4_STOP_IDS, V5_STOP_IDS, V6_STOP_IDS, V7_STOP_IDS, V8_STOP_IDS, V9_STOP_IDS, REACH_V9_JOURNEY_KEY, REACH_V8_JOURNEY_KEY, LocalStorageReachJourneyStore, saveReachJourney, reachStopIdsForVersion, parseReachJourney, inspectReachJourneyStore } from './src/reach/JourneyState.ts';
  export { ReachPanoramaSync } from './src/reach/ReachPanorama.ts';
  export { destinationRef, destinationSystem } from './src/reach/ReachDestinations.ts';
  export { createAlphaCentauriPreviewSystem, ALPHA_SYSTEM_ID, ALPHA_A_INDEX, ALPHA_B_INDEX }
    from './src/reach/ReachAlphaCentauri.ts';
  export { CameraController } from './src/camera/CameraController.ts';
  export { TimeSystem } from './src/core/TimeSystem.ts';
  export { Universe } from './src/core/Universe.ts';
  export { StarCatalog } from './src/data/StarCatalog.ts';
  export { LANDMARKS } from './src/data/landmarks.ts';
  export { LANDMARK_IMAGES } from './src/data/landmarkImages.ts';
  export { PARSEC_KM } from './src/core/constants.ts';
  export { ReachTiming, reachTravelKind, reachObserveKind } from './src/reach/ReachTiming.ts';
  export { reachInfoOpacity } from './src/reach/ReachInfoCard.ts';
  export { formatVoyageDistance } from './src/reach/ReachOdometer.ts';
`;
const bundle = await rolldown({
  input: '\0reach-v4-test', transform: { define: { 'import.meta.env.DEV': 'false' } },
  external: (id) => id === 'three' || id.includes('i18n'),
  plugins: [{
    name: 'reach-v4-test',
    resolveId(id, importer) {
      if (id === '\0reach-v4-test') return id;
      if (id.endsWith('?raw') && importer) return `${resolve(dirname(importer), id.slice(0, -4))}?raw`;
    },
    load(id) {
      if (id === '\0reach-v4-test') return entry;
      if (id.endsWith('?raw')) return `export default ${JSON.stringify(readFileSync(id.slice(0, -4), 'utf8'))};`;
    },
  }],
});
const output = await bundle.generate({ format: 'cjs' });
const module = { exports: {} };
new Function('require', 'module', 'exports', output.output[0].code)(
  (id) => id === 'three' ? THREE : { _: (text) => text, fixed: String, fmtNum: String, localeTag: () => 'en' },
  module, module.exports,
);
const { ReachVoyageDirector, REACH_ITINERARY, REACH_V9_ROUTE, REACH_V8_ROUTE, reachLandmarkObservationDistance,
  V4_STOP_IDS, V5_STOP_IDS, V6_STOP_IDS, V7_STOP_IDS, V8_STOP_IDS, V9_STOP_IDS, REACH_V9_JOURNEY_KEY, REACH_V8_JOURNEY_KEY, LocalStorageReachJourneyStore, saveReachJourney,
  reachStopIdsForVersion, ReachPanoramaSync,
  parseReachJourney, inspectReachJourneyStore, destinationRef, destinationSystem, createAlphaCentauriPreviewSystem,
  ALPHA_SYSTEM_ID, ALPHA_A_INDEX, ALPHA_B_INDEX, CameraController, TimeSystem, Universe,
  StarCatalog, LANDMARKS, LANDMARK_IMAGES, PARSEC_KM, ReachTiming, reachTravelKind, reachObserveKind, reachInfoOpacity,
  formatVoyageDistance } = module.exports;
const bin = readFileSync('public/data/stars.bin');
const names = JSON.parse(readFileSync('public/data/star-names.json', 'utf8'));
const catalog = new StarCatalog(bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength), names);
const input = { flush: () => ({ dx: 0, dy: 0, wheel: 0, pinch: 0, panX: 0, panY: 0 }),
  down: () => false };
const route = REACH_V9_ROUTE;
const ids = route.stops.map(s=>s.id);
assert.equal(route.version,9);assert.equal(ids.length,112);assert.equal(new Set(ids).size,112);
assert.deepEqual(ids,V9_STOP_IDS);assert.deepEqual(ids.slice(0,86),V8_STOP_IDS);
assert.equal(ids.at(-1),'m87star');assert.equal(REACH_V8_ROUTE.version,8);
const expectedExtension=['galaxy:g3','lmcx1','lmcx3','galaxy:g4','l-ngc346','galaxy:g5','galaxy:g1','l-g1','l-ngc206','star:l23','m31star','galaxy:g6','galaxy:g2','l-ngc604','galaxy:g16','galaxy:g14','galaxy:g20','galaxy:g19','galaxy:g17','cenastar','galaxy:g22','galaxy:g36','galaxy:g23','galaxy:g24','galaxy:g25','m87star'];
assert.deepEqual(ids.slice(86),expectedExtension);
const checksum=createHash('sha256').update(JSON.stringify(ids)).digest('hex');
assert.equal(createHash('sha256').update(JSON.stringify(V8_STOP_IDS)).digest('hex'),'610c3064f5faac9f788a1dc44234a84dca961559da9caec4a1fcd921242facfd');
class BoundedTiming extends ReachTiming { travel(){return 2;}observe(){return 1;}departure(){return .5;} }
function validTarget(u,id){
 const stop=route.stops.find(s=>s.id===id);
 if(stop){const ref=destinationRef(stop);
  if(ref.kind==='landmark')return !!u.landmark(ref.landmarkId);
  if(ref.kind==='galaxy')return !!u.galaxies.model(Number(ref.galaxyId.slice(1)));
  const sys=u.system(destinationSystem(stop));return !!(ref.kind==='star'?sys.star:sys.get(ref.bodyId));}
 return !!u.get(id)||!!u.system('c0').get(id);
}
function make(saved=null,selected=route){
 const time=new TimeSystem(new Date('2026-11-16T00:00:00Z'));
 if(saved){time.jd=saved.simulation.jd;time.setRate(saved.simulation.rate);}
 const universe=new Universe(catalog,createAlphaCentauriPreviewSystem(catalog));
 if(saved)universe.switchTo(saved.frame.starId,time.jd,time.t);
 universe.update(time.jd,time.t);const camera=new CameraController(universe);
 const director=new ReachVoyageDirector(universe,camera,time,new BoundedTiming('test'),saved,undefined,selected,Math.PI/3);
 return {time,universe,camera,director};
}
function step(r){r.time.advance(.1);r.universe.update(r.time.jd,r.time.t);
 if(!r.director.directing)r.camera.update(.1,input,1920,1080,Math.PI/3);
 r.director.update(.1,false);assert.ok(r.camera.position.toArray().every(Number.isFinite));
 assert.ok(r.camera.quaternion.toArray().every(Number.isFinite));}
let r=make();const legs=[],snapshots=[],seen=new Set();let lastCruise=false,steps=0;
while(r.director.capture().odometer.roundTrips===0 && steps++<30000){
 step(r);const s=r.director.capture();
 if(s.phase.kind==='cruise'&&!lastCruise)legs.push({...s.odometer.leg});
 lastCruise=s.phase.kind==='cruise';
 const tag=`${s.direction}:${s.destinationId}:${s.phase.kind}`;
 if((expectedExtension.includes(s.destinationId)||s.destinationId==='mars')&&['cruise','observe','departure'].includes(s.phase.kind)
   &&s.phase.elapsed>=.1&&!seen.has(tag)){
  seen.add(tag);const parsed=parseReachJourney(JSON.stringify(s),route,id=>validTarget(r.universe,id));assert.ok(parsed,tag);
  assert.equal(parseReachJourney(JSON.stringify(s),REACH_V8_ROUTE,()=>true),null);
  let json=JSON.stringify(s);const store={read:()=>json,write:v=>{json=v;}};
  assert.equal(saveReachJourney(store,s),true);
  const copy=make(inspectReachJourneyStore(store,route,id=>validTarget(r.universe,id)).state);
  assert.equal(copy.camera.position.distanceTo(r.camera.position),0,tag);
  assert.ok(copy.camera.quaternion.angleTo(r.camera.quaternion)<1e-6,tag);
  assert.deepEqual(copy.director.capture().phase,s.phase,tag);
  snapshots.push({tag,state:s});
  // Compare continuation independently, then continue from a fresh reconstruction.
  step(r);step(copy);assert.deepEqual(copy.director.capture().phase,r.director.capture().phase,tag);
  assert.deepEqual(copy.director.capture().odometer,r.director.capture().odometer,tag);
  assert.ok(copy.camera.quaternion.angleTo(r.camera.quaternion)<1e-6,tag);
  r=copy;
 }
}
assert.ok(steps<30000);assert.equal(legs.length,222);
const expectedLegs=ids.slice(1).map((id,i)=>[ids[i],id]);
expectedLegs.push(...ids.slice(0,-1).reverse().map((id,i)=>[ids[ids.length-1-i],id]));
assert.deepEqual(legs.map(l=>[l.fromId,l.toId]),expectedLegs);
const total=legs.reduce((sum,l)=>sum+l.distanceKm,0),final=r.director.capture();
assert.ok(Math.abs(final.odometer.completedKm-total)/total<1e-12);
assert.equal(final.destinationId,'earth');assert.equal(final.direction,'outbound');assert.equal(final.odometer.roundTrips,1);
for(const id of expectedExtension){assert.ok(snapshots.some(x=>x.state.destinationId===id&&x.state.direction==='inbound'&&x.state.phase.kind==='observe'),id);}
const old=make(null,REACH_V8_ROUTE).director.capture();
assert.equal(parseReachJourney(JSON.stringify(old),route,()=>true),null);
assert.equal(inspectReachJourneyStore({read:()=>JSON.stringify(old)},route,()=>true).canWrite,false);
const corrupt={...snapshots[0].state,cycleItineraryVersion:8};assert.equal(parseReachJourney(JSON.stringify(corrupt),route,()=>true),null);
assert.equal(REACH_V9_JOURNEY_KEY,'the-reach:journey:v9');assert.equal(REACH_V8_JOURNEY_KEY,'the-reach:journey:v1');
const keys=new Map([[REACH_V8_JOURNEY_KEY,JSON.stringify(old)]]),calls=[];
globalThis.window={localStorage:{getItem:k=>{calls.push(k);return keys.get(k)??null;},setItem:(k,v)=>{calls.push(k);keys.set(k,v);}}};
const store=new LocalStorageReachJourneyStore(REACH_V9_JOURNEY_KEY);assert.equal(store.read(),null);saveReachJourney(store,final);
assert.equal(keys.get(REACH_V8_JOURNEY_KEY),JSON.stringify(old));assert.ok(calls.every(k=>k===REACH_V9_JOURNEY_KEY));
const evidence=resolve('../Screensaver/development/v9-live-evidence');mkdirSync(evidence,{recursive:true});
writeFileSync(resolve(evidence,'inventory.json'),JSON.stringify({version:9,checksum,roundTripLegs:222,stops:route.stops},null,2));
writeFileSync(resolve(evidence,'reconstruction-snapshots.json'),JSON.stringify(snapshots,null,2));
writeFileSync(resolve(evidence,'cycle-result.json'),JSON.stringify({checksum,steps,reconstructions:snapshots.length,legs,final},null,2));
console.log(`PASS V9: 112 unique stops, approved order ${checksum}, 222 legs, ${snapshots.length} production reconstructions, return/odometer, strict V8 isolation and versioned storage`);
