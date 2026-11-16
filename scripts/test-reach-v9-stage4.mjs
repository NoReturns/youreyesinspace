import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { rolldown } from 'rolldown';
import * as THREE from 'three';

const entry = `
  export { ReachVoyageDirector, REACH_V9_STAGE4_STOPS, REACH_PRODUCTION_ROUTE,
    reachPreviewRoute } from './src/reach/ReachVoyageDirector.ts';
  export { destinationRef, destinationSystem } from './src/reach/ReachDestinations.ts';
  export { parseReachJourney, reachStopIdsForVersion, V8_STOP_IDS,
    REACH_ITINERARY_VERSION } from './src/reach/JourneyState.ts';
  export { reachGalaxyIndex, reachGalaxyVantage, reachGalaxyCloudSlots } from './src/reach/ReachGalaxyEncounter.ts';
  export { BlackHolePass } from './src/render/BlackHolePass.ts';
  export { reachBlackHoleVantage } from './src/reach/ReachBlackHoleEncounter.ts';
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
const bundle = await rolldown({ input: '\0reach-v9-stage4-test',
  external: (id) => id === 'three' || id.includes('i18n'),
  plugins: [{ name: 'reach-v9-stage4-test',
    resolveId(id, importer) {
      if (id === '\0reach-v9-stage4-test') return id;
      if (id.endsWith('?raw') && importer) return `${resolve(dirname(importer), id.slice(0, -4))}?raw`;
    },
    load(id) {
      if (id === '\0reach-v9-stage4-test') return entry;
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
const { ReachVoyageDirector, REACH_V9_STAGE4_STOPS, REACH_PRODUCTION_ROUTE, reachPreviewRoute,
  destinationRef, destinationSystem, parseReachJourney, reachStopIdsForVersion, V8_STOP_IDS,
  REACH_ITINERARY_VERSION, CameraController, TimeSystem, Universe, StarCatalog, ReachTiming,
  PARSEC_KM, LANDMARKS, LANDMARK_IMAGES, raDecToScene, reachInfoTarget, reachGalaxyIndex, reachGalaxyVantage, reachGalaxyCloudSlots, BlackHolePass, reachBlackHoleVantage } = module.exports;
const route=reachPreviewRoute('v9-stage4');
const expected=['lmcx1','lmcx3','l-g1','l-ngc206','m31star','cenastar','m87star'];
assert.equal(route.id,'preview:v9-stage4');assert.equal(route.version,1);
assert.deepEqual(route.stops.slice(1).map(s=>s.id),expected);
assert.equal(new Set(route.stops.map(s=>s.id)).size,8);
assert.equal(REACH_PRODUCTION_ROUTE.version,9);assert.equal(REACH_PRODUCTION_ROUTE.stops.length,112);
assert.equal(createHash('sha256').update(JSON.stringify(V8_STOP_IDS)).digest('hex'),'610c3064f5faac9f788a1dc44234a84dca961559da9caec4a1fcd921242facfd');
assert.equal(reachStopIdsForVersion(10),null);assert.equal(reachPreviewRoute('v9'),null);
const bin=readFileSync('public/data/stars.bin');
const catalog=new StarCatalog(bin.buffer.slice(bin.byteOffset,bin.byteOffset+bin.byteLength),JSON.parse(readFileSync('public/data/star-names.json','utf8')));
const input={flush:()=>({dx:0,dy:0,wheel:0,pinch:0,panX:0,panY:0}),down:()=>false};
const fov=50*Math.PI/180;
class FixtureTiming extends ReachTiming {travel(){return 4;}observe(){return 2;}departure(){return 1;}}
function makeRun(saved=null,selected=route){
 const time=new TimeSystem(new Date('2026-11-16T00:00:00Z'));
 if(saved){time.jd=saved.simulation.jd;time.setRate(saved.simulation.rate);}
 const universe=new Universe(catalog);universe.switchTo(saved?.frame.starId??destinationSystem(selected.stops[0]),time.jd,time.t);universe.update(time.jd,time.t);
 const camera=new CameraController(universe);
 const director=new ReachVoyageDirector(universe,camera,time,new FixtureTiming('preview'),saved,undefined,selected,fov);
 return {time,universe,camera,director,route:selected};
}
function step(r){const dt=.1;r.time.advance(dt);r.universe.update(r.time.jd,r.time.t);
 if(!r.director.directing)r.camera.update(dt,input,1280,720,fov);r.director.update(dt,false);
 assert.ok(r.camera.position.toArray().every(Number.isFinite));}
function until(r,match){for(let i=0;i<300;i++){step(r);const s=r.director.capture();if(match(s))return s;}throw new Error('Internal encounter did not reach phase');}
function hasBody(r,id){
 const stop=r.route.stops.find(s=>s.id===id);
 if(stop){const ref=destinationRef(stop);
  if(ref.kind==='landmark')return !!r.universe.landmark(ref.landmarkId);
  if(ref.kind==='galaxy'){try{reachGalaxyIndex(r.universe.galaxies,ref.galaxyId);return true;}catch{return false;}}
  const sys=r.universe.system(destinationSystem(stop));return !!(ref.kind==='star'?sys.star:sys.get(ref.bodyId));}
 return !!r.universe.get(id)||!!r.universe.system('c0').get(id);
}
let restarts=0;
function restart(r,state){
 const parsed=parseReachJourney(JSON.stringify(state),r.route,id=>hasBody(r,id));assert.ok(parsed,`${state.destinationId} ${state.phase.kind} checkpoint`);
 assert.equal(parseReachJourney(JSON.stringify(state),REACH_PRODUCTION_ROUTE,()=>true),null);
 const copy=makeRun(parsed,r.route);assert.equal(copy.camera.position.distanceTo(r.camera.position),0);
 assert.ok(copy.camera.quaternion.angleTo(r.camera.quaternion)<1e-6);
 assert.equal(copy.camera.reference.id,r.camera.reference.id);assert.equal(copy.camera.target?.id,r.camera.target?.id);
 assert.equal(copy.camera.anchor?.name,r.camera.anchor?.name);
 if(r.camera.anchor){assert.equal(copy.camera.anchor.radius,r.camera.anchor.radius);assert.equal(copy.camera.anchor.position.distanceTo(r.camera.anchor.position),0);}
 for(let i=0;i<2;i++){step(r);step(copy);const a=r.director.capture(),b=copy.director.capture();assert.deepEqual(b.phase,a.phase);assert.deepEqual(b.odometer,a.odometer);
  assert.ok(copy.camera.position.distanceTo(r.camera.position)<1e7);assert.ok(copy.camera.quaternion.angleTo(r.camera.quaternion)<1e-6);}
 restarts++;return copy;
}
function worldPoint(r,stop){const ref=destinationRef(stop);if(ref.kind==='landmark')return r.universe.landmark(ref.landmarkId).positionPc.clone().multiplyScalar(PARSEC_KM);
 if(ref.kind==='galaxy')return r.universe.galaxies.position(reachGalaxyIndex(r.universe.galaxies,ref.galaxyId)).multiplyScalar(PARSEC_KM);
 const sys=r.universe.system(destinationSystem(stop));sys.update(r.time.jd,r.time.t);return sys.origin.clone().add(ref.kind==='star'?sys.star.position:sys.get(ref.bodyId).position);}
let r=makeRun();const identities=[];const lens=new BlackHolePass();let sum=0;
for(let n=1;n<route.stops.length;n++){
 const stop=route.stops[n],ref=destinationRef(stop),host=reachGalaxyIndex(r.universe.galaxies,stop.hostGalaxyId);
 const landmark=ref.kind==='landmark'?r.universe.landmark(ref.landmarkId):null;
 const bh=ref.kind==='body'?r.universe.blackHoles.find(b=>b.entry.bodyId===ref.bodyId&&b.systemStarId===ref.systemId):null;
 assert.equal((landmark??bh).galaxy,host);
 if(landmark){assert.equal(landmark.systemId,null);assert.equal(landmark.def.kind,'cluster');assert.ok(!LANDMARK_IMAGES[stop.id]);
  assert.equal(landmark.def.radiusPc,stop.id==='l-g1'?15:500);assert.ok(landmark.positionPc.length()>7e5&&landmark.positionPc.length()<9e5);}
 else {assert.ok(bh);const sys=r.universe.system(ref.systemId);assert.ok(sys.get(ref.bodyId));
  if(stop.id.startsWith('lmc')){assert.equal(sys.get(ref.bodyId).parent.id,stop.id+'-bary');assert.equal(sys.star.id,stop.id+'-star');assert.equal(sys.bodies.length,3);}
  else {assert.equal(sys.bodies.length,1);assert.equal(sys.get(ref.bodyId).parent,null);assert.equal(bh.positionPc.distanceTo(r.universe.galaxies.position(host)),0);}}
 const cruise=until(r,s=>s.destinationId===stop.id&&s.phase.kind==='cruise'&&s.phase.elapsed>.1);
 const from=worldPoint(r,route.stops[n-1]),to=worldPoint(r,stop),distance=from.distanceTo(to);
 assert.ok(Math.abs(cruise.odometer.leg.distanceKm-distance)/Math.max(1,distance)<1e-10);
 const leg=cruise.odometer.leg.distanceKm;r=restart(r,cruise);
 const approach=until(r,s=>s.destinationId===stop.id&&s.phase.kind==='cruise'&&s.phase.elapsed>3);
 if(stop.blackHolePresentation){const body=r.universe.get(ref.bodyId),ap=r.camera.autopilot;
  assert.ok(Math.abs(ap.dist1/body.radius-stop.blackHolePresentation.observationDistanceRadii)<1e-10);
  assert.ok(Math.abs(ap.dir1.dot(body.pole)-Math.cos(stop.blackHolePresentation.inclinationDeg*Math.PI/180))<1e-8);
  assert.ok(ap.up1.distanceTo(body.pole)<1e-8);}
 const bad=structuredClone(approach);bad.camera.flight.targetId='missing-internal-target';assert.equal(parseReachJourney(JSON.stringify(bad),route,id=>hasBody(r,id)),null);
 const wrongFlight=structuredClone(approach);wrongFlight.camera.flight.targetId='earth';assert.equal(parseReachJourney(JSON.stringify(wrongFlight),route,id=>hasBody(r,id)),null);
 const wrongTarget=structuredClone(approach);wrongTarget.camera.targetId='earth';assert.equal(parseReachJourney(JSON.stringify(wrongTarget),route,id=>hasBody(r,id)),null);
 r=restart(r,approach);
 const observed=until(r,s=>s.destinationId===stop.id&&s.phase.kind==='observe'&&s.phase.elapsed>.1);
 sum+=leg;assert.ok(Math.abs(observed.odometer.completedKm-sum)/Math.max(1,sum)<1e-12);assert.equal(observed.odometer.leg,null);
 assert.equal(r.director.galaxyTargetIndex,host);
 assert.deepEqual(reachInfoTarget(r.director.observation,true,destinationRef),ref);
 if(landmark){assert.equal(r.camera.target,null);assert.equal(r.camera.reference.id,'sun');assert.equal(r.camera.anchor.name,stop.label);
  assert.ok(r.camera.anchor.position.clone().add(r.universe.current.origin).distanceTo(to)<1e7);}
 else {const body=r.universe.get(ref.bodyId),relative=body.position.clone().sub(r.camera.position),pcam=new THREE.PerspectiveCamera(50,1280/720,.1,1e15);
  pcam.updateProjectionMatrix();assert.equal(r.camera.target.id,body.id);assert.equal(r.camera.reference.id,body.id);
  assert.ok(Math.abs(relative.length()/body.radius-stop.blackHolePresentation.observationDistanceRadii)<1e-6);
  assert.equal(lens.target(body,relative,r.camera.quaternion,pcam,fov,720,r.time.t/3600),true);
  assert.equal(lens.uniforms.uDiskOuter.value,body.data.appearance.disk.outer);assert.equal(lens.uniforms.uDiskBright.value,body.data.appearance.disk.brightness);
  const ahead=new THREE.Vector3(0,0,-1).applyQuaternion(r.camera.quaternion);assert.ok(ahead.dot(relative.normalize())>.999999);
  if(stop.id.startsWith('lmc'))assert.ok(r.camera.position.distanceTo(r.universe.star.position)>r.universe.star.radius);
 }
 const positionPc=landmark?landmark.positionPc.toArray():bh.positionPc.toArray();
 identities.push({id:stop.id,label:stop.label,ref,host:stop.hostGalaxyId,positionPc,
  model:landmark?{kind:landmark.def.kind,radiusPc:landmark.def.radiusPc,color:landmark.def.color,positionMode:landmark.def.distancePc?'explicit distance':'host-plane intersection'}:
   {bodies:r.universe.current.bodies.map(b=>({id:b.id,parent:b.parent?.id??null,type:b.data.type,radiusKm:b.radius,appearance:b.data.appearance})),presentation:stop.blackHolePresentation}});
 r=restart(r,observed);
 const departure=until(r,s=>s.destinationId===stop.id&&s.phase.kind==='departure'&&s.phase.elapsed>.1);
 assert.equal(departure.phase.sourceId,stop.id);assert.equal(departure.phase.nextId,route.stops[(n+1)%route.stops.length].id);
 r=restart(r,departure);console.log(`PASS ${stop.id}: identity/host, approach/observe/depart, lens/anchor, odometer and four fresh reconstructions`);
}
assert.equal(restarts,28);until(r,s=>s.destinationId==='earth'&&s.phase.kind==='observe');assert.ok(r.director.distanceTravelledKm>sum);
for(const stop of REACH_V9_STAGE4_STOPS){
 const parent=reachPreviewRoute('v9-stage3').stops.find(s=>s.ref?.kind==='galaxy'&&s.ref.galaxyId===stop.hostGalaxyId);
 const pair={id:'preview:stage4-parent-'+stop.id,version:1,repeat:true,stops:[parent,stop]};const run=makeRun(null,pair);
 const outbound=until(run,s=>s.destinationId===stop.id&&s.phase.kind==='cruise');
 const geom=outbound.odometer.leg.distanceKm;assert.ok(geom>=0);
 until(run,s=>s.destinationId===stop.id&&s.phase.kind==='observe');
 const camPc=run.camera.position.clone().add(run.universe.current.origin).divideScalar(PARSEC_KM),g=run.universe.galaxies,wanted=new Set();
 for(let i=0;i<g.count;i++)if(g.position(i).distanceTo(camPc)<g.radius[i]*18)wanted.add(i);
 const host=reachGalaxyIndex(g,stop.hostGalaxyId),slots=reachGalaxyCloudSlots(wanted,[...wanted].filter(i=>i!==host).slice(0,3),run.director.galaxyTargetIndex);
 assert.equal(slots[0],host);assert.ok(slots.length<=3);
 until(run,s=>s.destinationId===parent.id&&s.phase.kind==='observe');
 assert.equal(run.camera.target,null);assert.equal(run.camera.anchor.name,parent.label);assert.equal(run.universe.current.starId,'c0');
 assert.ok(Math.abs(run.director.distanceTravelledKm-2*geom)/Math.max(1,geom)<1e-8);
 console.log(`PASS ${stop.id} <-> ${parent.id}: both frame transitions, parent allocation, return anchor, leg=${geom} km`);
}
for(const badStop of [
 {id:'missing-landmark',profile:'landmark',ref:{kind:'landmark',landmarkId:'missing'}},
 {id:'missing-body',profile:'star',ref:{kind:'body',systemId:'b1',bodyId:'missing'}},
 {...REACH_V9_STAGE4_STOPS[0],hostGalaxyId:'g1'},
 {...REACH_V9_STAGE4_STOPS[0],blackHolePresentation:{observationDistanceRadii:1,inclinationDeg:55}},
])assert.throws(()=>makeRun(null,{...route,stops:[route.stops[0],badStop]}),/missing|mismatch|Invalid black-hole/);
assert.equal(createHash('sha256').update(JSON.stringify(V8_STOP_IDS)).digest('hex'),'610c3064f5faac9f788a1dc44234a84dca961559da9caec4a1fcd921242facfd');
writeFileSync('C:/Storage/Screensaver/development/v9-stage4-evidence/identities.json',JSON.stringify(identities,null,2));
console.log('PASS seven unique targets, 28 fresh reconstructions, seven parent round trips, invalid references/presentations and production isolation');
