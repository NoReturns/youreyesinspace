import { DISPLAYS, DESKTOP } from '../cylindrical-panorama-phase1/geometry.js';
import { coverage } from './coverage.js';

const $ = id => document.getElementById(id);
const pending = new Map();
let nextId = 1;
let workers = new Map();
let comparison = null;
window.addEventListener('message', event => {
  if (event.origin !== location.origin || event.data?.phase !== '2f') return;
  const call = pending.get(event.data.id);
  if (!call) return;
  pending.delete(event.data.id);
  if (event.data.error) call.reject(new Error(event.data.error));
  else call.resolve(event.data.result);
});
function rpc(frame, command, values) {
  const id = nextId++;
  return new Promise((resolve, reject) => {
    const timer=setTimeout(()=>{pending.delete(id);reject(new Error(command+' timed out'));},30000);
    pending.set(id, {resolve:value=>{clearTimeout(timer);resolve(value);},
      reject:error=>{clearTimeout(timer);reject(error);}});
    frame.contentWindow.postMessage({phase:'2f',id,command,values},location.origin);
  });
}
function config() {
  return {mode:'cyl',scale:$('scale').value,focal:2316,yaw:$('yaw').value,
    roll:$('roll').value,bhMode:$('bhMode').value,bhAngle:$('bhAngle').value,
    lensPass:$('lensPass').value,bloomGuard:$('bloomGuard').value,
    bhElevation:$('bhElevation').value,bhDistance:$('bhDistance').value,
    bhQuality:1,bhCubeSize:$('bhCubeSize').value,galaxyShader:'corrected',
    galaxyDistance:15,animate:false,cameraMotion:false,diagnostics:false};
}
async function makeFrame(id) {
  const iframe = document.createElement('iframe');
  iframe.title = id === 'all' ? 'Full panorama reference' : id + ' independent renderer';
  iframe.src = './index.html?display=' + id + '&compact=1';
  $('frames').append(iframe);
  await new Promise((resolve,reject) => { iframe.onload = resolve; iframe.onerror = reject; });
  // The module initializes after the document's load event on some browsers.
  for (let attempt=0;attempt<10;attempt++) {
    try { await rpc(iframe,'status'); return iframe; }
    catch { await new Promise(resolve => requestAnimationFrame(resolve)); }
  }
  throw new Error(id + ' renderer did not initialize');
}
async function release(frame) {
  if (!frame) return;
  frame.src = 'about:blank';
  frame.remove();
}
async function releaseWorkers() {
  for (const frame of workers.values()) await release(frame);
  workers = new Map();
}
async function ensureWorkers(values=config()) {
  if (!workers.size) {
    for (const display of DISPLAYS) workers.set(display.id,await makeFrame(display.id));
  }
  await Promise.all([...workers.values()].map(async frame => {
    await rpc(frame,'configure',values);
    await rpc(frame,'pause',true);
  }));
  return workers;
}
async function image(dataUrl) {
  const result = new Image();
  result.src = dataUrl;
  await result.decode();
  return result;
}
function draw(canvas, picture) {
  canvas.width = picture.width; canvas.height = picture.height;
  canvas.getContext('2d',{willReadFrequently:true}).drawImage(picture,0,0);
}
function difference(a,b,rect) {
  const x=Math.round(rect.x*Number($('scale').value));
  const y=Math.round(rect.y*Number($('scale').value));
  const w=Math.round(rect.width*Number($('scale').value));
  const h=Math.round(rect.height*Number($('scale').value));
  const first=a.getContext('2d',{willReadFrequently:true}).getImageData(x,y,w,h).data;
  const second=b.getContext('2d',{willReadFrequently:true}).getImageData(x,y,w,h).data;
  const histogram=new Uint32Array(256);
  let sum=0,max=0,over20=0;
  for(let i=0;i<first.length;i+=4){
    const d=(Math.abs(first[i]-second[i])+Math.abs(first[i+1]-second[i+1])+
      Math.abs(first[i+2]-second[i+2]))/3;
    const bucket=Math.min(255,Math.round(d));histogram[bucket]++;
    sum+=d;max=Math.max(max,d);if(d>20)over20++;
  }
  const pixels=w*h;
  const at=q=>{let total=0;for(let i=0;i<256;i++){total+=histogram[i];if(total>=pixels*q)return i;}return 255;};
  return {pixels,meanRGB:+(sum/pixels).toFixed(3),p95RGB:at(.95),p99RGB:at(.99),
    maxRGB:+max.toFixed(3),activeOver20Percent:+(over20/pixels*100).toFixed(3)};
}
function seamImpulse(canvas, physicalX, physicalY0, physicalY1) {
  const scale=Number($('scale').value),x=Math.round(physicalX*scale);
  const y0=Math.round(physicalY0*scale),y1=Math.round(physicalY1*scale);
  const data=canvas.getContext('2d',{willReadFrequently:true}).getImageData(x-2,y0,4,y1-y0).data;
  const impulses=[];
  for(let y=0;y<y1-y0;y++){
    const lum=[];
    for(let dx=0;dx<4;dx++){
      const k=(y*4+dx)*4;
      lum.push(.2126*data[k]+.7152*data[k+1]+.0722*data[k+2]);
    }
    impulses.push(Math.max(0,Math.abs(lum[1]-lum[2])-
      (Math.abs(lum[0]-lum[1])+Math.abs(lum[2]-lum[3]))/2));
  }
  return {mean:+(impulses.reduce((a,b)=>a+b,0)/impulses.length).toFixed(3),
    max:+Math.max(...impulses).toFixed(3),rowsOver20:impulses.filter(v=>v>20).length};
}
function estimatedMiB(fixture) {
  const [sw,sh]=fixture.sectorTarget;
  const sector=fixture.sectorCentersDeg.length*sw*sh*
    (fixture.blackHole.mode === 'panorama' ? 12 : 8);
  const cube=6*fixture.blackHole.fallbackCubeFace**2*12;
  const [w,h]=fixture.outputBuffer;
  const output=w*h*4;
  const scale=fixture.outputScale;
  const composer=fixture.displays.reduce((sum,d)=>sum+d.width*d.height*scale*scale*16,0);
  return {sector:+(sector/1048576).toFixed(1),cube:+(cube/1048576).toFixed(1),
    output:+(output/1048576).toFixed(1),composerPair:+(composer/1048576).toFixed(1),
    subtotal:+((sector+cube+output+composer)/1048576).toFixed(1),
    note:'Calculated RGBA16F plus depth, RGBA8 output, and two RGBA16F composer buffers. Bloom, caches and driver overhead excluded.'};
}
async function captureComparison() {
  await releaseWorkers();
  $('status').textContent='Capturing full panorama reference...';
  const values=config();
  const reference=await makeFrame('all');
  const baselineFixture=await rpc(reference,'configure',values);
  await rpc(reference,'pause',true);
  const baselineCapture=await rpc(reference,'capture');
  await release(reference);
  draw($('baseline'),await image(baselineCapture.image));
  $('status').textContent='Capturing three independent displays...';
  await ensureWorkers(values);
  const captures=await Promise.all(DISPLAYS.map(async d =>
    ({display:d,...await rpc(workers.get(d.id),'capture')})));
  const assembled=$('assembled');
  const scale=Number(values.scale);
  assembled.width=Math.round(DESKTOP.width*scale);
  assembled.height=Math.round(DESKTOP.height*scale);
  const ctx=assembled.getContext('2d',{willReadFrequently:true});
  ctx.fillStyle='#000';ctx.fillRect(0,0,assembled.width,assembled.height);
  for(const capture of captures) ctx.drawImage(await image(capture.image),
    Math.round(capture.display.x*scale),Math.round(capture.display.y*scale));
  const perDisplay=DISPLAYS.map(d=>({id:d.id,...difference($('baseline'),assembled,d)}));
  const seamBands=[3840,6400].map(x=>({x,
    ...difference($('baseline'),assembled,{x:x-2,y:0,width:4,height:2160})}));
  comparison={settings:values,coverage:coverage(),baseline:baselineFixture,
    independent:captures.map(c=>c.fixture),perDisplay,seamBands,
    allocations:{baseline:estimatedMiB(baselineFixture),
      independent:captures.map(c=>({id:c.display.id,...estimatedMiB(c.fixture)}))}};
  $('status').textContent=JSON.stringify(comparison,null,2);
  window.__phase2fComparison=comparison;
  return comparison;
}
async function compareMotionSequence() {
  if(Number($('scale').value)>0.25) throw new Error('Motion sequence is preview-only to bound four-context memory.');
  await releaseWorkers();
  const reference=await makeFrame('all');
  await ensureWorkers();
  const baseline=$('baseline'),assembled=$('assembled');
  const sequence=[];
  try {
    for(let yaw=-7;yaw<=7;yaw++) {
      const values={...config(),yaw,roll:0};
      await rpc(reference,'configure',values);
      await rpc(reference,'pause',true);
      const full=await rpc(reference,'capture');
      draw(baseline,await image(full.image));
      const captures=[];
      for(const display of DISPLAYS) {
        const frame=workers.get(display.id);
        await rpc(frame,'configure',values);
        await rpc(frame,'pause',true);
        captures.push({display,...await rpc(frame,'capture')});
      }
      const scale=Number(values.scale);
      assembled.width=Math.round(DESKTOP.width*scale);
      assembled.height=Math.round(DESKTOP.height*scale);
      const ctx=assembled.getContext('2d',{willReadFrequently:true});
      ctx.fillStyle='#000';ctx.fillRect(0,0,assembled.width,assembled.height);
      for(const capture of captures)ctx.drawImage(await image(capture.image),
        Math.round(capture.display.x*scale),Math.round(capture.display.y*scale));
      sequence.push({yaw,fullLeftSeam:seamImpulse(baseline,3840,800,1350),
        assembledLeftSeam:seamImpulse(assembled,3840,800,1350),
        perDisplay:DISPLAYS.map(d=>({id:d.id,...difference(baseline,assembled,d)})),
        seamBands:[3840,6400].map(x=>({x,
          ...difference(baseline,assembled,{x:x-2,y:0,width:4,height:2160})}))});
    }
  } finally { await release(reference); await releaseWorkers(); }
  const result={scale:Number($('scale').value),stepDeg:1,sequence,
    note:'One authoritative yaw is sent to all four contexts at each step. This is a sampled motion sequence, not a 60 Hz voyage certification.'};
  $('status').textContent=JSON.stringify(result,null,2);
  window.__phase2fMotion=result;
  return result;
}
async function benchmarkAll() {
  const values=config();
  const options={warmup:60,frames:300,repeats:2};
  await releaseWorkers();
  $('status').textContent='Benchmarking full panorama...';
  const reference=await makeFrame('all');
  await rpc(reference,'configure',values);
  await rpc(reference,'pause',true);
  const baseline=await rpc(reference,'benchmark',options);
  await release(reference);
  const individual=[];
  for(const display of DISPLAYS){
    $('status').textContent='Benchmarking '+display.id+' alone...';
    const frame=await makeFrame(display.id);
    await rpc(frame,'configure',values);
    await rpc(frame,'pause',true);
    individual.push(await rpc(frame,'benchmark',options));
    await release(frame);
  }
  $('status').textContent='Benchmarking three independent contexts together...';
  await ensureWorkers(values);
  const concurrent=await Promise.all(DISPLAYS.map(d=>rpc(workers.get(d.id),'benchmark',options)));
  await releaseWorkers();
  $('status').textContent='Benchmarking single-monitor perspective control...';
  const single=await makeFrame('single');
  await rpc(single,'configure',{...values,mode:'rect',view:'single',bhMode:'off'});
  await rpc(single,'pause',true);
  const singleControl=await rpc(single,'benchmark',options);
  await release(single);
  const result={settings:values,baseline,individual,concurrent,singleControl,
    note:'Concurrent GPU timings are per context. Do not sum them as wall-clock frame time. No GPU residency API was available.'};
  $('status').textContent=JSON.stringify(result,null,2);
  window.__phase2fPerformance=result;
  return result;
}
async function measureCubeFaces() {
  const poses=[
    {name:'rearward-left',bhAngle:-125,bhElevation:0,yaw:0,roll:0},
    {name:'left-monitor-join',bhAngle:-38,bhElevation:0,yaw:0,roll:0},
    {name:'internal-join',bhAngle:17,bhElevation:0,yaw:0,roll:0},
    {name:'right-monitor-join',bhAngle:25,bhElevation:-8,yaw:0,roll:0},
    {name:'right-galaxy',bhAngle:49,bhElevation:-12,yaw:0,roll:0},
    {name:'rolled',bhAngle:17,bhElevation:0,yaw:0,roll:15},
    {name:'yawed',bhAngle:49,bhElevation:-12,yaw:15,roll:0},
  ];
  await ensureWorkers();
  const results=[];
  for(const pose of poses){
    const perDisplay=[];
    for(const display of DISPLAYS){
      const frame=workers.get(display.id);
      await rpc(frame,'configure',{...config(),...pose,bhFaces:true});
      await rpc(frame,'pause',true);
      const captured=await rpc(frame,'capture');
      const bitmap=await image(captured.image);
      const temp=document.createElement('canvas');temp.width=bitmap.width;temp.height=bitmap.height;
      const ctx=temp.getContext('2d',{willReadFrequently:true});ctx.drawImage(bitmap,0,0);
      const pixels=ctx.getImageData(0,0,temp.width,temp.height).data;
      const faces=[0,0,0,0,0,0,0];
      for(let i=0;i<pixels.length;i+=4){
        if(pixels[i+1]>1||pixels[i+2]>1)continue;
        const face=Math.round(pixels[i]*7/255);
        if(face>=1&&face<=6&&Math.abs(pixels[i]-face*255/7)<=2)faces[face]++;
      }
      perDisplay.push({display:display.id,output:[temp.width,temp.height],
        requestedPixelsByFace:faces.slice(1),totalRequested:faces.slice(1).reduce((a,b)=>a+b,0)});
    }
    results.push({pose,perDisplay});
  }
  const result={scale:Number($('scale').value),cubeFace:Number($('bhCubeSize').value),
    faceOrder:['+X','-X','+Y','-Y','+Z','-Z'],results,
    note:'Diagnostic pixel counts approximate unique output rays whose deflected source lookup required the cube. They do not prove unused faces are unnecessary at untested camera poses.'};
  $('status').textContent=JSON.stringify(result,null,2);
  window.__phase2fFaces=result;
  return result;
}
for(const id of ['yaw','roll','bhAngle','bhElevation']) $(id).addEventListener('input',()=>{
  $(id+'Value').textContent=$(id).value;
});
$('compare').addEventListener('click',()=>captureComparison().catch(error=>$('status').textContent=String(error?.stack??error)));
$('motion').addEventListener('click',()=>compareMotionSequence().catch(error=>$('status').textContent=String(error?.stack??error)));
$('performance').addEventListener('click',()=>benchmarkAll().catch(error=>$('status').textContent=String(error?.stack??error)));
$('faces').addEventListener('click',()=>measureCubeFaces().catch(error=>$('status').textContent=String(error?.stack??error)));
$('baselineData').addEventListener('click',()=>{$('status').textContent=$('baseline').toDataURL('image/png');});
$('assembledData').addEventListener('click',()=>{$('status').textContent=$('assembled').toDataURL('image/png');});
window.__phase2fCoverage=coverage;
