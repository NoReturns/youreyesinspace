import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const output = process.argv[2] ? resolve(process.argv[2]) : null;
const root = new URL('../', import.meta.url);
process.chdir(fileURLToPath(root));
const fixtures = readFileSync(new URL('scripts/test-reach-v9-integration.mjs',root),'utf8')
  .split('const route = REACH_V9_ROUTE;')[0]
  .replace("from 'rolldown'", 'from '+JSON.stringify(new URL('node_modules/rolldown/dist/index.mjs',root).href))
  .replace("from 'three'", 'from '+JSON.stringify(new URL('node_modules/three/build/three.module.js',root).href))
  .replace('export { ReachVoyageDirector,','export { REACH_V13_ROUTE, ReachVoyageDirector,')
  .replace('  export { LANDMARKS }',[
    ...[1,2,3,4].flatMap(stage=>[12,13].map(version=>
      '  export { REACH_V'+version+'_STAGE'+stage+'_LANDMARKS } from "./src/reach/ReachV'+version+'Stage'+stage+'.ts";')),
    ...[1,2,3].map(stage=>'  export { REACH_STAGE'+stage+'_LANDMARKS } from "./src/reach/ReachStage'+stage+'.ts";'),
    '  export { ReachDeveloperEncounterView } from "./src/reach/ReachStage1View.ts";',
    '  export { LANDMARKS }',
  ].join('\n'));
const run = fixtures + `
const {REACH_V13_ROUTE: route, ReachDeveloperEncounterView} = module.exports;
const definitions=Object.entries(module.exports).filter(([key])=>/^REACH_(V(12|13)_)?STAGE.*_LANDMARKS$/.test(key))
  .flatMap(([,value])=>value).filter(def=>route.stops.some(stop=>stop.id===def.id));
const fov=50*Math.PI/180, dt=1/30, width=2560, height=1440;
const results=[];
const checkpoints={};
for(const speed of ['accelerated','production']) {
  const timing=speed==='accelerated'?new ReachTiming('preview',()=>.5,8):new ReachTiming('production',()=>.5);
  const time=new TimeSystem(new Date('2026-11-28T12:00:00Z'));
  const universe=new Universe(catalog,createAlphaCentauriPreviewSystem(catalog),true,true,definitions);
  universe.update(time.jd,time.t);
  const camera=new CameraController(universe);
  const director=new ReachVoyageDirector(universe,camera,time,timing,undefined,undefined,route,fov);
  const scene=new THREE.Scene(), view=new ReachDeveloperEncounterView(scene, {renderer:{domElement:new EventTarget()}});
  const perspective=new THREE.PerspectiveCamera(50,width/height,.01,1e30);
  const data=new Map();
  let completion;
  for(let count=0;count<150000 && director.roundTrips===0;count++){
    const old=director.capture();
    const stop=route.stops[old.routeIndex];
    const id=stop.id;
    const tracked=stop.developerEncounter && id.startsWith('l-v13-');
    const key=[speed,old.direction,id].join('|');
    const cruiseEnd=old.phase.kind==='cruise' && old.phase.duration-old.phase.elapsed;
    const fine=tracked && ((old.phase.kind==='cruise' && cruiseEnd<=.35)
      || (old.phase.kind==='observe' && old.phase.elapsed<.22));
    const followsFornax=id==='l-v13-fornax5' && old.phase.kind==='cruise';
    const delta=fine ? dt : old.phase.kind==='cruise' ? Math.min(followsFornax ? .16 : tracked ? 3 : 12,
      Math.max(dt,old.phase.duration-old.phase.elapsed-.33)) : Math.min(2,Math.max(dt,old.phase.duration-old.phase.elapsed));
    function snap(phase,elapsed,progress,render=false) {
      const landmark=universe.landmark(id);
      const center=landmark.positionPc.clone().multiplyScalar(PARSEC_KM).sub(universe.current.origin);
      const loc=center.clone().sub(camera.position);
      const range=loc.length()/landmark.def.radiusPc/PARSEC_KM;
      const ndc=loc.applyQuaternion(camera.quaternion.clone().invert()).applyMatrix4(perspective.projectionMatrix);
      if(render) view.update(stop.developerEncounter,landmark.positionPc,landmark.def.radiusPc,
        camera.position.clone().add(universe.current.origin).divideScalar(PARSEC_KM),height/(2*Math.tan(fov/2)),1,progress);
      return {phase,elapsed,progress,range,position:camera.position.toArray(),rotation:camera.quaternion.toArray(),
        verticalFovDegrees:perspective.fov,targetPx:[ndc.x*width/2,-ndc.y*height/2],targetHalfScalePx:height/(2*Math.tan(fov/2))/range,
        points:view.residentPoints,opacity:view.opacity,pointObject:scene.children[0]?.id??null};
    }
    time.advance(delta);universe.update(time.jd,time.t);
    if(director.directing) director.update(delta,false);
    else {
      camera.update(delta,input,width,height,fov);
      if(tracked && old.phase.kind==='cruise' && !camera.autopilot)
        completion=snap('flight-end',old.phase.duration,0,false);
      director.update(delta,false);
    }
    const state=director.capture();
    if (!tracked || state.destinationId!==id) {view.dispose();continue;}
    const record=data.get(key)??{frames:[],radiusKm:universe.landmark(id).def.radiusPc*PARSEC_KM};
    data.set(key,record);
    if (followsFornax && state.phase.kind==='cruise' && !record.wide) {
      const wide=snap('cruise',state.phase.elapsed,0,true);
      if(wide.range>=2.4 && wide.range<=4.2) {
        record.wide=wide;
        checkpoints[key+'|wide']=state;
      }
    }
    if (!fine && !(old.phase.kind==='cruise' && state.phase.kind==='observe')) continue;
    const row=snap(state.phase.kind,state.phase.elapsed,director.encounterProgress??0,true);
    record.frames.push(row);
    if(state.phase.kind==='cruise'){
      checkpoints[key+'|last-cruise']=state;
      if(!checkpoints[key+'|window'])checkpoints[key+'|window']=state;
    }
    if(old.phase.kind==='cruise' && state.phase.kind==='observe'){
      assert.ok(completion,key+' missing final flight frame');
      record.completed=completion;
      completion=undefined;
      checkpoints[key+'|first-observe']=state;
    }
  }
  assert.equal(director.roundTrips,1);
  for(const [key,value] of data){
    const late=value.frames.findLast(row=>row.phase==='cruise');
    const first=value.frames.find(row=>row.phase==='observe');
    assert.ok(late&&first&&value.completed,key+' missing handoff samples');
    function angle(a,b) {return new THREE.Quaternion().fromArray(a.rotation).angleTo(new THREE.Quaternion().fromArray(b.rotation))*180/Math.PI;}
    function vectorGap(a,b){return Math.hypot(...a.map((v,i)=>v-b[i]));}
    const summary={positionSnapRadii:vectorGap(value.completed.position,first.position)/value.radiusKm,
      authoredAimSnapDegrees:angle(value.completed,first),consecutiveAimDegrees:angle(late,first),
      targetJumpPx:vectorGap(late.targetPx,first.targetPx),
      scaleJumpFraction:Math.abs(late.targetHalfScalePx/first.targetHalfScalePx-1),
      pointObjectSame:late.pointObject===first.pointObject && first.points>0,
      progressFirst:first.progress};
    assert.equal(first.verticalFovDegrees,late.verticalFovDegrees);
    assert.equal(first.progress,0,key);
    assert.ok(summary.pointObjectSame && first.opacity===late.opacity,key+' renderer changed across handoff');
    {
      assert.ok(summary.positionSnapRadii<.000001,key+' position delta '+JSON.stringify(summary));
      assert.ok(summary.authoredAimSnapDegrees<.0001,key+' exact-end aim '+JSON.stringify(summary));
      assert.ok(summary.consecutiveAimDegrees<.2 && summary.targetJumpPx<2.5
        && summary.scaleJumpFraction<.006,key+' consecutive frame delta '+JSON.stringify(summary));
      if(key.endsWith('fornax5')){
        assert.ok(value.wide?.points>0,key+' missing visible host view');
        assert.ok(first.range<.10,key+' cluster is unresolved at observation start');
      }
    }
    results.push({key,summary,...value});
  }
}
assert.equal(results.length,80);
export default {results,checkpoints};
`;
const {default:data}=await import('data:text/javascript;base64,'+Buffer.from(run).toString('base64'))
  .catch(error=>{console.error(error.message.split(' imported from data:')[0]);process.exit(1);});
if (output) writeFileSync(output,JSON.stringify(data)+'\n');
console.log('PASS',data.results.length,'production arrival boundaries');
