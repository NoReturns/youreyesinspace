import { DataUtils, HalfFloatType, LinearSRGBColorSpace, Mesh, MeshBasicMaterial, NoToneMapping, Quaternion, RGBAFormat, SphereGeometry, Vector3, WebGLRenderTarget } from 'three';
import { Engine } from '../../src/core/Engine.ts';
import { installReachMaterials } from '../cylindrical-panorama-phase2g/reach-materials.js';
import { Shaders } from '../../src/render/shaders/index.ts';
import { readReachDeveloperProjection } from '../../src/reach/ReachDeveloperProjection.ts';
import { NATIVE_FIXTURE_REVISION, NATIVE_FIXTURES } from './native-fixtures.js';
import { alignedBloomRect, paddedDisplayRect } from '../../src/reach/CylindricalGeometry.ts';

// Synthetic browser fixture. This never reads a voyage, localStorage, or a profile.
const params = new URLSearchParams(location.search);
const native = window.__reachNativeFixture;
if (native) document.querySelector('#status').style.display='none';
const nativeCase = native && NATIVE_FIXTURES[native.fixtureId];
if (native && (!Object.isFrozen(native) || native.schema !== 1
  || native.stateRevision !== NATIVE_FIXTURE_REVISION || !nativeCase
  || !['rectilinear', 'cylindrical'].includes(native.mode)
  || !['raw', 'bloom', 'output', 'final'].includes(native.post)
  || ![0,64,128,256,320,384,448,512].includes(native.guardPhysicalPixels)
  || !['native','guard128','grid'].includes(native.bloomMipMode)
  || (native.frozenYawDegrees!==null && (!Number.isFinite(native.frozenYawDegrees)
    || native.frozenYawDegrees < -12 || native.frozenYawDegrees > 12
    || native.fixtureId!=='hole-26-left'))
  || (native.sourceProbe && (native.fixtureId!=='hole-26-left'
    || native.frozenYawDegrees!==6.815 || !native.forensics
    || native.guardPhysicalPixels!==512 || native.bloomMipMode!=='native'))
  || (native.sectorParity && (native.sourceProbe || native.fixtureId!=='hole-26-left'
    || native.frozenYawDegrees!==6.815 || !native.forensics || native.post!=='final'
    || native.guardPhysicalPixels!==512 || native.bloomMipMode!=='native'))
  || (native.sectorMotion && !native.sectorParity)
  || (native.negativeProbe && (native.sourceProbe || native.sectorParity
    || native.sectorMotion || native.fixtureId!=='hole-26-left'
    || native.frozenYawDegrees!==-6 || !native.forensics
    || native.guardPhysicalPixels!==512 || native.bloomMipMode!=='native'))
  || (native.zeroTarget && (native.sourceProbe || native.sectorParity
    || native.sectorMotion || native.negativeProbe || native.fixtureId!=='hole-26-left'
    || native.frozenYawDegrees!==6.815 || !native.forensics || native.post!=='final'
    || native.guardPhysicalPixels!==512 || native.bloomMipMode!=='native'))
  || native.sessionId !== window.__reachPanorama?.sessionId))
  throw new Error('Invalid native visual fixture bootstrap');
const displays = {
  left:{x:0,y:0,width:3840,height:2160,dpr:1.5},
  primary:{x:3840,y:720,width:2560,height:1440,dpr:1},
  right:{x:6400,y:1080,width:1920,height:1080,dpr:1},
};
const display = native ? Object.keys(displays).find(id =>
  displays[id].x === window.__reachPanorama.viewportOffsetX) : params.get('display') || 'primary';
const mode = native?.mode ?? params.get('mode') ?? 'rectilinear';
const d = native ? { ...window.__reachPanorama.monitorBounds,
  dpr: window.__reachPanorama.devicePixelRatio } : displays[display];
if (native && (!display || d.width !== displays[display].width
  || d.height !== displays[display].height || d.dpr !== displays[display].dpr
  || window.__reachPanorama.viewportOffsetY !== displays[display].y
  || window.__reachPanorama.totalPanoramaWidth !== 8320
  || window.__reachPanorama.totalPanoramaHeight !== 2160))
  throw new Error('Native visual fixture requires the recorded Phase 2G monitor layout');
const sessionId = native?.sessionId ?? '11111111111111111111111111111111';
const view = native ? window.__reachPanorama : d ? {schema:1,sessionId,isPrimaryDisplay:display==='primary',
  monitorBounds:{x:d.x,y:d.y,width:d.width,height:d.height},
  virtualDesktopBounds:{x:0,y:0,width:8320,height:2160},
  viewportOffsetX:d.x,viewportOffsetY:d.y,viewportWidth:d.width,viewportHeight:d.height,
  totalPanoramaWidth:8320,totalPanoramaHeight:2160,devicePixelRatio:d.dpr} : null;
const postRect = () => native?.bloomMipMode === 'grid'
  ? alignedBloomRect(view, native.guardPhysicalPixels)
  : paddedDisplayRect(view, native.guardPhysicalPixels);
if(!native && view && params.has('invalid')) view.viewportWidth += 1;
let engine, fixture, error=null, disposed=false, cpuSubmission=null, edgeSamples=null;
let nativeState=null, nativeStateKey=null, renderReady=false, frameRevision=0;
let hdrSeam=null, hdrError=null;
let bloomProbe=null;
let forensicEvidence=null;
let motionHoleBody=null,motionHolePosition=null;
function readForensicStrip(renderer,target,area){
  const xs=[3838,3839,3840,3841], top=800,bottom=1219;
  const textureX=x=>(x+0.5-area.x)*target.width/area.width-0.5;
  const textureY=y=>(area.y+area.height-y-0.5)*target.height/area.height-0.5;
  const x0=Math.max(0,Math.floor(textureX(xs[0]))),
    x1=Math.min(target.width-1,Math.ceil(textureX(xs.at(-1))));
  const y0=Math.max(0,Math.floor(textureY(bottom))),
    y1=Math.min(target.height-1,Math.ceil(textureY(top)));
  const width=x1-x0+1,height=y1-y0+1;
  if(width<1||height<1)throw new Error('Forensic overlap is outside render target');
  const raw=new Uint16Array(width*height*4);
  renderer.readRenderTargetPixels(target,x0,y0,width,height,raw);
  const channel=(x,y,c)=>DataUtils.fromHalfFloat(raw[((y-y0)*width+x-x0)*4+c]);
  const rows=[];
  for(let y=top;y<=bottom;y++){
    const pixels=[];
    for(const x of xs){
      const sx=Math.max(0,Math.min(target.width-1,textureX(x)));
      const sy=Math.max(0,Math.min(target.height-1,textureY(y)));
      const ax=Math.floor(sx),bx=Math.min(target.width-1,ax+1),
        ay=Math.floor(sy),by=Math.min(target.height-1,ay+1);
      const fx=sx-ax,fy=sy-ay;
      pixels.push([0,1,2].map(c=>
        (channel(ax,ay,c)*(1-fx)+channel(bx,ay,c)*fx)*(1-fy)
        +(channel(ax,by,c)*(1-fx)+channel(bx,by,c)*fx)*fy));
    }
    rows.push(pixels);
  }
  return {target:[target.width,target.height],sampleX:xs,top,bottom,
    sourceReadback:[x0,y0,width,height],format:'half-float',
    sampling:'bilinear reconstruction at absolute virtual pixel centres',rows};
}
function readForensicBands(renderer,target,area){
  const bands=[[2560,3328],[3328,3840],[3840,4352],[4352,4608]];
  const result=[];
  const yMin=Math.max(800,area.y),yMax=Math.min(1220,area.y+area.height);
  for(const [start,end] of bands){
    const xMin=Math.max(start,area.x),xMax=Math.min(end,area.x+area.width);
    if(xMin>=xMax||yMin>=yMax){result.push({range:[start,end],covered:false});continue;}
    const x0=Math.max(0,Math.floor((xMin-area.x)*target.width/area.width));
    const x1=Math.min(target.width,Math.ceil((xMax-area.x)*target.width/area.width));
    const y0=Math.max(0,Math.floor((area.y+area.height-yMax)*target.height/area.height));
    const y1=Math.min(target.height,Math.ceil((area.y+area.height-yMin)*target.height/area.height));
    const raw=new Uint16Array((x1-x0)*(y1-y0)*4);
    renderer.readRenderTargetPixels(target,x0,y0,x1-x0,y1-y0,raw);
    let sum=0,count=0,peak=0;
    for(let i=0;i<raw.length;i+=4){
      const lum=.2126*DataUtils.fromHalfFloat(raw[i])
        +.7152*DataUtils.fromHalfFloat(raw[i+1])
        +.0722*DataUtils.fromHalfFloat(raw[i+2]);
      if(lum>1e-5)count++;
      sum+=lum;peak=Math.max(peak,lum);
    }
    result.push({range:[start,end],covered:true,targetRegion:[x0,y0,x1-x0,y1-y0],
      sumLuminance:sum,nonzero:count,peakLuminance:peak});
  }
  return result;
}
try {
  if (!native) {
    const scale=Number(params.get('scale')||0.25);
    const cssWidth=Math.round((d?.width??2560)*scale/(d?.dpr??1));
    const cssHeight=Math.round((d?.height??1440)*scale/(d?.dpr??1));
    Object.defineProperty(window,'innerWidth',{configurable:true,value:cssWidth});
    Object.defineProperty(window,'innerHeight',{configurable:true,value:cssHeight});
    Object.defineProperty(window,'devicePixelRatio',{configurable:true,value:d?.dpr??1});
  }
  if(!native && mode==='cylindrical' && !params.has('noBootstrap'))Object.defineProperty(window,'__reachDeveloperProjection',{
    configurable:true,value:Object.freeze({schema:1,mode:'cylindrical',sessionId})});
  const selected=readReachDeveloperProjection(view);
  engine=new Engine(document.querySelector('#scene'),selected==='cylindrical'?view:undefined,
    selected==='cylindrical' ? native?.guardPhysicalPixels : undefined,
    selected==='cylindrical' ? native?.bloomMipMode : 'native');
  if(selected==='rectilinear'&&view)engine.setPanorama(view);
  engine.setCompositionShift(view?1216:0);
  fixture=installReachMaterials(engine.scene);
  if((native && nativeCase.referenceAngle !== undefined) || (!native && params.has('reference'))){
    const theta=(native ? nativeCase.referenceAngle : -38)*Math.PI/180;
    const sphere=new Mesh(new SphereGeometry(5,32,24),new MeshBasicMaterial({color:0xffffff}));
    sphere.position.set(Math.sin(theta)*100,-4, -Math.cos(theta)*100);
    sphere.frustumCulled=false;engine.scene.add(sphere);
  }
  if(selected==='cylindrical'){
    fixture.galaxy.points.material.vertexShader=Shaders.galaxyCylindricalVert;
    fixture.galaxy.points.material.needsUpdate=true;
  }
  const yaw=(native ? native.frozenYawDegrees??nativeCase.yaw : Number(params.get('yaw')||0))*Math.PI/180;
  const roll=(native ? nativeCase.roll : Number(params.get('roll')||0))*Math.PI/180;
  engine.camera.position.set(0,0,0);
  engine.camera.quaternion.setFromAxisAngle(new Vector3(0,1,0),yaw)
    .multiply(new Quaternion().setFromAxisAngle(new Vector3(0,0,-1),roll));
  engine.camera.updateMatrixWorld();
  if((native && nativeCase.holeDistanceRadii !== undefined) || (!native && params.get('hole')==='1')){
    const theta=(native ? nativeCase.holeAngle : Number(params.get('holeAngle')??-38))*Math.PI/180;
    const body={radius:1,pole:new Vector3(.28,.92,.27).normalize(),data:{appearance:{kind:'blackhole',seed:43,
      disk:{inner:3,outer:14,temperature:9000,brightness:.55}}}};
    engine.blackHole.target(body,new Vector3(Math.sin(theta),0,-Math.cos(theta))
      .multiplyScalar(native ? nativeCase.holeDistanceRadii : Number(params.get('holeDistance')??240)),
      engine.camera.quaternion,engine.camera,engine.localVerticalFovRad,engine.height,0);
    if(native){motionHoleBody=body;motionHolePosition=new Vector3(Math.sin(theta),0,-Math.cos(theta))
      .multiplyScalar(nativeCase.holeDistanceRadii);}
  }
  if(selected==='cylindrical'){
    const post=native?.post ?? params.get('post');
    if(post==='raw'||post==='output')engine.bloom.enabled=false;
    if(post==='raw'||post==='bloom')engine.cylindrical.composer.passes.at(-1).enabled=false;
  } else if (native) {
    if(native.post==='raw'||native.post==='output')engine.bloom.enabled=false;
    if(native.post==='raw'||native.post==='bloom')engine.composer.passes.at(-1).enabled=false;
  }
  if (native) {
    nativeState={revision:NATIVE_FIXTURE_REVISION,id:native.fixtureId,post:native.post,
      cameraPosition:engine.camera.position.toArray(),cameraQuaternion:engine.camera.quaternion.toArray(),
      yawDegrees:native.frozenYawDegrees??nativeCase.yaw,
      rollDegrees:nativeCase.roll,compositionShift:1216,
      shaderTime:{materials:1234,blackHole:0},randomSeed:{stars:0x57a12,blackHole:43},
      bodies:fixture.views.map(({body})=>({id:body.id,radius:body.radius,
        position:body.position.toArray(),orientation:body.rotation.toArray(),
        pole:body.pole.toArray(),spinAngle:body.spinAngle})),
      galaxy:{angleDegrees:40,elevationDegrees:-12,distance:15,seed:1701,
        normal:[0,0,1],major:[1,0,0],axisRatio:0.2,arms:2,pitch:17},
      blackHole:nativeCase.holeDistanceRadii===undefined?null:{radius:1,
        distanceRadii:nativeCase.holeDistanceRadii,angleDegrees:nativeCase.holeAngle,
        position:new Vector3(Math.sin(nativeCase.holeAngle*Math.PI/180),0,
          -Math.cos(nativeCase.holeAngle*Math.PI/180)).multiplyScalar(nativeCase.holeDistanceRadii).toArray(),
        pole:new Vector3(.28,.92,.27).normalize().toArray(),
        disk:{inner:3,outer:14,temperature:9000,brightness:.55}},
      referenceAngle:nativeCase.referenceAngle??null};
    nativeStateKey=JSON.stringify(nativeState);
  }
  const forensicArea=native?.forensics && selected==='cylindrical' && display!=='right'
    ?postRect():null;
  const forensicTargets=forensicArea?new Map():null;
  const forensicBands=forensicArea?new Map():null;
  let originalQuadRender=null;
  if(forensicTargets){
    const bloom=engine.bloom, quad=bloom._fsQuad;
    originalQuadRender=quad.render;
    quad.render=function(renderer){
      originalQuadRender.call(this,renderer);
      const target=renderer.getRenderTarget();
      let name=target===bloom.renderTargetBright?'bright':null;
      for(let i=0;i<5;i++){
        if(target===bloom.renderTargetsHorizontal[i])name=forensicTargets.has(`horizontal${i}`)
          ?'composite':`horizontal${i}`;
        if(target===bloom.renderTargetsVertical[i])name=`vertical${i}`;
      }
      if(name){
        forensicTargets.set(name,readForensicStrip(renderer,target,forensicArea));
        if(name==='bright'||name==='vertical3')
          forensicBands.set(name,readForensicBands(renderer,target,forensicArea));
      }
    };
  }
  try{engine.render();}
  finally{if(originalQuadRender)engine.bloom._fsQuad.render=originalQuadRender;}
  if(native)engine.renderer.getContext().finish();
  renderReady=true;
  frameRevision=1;
  if(native?.forensics){
    if(!forensicArea){forensicEvidence={sessionId,fixtureId:native.fixtureId,
      stateKey:nativeStateKey,frameRevision,display,stages:{}};}
    else {
      const cyl=engine.cylindrical, originalTarget=engine.renderer.getRenderTarget();
      const originalMaterial=cyl.screenScene.children[0].material;
      const stages=Object.fromEntries(forensicTargets);
      stages.postOutput={...readForensicStrip(engine.renderer,cyl.composer.readBuffer,forensicArea),
        colourSpace:'OutputPass encoded; compare only within this stage'};
      const target=new WebGLRenderTarget(4,420,{type:HalfFloatType,depthBuffer:false});
      try{
        for(const [name,material] of [['unlensed',cyl.warpMaterial],['lensed',cyl.lensMaterial]]){
          const rectangle=material.uniforms.uDisplayRect.value.clone();
          try{
            material.uniforms.uDisplayRect.value.set(3838,800,4,420);
            cyl.screenScene.children[0].material=material;
            engine.renderer.setRenderTarget(target);
            engine.renderer.render(cyl.screenScene,cyl.screenCamera);
            stages[name]=readForensicStrip(engine.renderer,target,{x:3838,y:800,width:4,height:420});
          }finally{material.uniforms.uDisplayRect.value.copy(rectangle);}
        }
      }finally{
        cyl.screenScene.children[0].material=originalMaterial;
        engine.renderer.setRenderTarget(originalTarget);
        target.dispose();
      }
      forensicEvidence={sessionId,fixtureId:native.fixtureId,stateKey:nativeStateKey,
        frameRevision,display,area:forensicArea,sectorCenters:cyl.centers,
        focal:cyl.focal,compositionShift:cyl.shift,
        bandEnergy:Object.fromEntries(forensicBands),stages};
    }
  }
  if(native && selected==='cylindrical' && nativeCase.holeDistanceRadii!==undefined
    && (display==='left'||display==='primary')){
    const area=postRect();
    const bloom=engine.bloom;
    const sample=(target,absoluteX,absoluteY)=>{
      const px=Math.floor((absoluteX-area.x+0.5)*target.width/area.width);
      const py=Math.floor((area.y+area.height-absoluteY-0.5)*target.height/area.height);
      if(px<0||py<0||px>=target.width||py>=target.height)return null;
      const raw=target.texture.type===HalfFloatType?new Uint16Array(4):new Uint8Array(4);
      engine.renderer.readRenderTargetPixels(target,px,py,1,1,raw);
      return {pixel:[px,py],rgb:[0,1,2].map(i=>raw instanceof Uint16Array
        ?DataUtils.fromHalfFloat(raw[i]):raw[i]/255)};
    };
    bloomProbe={area,stages:{bright:bloom.renderTargetBright,
      blur0:bloom.renderTargetsVertical[0],blur1:bloom.renderTargetsVertical[1],
      blur2:bloom.renderTargetsVertical[2],blur3:bloom.renderTargetsVertical[3],
      blur4:bloom.renderTargetsVertical[4],composite:bloom.renderTargetsHorizontal[0]}};
    bloomProbe.stages=Object.fromEntries(Object.entries(bloomProbe.stages)
      .map(([name,target])=>[name,{size:[target.width,target.height],
        y1050:sample(target,3840,1050),y1200:sample(target,3840,1200)}]));
  }
  if(native && nativeCase.holeDistanceRadii !== undefined && display !== 'right'){
    try {
      const target=selected==='cylindrical'?engine.cylindrical.composer.readBuffer:engine.composer.readBuffer;
      const area=selected==='cylindrical'?postRect():
        {x:view.viewportOffsetX,y:view.viewportOffsetY,width:view.viewportWidth,height:view.viewportHeight};
      const xStart=display==='left'?3838:3840;
      const yTop=800,yBottom=1349,height=yBottom-yTop+1;
      const raw=target.texture.type===HalfFloatType?new Uint16Array(2*height*4):new Uint8Array(2*height*4);
      engine.renderer.readRenderTargetPixels(target,xStart-area.x,area.y+area.height-1-yBottom,2,height,raw);
      const rows=[];
      for(let row=0;row<height;row++){
        const pixels=[];
        for(let col=0;col<2;col++){
          const start=(row*2+col)*4;
          pixels.push([0,1,2].map(channel=>{
            const value=raw[start+channel];
            return raw instanceof Uint16Array?DataUtils.fromHalfFloat(value):value/255;
          }));
        }
        rows.push({y:yBottom-row,pixels});
      }
      hdrSeam={stage:native.post,format:raw instanceof Uint16Array?'half-float':'byte',
        target:[target.width,target.height],sourceX:[xStart,xStart+1],rows};
    } catch(sampleError) { hdrError=String(sampleError); }
  }
  if(params.has('edges')){
    const gl=engine.renderer.getContext(),w=engine.renderer.domElement.width,h=engine.renderer.domElement.height;
    edgeSamples=[];
    for(const absoluteY of [1050,1200,1500,2000]){
      const localY=Math.round((absoluteY-(d?.y??0))*h/(d?.height??1440));
      if(localY<0||localY>=h)continue;
      const row={absoluteY,left:[],right:[]};
      for(const [side,xs] of [['left',[0,1]],['right',[w-2,w-1]]]){
        for(const x of xs){const px=new Uint8Array(4);
          gl.readPixels(x,h-1-localY,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);
          row[side].push(Array.from(px.slice(0,3)));}
      }
      edgeSamples.push(row);
    }
  }
  if(params.has('measure')){
    for(let i=0;i<5;i++)engine.render();
    const values=[];
    for(let i=0;i<20;i++){const start=performance.now();engine.render();values.push(performance.now()-start);}
    values.sort((a,b)=>a-b);
    cpuSubmission={count:values.length,mean:values.reduce((a,b)=>a+b,0)/values.length,
      p95:values[Math.ceil(.95*values.length)-1],worst:values.at(-1)};
  }
  if(params.has('dispose')){engine.dispose();disposed=true;}
  if(params.has('reinit')){
    engine.dispose();
    engine=new Engine(document.querySelector('#scene'),selected==='cylindrical'?view:undefined);
    engine.setCompositionShift(1216);
    engine.render();
  }
  if(params.has('resizeMismatch')){
    Object.defineProperty(window,'innerWidth',{configurable:true,value:cssWidth+40});
    window.dispatchEvent(new Event('resize'));
  }
  if(params.has('contextLoss')){
    const extension=engine.renderer.getContext().getExtension('WEBGL_lose_context');
    if(!extension)throw new Error('WEBGL_lose_context unavailable');
    engine.renderer.domElement.addEventListener('webglcontextlost',()=>{
      try{engine.render();error='Context loss was not reported';}
      catch(e){error=e.code==='REACH_CYLINDRICAL_RENDER_FAILURE'?null:String(e);}
      document.querySelector('#status').textContent=JSON.stringify(window.__a1Status(),null,2);
    },{once:true});
    extension.loseContext();
  }
}catch(e){error=String(e?.stack||e);console.error(e);}
window.__a1Status=()=>({mode:engine?.projectionMode??null,display,contract:view,
  nativeFixture:native?{sessionId:native.sessionId,fixtureId:native.fixtureId,
    stateRevision:NATIVE_FIXTURE_REVISION,stateKey:nativeStateKey,state:nativeState,
    renderReady,frameRevision,post:native.post,
    guardPhysicalPixels:native.guardPhysicalPixels,
    bloomMipMode:native.bloomMipMode,
    hdrSeam,hdrError,bloomProbe}:null,
  selected:readReachDeveloperProjection(view),cylindrical:engine?.cylindricalStatus,
  cpuSubmission,
  edgeSamples,
  drawingBuffer:engine?[engine.renderer.domElement.width,engine.renderer.domElement.height]:null,
  galaxyShader:fixture?.galaxy.points.material.vertexShader===Shaders.galaxyCylindricalVert?'cylindrical':'rectilinear',
  disposed,error});
window.__a1Dispose=()=>{engine?.dispose();disposed=true;};
window.__a1Forensics=()=>{
  if(!native?.forensics||!renderReady||frameRevision!==1||!forensicEvidence)
    throw new Error('Forensic frame is unavailable');
  return forensicEvidence;
};
// R8 developer-only offscreen source-path parity probe. The ordinary frame is already complete.
window.__a1SourceProbe=async()=>{
  if(!(native?.sourceProbe||native?.negativeProbe)||!renderReady||frameRevision!==1||disposed
    ||native.frozenYawDegrees!==(native.negativeProbe?-6:6.815)
    ||native.guardPhysicalPixels!==512
    ||!['left','primary'].includes(display))throw new Error('R8 source probe unavailable');
  const cyl=engine.cylindrical,renderer=engine.renderer,gl=renderer.getContext();
  const material=cyl.lensMaterial,quad=cyl.screenScene.children[0];
  const region=native.negativeProbe?{x:3836,y:930,width:8,height:220}
    :{x:3838,y:970,width:4,height:100};
  const oldTarget=renderer.getRenderTarget(),oldMaterial=quad.material;
  const oldTone=renderer.toneMapping,oldAutoClear=renderer.autoClear;
  const oldRect=material.uniforms.uDisplayRect.value.clone();
  const oldSources=material.uniforms.uSources.value;
  const oldCenters=material.uniforms.uCenters.value;
  const oldCount=material.uniforms.uCount.value;
  const baselineCenters=[...cyl.centers];
  if(oldTarget!==null||gl.getParameter(gl.FRAMEBUFFER_BINDING)!==null
    ||gl.drawingBufferWidth!==d.width||gl.drawingBufferHeight!==d.height)
    throw new Error('R7 ordinary output is not the physical default framebuffer');
  const hash=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)))
    .map(x=>x.toString(16).padStart(2,'0')).join('').toUpperCase();
  const outputHash=async()=>{
    renderer.setRenderTarget(null);
    const bytes=new Uint8Array(d.width*d.height*4);
    gl.readPixels(0,0,d.width,d.height,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
    if(gl.getError()!==gl.NO_ERROR)throw new Error('R7 default-framebuffer readback failed');
    const x0=display==='left'?3836:3840;
    const localX=x0-view.viewportOffsetX;
    const localBottom=view.viewportOffsetY+d.height-(region.y+region.height);
    const seam=[];
    for(let y=region.y;y<region.y+region.height;y++){
      const row=[];
    for(let x=0;x<4;x++){
        const localY=y-view.viewportOffsetY;
        const at=((d.height-1-localY)*d.width+localX+x)*4;
        row.push(Array.from(bytes.slice(at,at+4)));
      }
      seam.push({y,pixels:row});
    }
    if(localX<0||localBottom<0||localX+4>d.width||localBottom+region.height>d.height
      ||!bytes.some(v=>v!==0))throw new Error('R7 ordinary output is empty or out of bounds');
    return {sha256:await hash(bytes.buffer),seam};
  };
  const read=(target)=>{
    const raw=new Uint16Array(region.width*region.height*4);
    renderer.readRenderTargetPixels(target,0,0,region.width,region.height,raw);
    if(gl.getError()!==gl.NO_ERROR)throw new Error('R7 half-float readback failed');
    const rows=[];
    for(let y=region.y;y<region.y+region.height;y++){
      const pixels=[];
      for(let x=region.x;x<region.x+region.width;x++){
        const at=((region.height-1-(y-region.y))*region.width+x-region.x)*4;
        pixels.push(Array.from(raw.slice(at,at+4),v=>DataUtils.fromHalfFloat(v)));
      }
      rows.push({y,pixels});
    }
    return {rows,rawHash:raw};
  };
  const sourceValidation=async source=>{
    const side=128,grid=4;
    const raw=new Uint16Array(grid*grid*side*side*4);
    let nonzeroRgb=0,nonzeroAlpha=0;
    for(let gy=0;gy<grid;gy++)for(let gx=0;gx<grid;gx++){
      const part=new Uint16Array(side*side*4);
      const x=Math.floor((gx+0.5)*source.width/grid-side/2);
      const y=Math.floor((gy+0.5)*source.height/grid-side/2);
      renderer.readRenderTargetPixels(source,x,y,side,side,part);
      if(gl.getError()!==gl.NO_ERROR)throw new Error('R7 source validation readback failed');
      raw.set(part,(gy*grid+gx)*part.length);
      for(let i=0;i<part.length;i+=4){
        if(part[i]||part[i+1]||part[i+2])nonzeroRgb++;
        if(part[i+3])nonzeroAlpha++;
      }
    }
    return {sampleGrid:[grid,grid,side,side],sampledPixels:grid*grid*side*side,
      nonzeroRgb,nonzeroAlpha,sha256:await hash(raw.buffer)};
  };
  const traceBackground=`
float traceHas=0.0; vec3 traceDir=vec3(0.0); float traceChosen=-1.0;
float traceCenter=0.0; vec2 traceUv=vec2(-1.0); float traceBranch=-1.0;
vec3 traceCube=vec3(0.0); vec3 traceWorld=vec3(0.0);
vec4 traceSector=vec4(0.0);
vec4 traceOutput(){
  if(uTraceMode<1.5)return vec4(traceDir,traceHas);
  if(uTraceMode<2.5)return vec4(traceChosen,traceCenter,traceUv);
  if(uTraceMode<3.5)return vec4(traceBranch,traceCube);
  if(uTraceMode<4.5)return vec4(traceWorld,traceHas);
  return traceSector;
}
vec3 background(vec3 v) {
  traceHas=1.0; traceDir=v;
  float theta=atan(v.x,-v.z);
  float vertical=v.y/max(length(v.xz),1e-5);
  int chosen=0;float best=100.0;
  for(int i=0;i<8;i++)if(i<uCount){
    float raw=theta-uCenters[i];
    float delta=abs(atan(sin(raw),cos(raw)));
    if(delta<best){best=delta;chosen=i;}
  }
  float delta=atan(sin(theta-uCenters[chosen]),cos(theta-uCenters[chosen]));
  vec2 uv=vec2(0.5+tan(delta)/(2.0*uTanHalfH),
               0.5+vertical/(cos(delta)*2.0*uTanHalfV));
  traceChosen=float(chosen);traceCenter=uCenters[chosen];traceUv=uv;
  traceBranch=abs(delta)>0.6108652382?1.0:
    uv.x<0.0||uv.x>1.0?2.0:uv.y<0.0||uv.y>1.0?3.0:0.0;
  traceCube=textureCube(uFallbackCube,normalize(uCameraRotation*v)).rgb;
  traceWorld=normalize(uCameraRotation*v);
  if(traceBranch<0.5)traceSector=sampleSource(chosen,uv);
  return lookupDirection(v,uCount,true);
}`;
  const trace=material.clone();
  const forcedCube=material.clone();
  forcedCube.fragmentShader=forcedCube.fragmentShader.replace(
    'vec3 background(vec3 v) { return lookupDirection(v, uCount, true); }',
    'vec3 background(vec3 v) { return fallbackBackground(v, vec3(0.0)); }');
  if(forcedCube.fragmentShader===material.fragmentShader)
    throw new Error('R8 cube shader did not match the accepted lens source');
  trace.uniforms.uTraceMode={value:1};
  trace.fragmentShader=trace.fragmentShader
    .replace('uniform float uBHEnabled;','uniform float uBHEnabled; uniform float uTraceMode;')
    .replace('vec3 d = rayDir(vUv);',
      'vec3 d = rayDir(vUv); if(uTraceMode>5.5){gl_FragColor=vec4(d,1.0); return;}')
    .replace('vec3 background(vec3 v) { return lookupDirection(v, uCount, true); }',traceBackground)
    .replace('gl_FragColor = vec4(background(weakSrc), 1.0);',
      'background(weakSrc); gl_FragColor = traceOutput();')
    .replace('gl_FragColor = vec4(col + trans * bg, 1.0);',
      'gl_FragColor = traceOutput();');
  if(!trace.fragmentShader.includes('traceHas=1.0')
    ||trace.fragmentShader.includes('vec4(background(weakSrc), 1.0)')
    ||trace.fragmentShader.includes('vec4(col + trans * bg, 1.0)'))
    throw new Error('R7 trace shader did not match the accepted lens source');
  const target=new WebGLRenderTarget(region.width,region.height,
    {format:RGBAFormat,type:HalfFloatType,depthBuffer:false});
  target.texture.colorSpace=LinearSRGBColorSpace;
  let extra=null;
  const records=[];
  let addedSource=null,afterHash=null,beforeHash=null,repeatHash=null;
  const started=performance.now();
  try{
    engine.render();
    beforeHash=await outputHash();
    engine.render();
    repeatHash=await outputHash();
    if(display===(native.negativeProbe?'primary':'left')){
      const source=cyl.targets[0];
      extra=new WebGLRenderTarget(source.width,source.height,{
        format:RGBAFormat,type:HalfFloatType,depthBuffer:true,stencilBuffer:false,
        samples:source.samples});
      extra.texture.colorSpace=LinearSRGBColorSpace;
      const sourceCamera=cyl.sectorCamera.clone();
      const missing=(native.negativeProbe?-107.994:42.006)*Math.PI/180;
      const all=cyl.centers;
      const exactMissing=native.negativeProbe?all[0]-50*Math.PI/180
        :all[all.length-1]+50*Math.PI/180;
      if(Math.abs(exactMissing-missing)>0.001)
        throw new Error('R8 sector centre differs from R7');
      sourceCamera.position.copy(engine.camera.position);
      sourceCamera.quaternion.copy(engine.camera.quaternion).multiply(
        new Quaternion().setFromAxisAngle(new Vector3(0,1,0),-exactMissing));
      sourceCamera.updateMatrixWorld();
      renderer.toneMapping=NoToneMapping;renderer.autoClear=true;
      renderer.setRenderTarget(extra);renderer.clear();
      renderer.render(engine.scene,sourceCamera);
      const drawCalls=renderer.info.render.calls;
      gl.finish();
      const sw=Math.min(64,extra.width),sh=Math.min(64,extra.height);
      const sourcePixels=new Uint16Array(sw*sh*4);
      renderer.readRenderTargetPixels(extra,Math.floor((extra.width-sw)/2),
        Math.floor((extra.height-sh)/2),sw,sh,sourcePixels);
      if(gl.getError()!==gl.NO_ERROR)throw new Error('R7 extra source render/readback failed');
      addedSource={centerRadians:exactMissing,centerDegrees:exactMissing*180/Math.PI,
        dimensions:[extra.width,extra.height],samples:extra.samples,
        depthBuffer:extra.depthBuffer,drawCalls,estimatedBytes:extra.width*extra.height*12,
        validationRegion:[sw,sh],nonzeroHalfValues:sourcePixels.filter(v=>v!==0).length,
        validationHash:await hash(sourcePixels.buffer),sampleGrid:await sourceValidation(extra)};
      renderer.toneMapping=oldTone;
    }
    const sectorTarget=display===(native.negativeProbe?'primary':'left')?extra
      :cyl.targets[native.negativeProbe?0:2];
    const sectorSource={centerRadians:extra?addedSource.centerRadians:
      baselineCenters[native.negativeProbe?0:2],
      dimensions:[sectorTarget.width,sectorTarget.height],samples:sectorTarget.samples,
      depthBuffer:sectorTarget.depthBuffer,
      projection:[...cyl.sectorCamera.projectionMatrix.elements],
      sampleGrid:await sourceValidation(sectorTarget)};
    const existingLeftSource=null;
    const modes=['normal','cube','sector'];
    for(const mode of modes){
      const sectorCenter=extra?addedSource.centerRadians:
        baselineCenters[native.negativeProbe?0:2];
      const sectorTexture=extra?extra.texture:
        cyl.targets[native.negativeProbe?0:2].texture;
      const centers=mode==='sector'?[sectorCenter]:baselineCenters;
      const textures=mode==='sector'?[sectorTexture]:cyl.targets.map(t=>t.texture);
      material.uniforms.uSources.value=Array.from({length:8},(_,i)=>textures[i]??textures[0]);
      material.uniforms.uCenters.value=Array.from({length:8},(_,i)=>centers[i]??0);
      material.uniforms.uCount.value=centers.length;
      material.uniforms.uDisplayRect.value.set(region.x,region.y,region.width,region.height);
      for(const [name,u] of Object.entries(material.uniforms))
        if(forcedCube.uniforms[name])forcedCube.uniforms[name].value=u.value;
      quad.material=mode==='cube'?forcedCube:material;renderer.setRenderTarget(target);
      renderer.render(cyl.screenScene,cyl.screenCamera);
      const rgb=read(target);const rgbHash=await hash(rgb.rawHash.buffer);
      const traced=[];
      for(let channel=1;channel<=(native.negativeProbe?6:5);channel++){
        for(const [name,u] of Object.entries(material.uniforms))
          if(trace.uniforms[name])trace.uniforms[name].value=u.value;
        trace.uniforms.uTraceMode.value=channel;
        quad.material=trace;renderer.setRenderTarget(target);
        renderer.render(cyl.screenScene,cyl.screenCamera);
        const sample=read(target);
        traced.push({channel,rows:sample.rows,rawHash:await hash(sample.rawHash.buffer)});
      }
      records.push({mode,sectorCentersRadians:centers,linearRgb:rgb.rows,
        linearRgbHash:rgbHash,traces:traced});
    }
    material.uniforms.uSources.value=oldSources;
    material.uniforms.uCenters.value=oldCenters;
    material.uniforms.uCount.value=oldCount;
    material.uniforms.uDisplayRect.value.copy(oldRect);
    quad.material=oldMaterial;renderer.toneMapping=oldTone;
    renderer.autoClear=oldAutoClear;renderer.setRenderTarget(oldTarget);
    engine.render();
    afterHash=await outputHash();
    return {schema:2,sessionId,fixtureId:native.fixtureId,stateKey:nativeStateKey,
      frameRevision,display,yawDegrees:native.frozenYawDegrees,
      region,coordinateConvention:'absolute virtual top-down pixel centres; same-coordinate A/B/left',
      traceChannels:{1:'deflected xyz and lookup-called flag',
        2:'selected index, centre radians, sector uv',
        3:'branch 0 sector 1 angle 2 uv-x 3 uv-y; fallback cube linear rgb',
        4:'cube lookup world xyz and lookup-called flag',
        5:'sector sampled linear rgba; zero when invalid',
        6:'original camera-space ray xyz'},
      baselineCenters,addedSource,sectorSource,existingLeftSource,ordinaryOutputBefore:beforeHash,
      ordinaryOutputRepeat:repeatHash,ordinaryOutputAfter:afterHash,
      ordinaryOutputMatch:beforeHash.sha256===afterHash.sha256,records,
      temporaryAllocationBytes:region.width*region.height*8+4*4*128*128*8+
        (extra?extra.width*extra.height*12:0),elapsedMs:performance.now()-started,
      contextLost:gl.isContextLost()};
  }finally{
    material.uniforms.uSources.value=oldSources;
    material.uniforms.uCenters.value=oldCenters;
    material.uniforms.uCount.value=oldCount;
    material.uniforms.uDisplayRect.value.copy(oldRect);
    quad.material=oldMaterial;renderer.toneMapping=oldTone;
    renderer.autoClear=oldAutoClear;renderer.setRenderTarget(oldTarget);
    trace.dispose();forcedCube.dispose();target.dispose();extra?.dispose();
  }
};
// R9 keeps the extra sector on the left renderer's ordinary source list.
// The primary renderer and the accepted lens shader are never patched.
let r9Target=null,r9LensTarget=null,r9Enabled=false;
const r9Cylinder=native?.sectorParity&&display==='left'?engine.cylindrical:null;
if(r9Cylinder){
  const ensure=r9Cylinder.ensureSectors.bind(r9Cylinder);
  r9Cylinder.ensureSectors=()=>{
    ensure();
    if(!r9Enabled)return;
    if(!r9Target){
      const source=r9Cylinder.targets[0];
      r9Target=new WebGLRenderTarget(source.width,source.height,{
        format:RGBAFormat,type:HalfFloatType,depthBuffer:true,stencilBuffer:false,
        samples:source.samples});
      r9Target.texture.colorSpace=LinearSRGBColorSpace;
    }
    if(!r9Cylinder.targets.includes(r9Target))r9Cylinder.targets.push(r9Target);
    const extraCenter=r9Cylinder.centers.at(-1)+50*Math.PI/180;
    if(Math.abs(extraCenter-42.0064175*Math.PI/180)>1e-5)
      throw new Error('R9 sector center differs from R8');
    r9Cylinder.centers.push(extraCenter);
  };
}
const r9Check=()=>{
  if(!(native?.sectorParity||native?.negativeProbe)||!renderReady||disposed
    ||(!native.sectorMotion&&frameRevision!==1)
    ||!['left','primary'].includes(display)
    ||native.frozenYawDegrees!==(native.negativeProbe?-6:6.815))
    throw new Error('R9 fixture is unavailable');
};
window.__a1R9Toggle=enabled=>{
  r9Check();
  if(typeof enabled!=='boolean'||r9LensTarget)throw new Error('R9 toggle state is invalid');
  if(display==='left'){
    r9Enabled=enabled;
    if(!enabled&&r9Target){
      const index=r9Cylinder.targets.indexOf(r9Target);
      if(index>=0)r9Cylinder.targets.splice(index,1);
      r9Target.dispose();r9Target=null;
    }
  }
  engine.render();engine.renderer.getContext().finish();
  return {display,enabled:display==='left'&&r9Enabled,
    centersRadians:[...engine.cylindrical.centers],
    targets:engine.cylindrical.targets.map(t=>[t.width,t.height,t.samples]),
    contextLost:engine.renderer.getContext().isContextLost()};
};
window.__a1R9Measure=()=>{
  r9Check();
  const renderer=engine.renderer,gl=renderer.getContext(),samples=[];
  const autoReset=renderer.info.autoReset;
  renderer.info.autoReset=false;
  let drawCalls=0;
  try{
    for(let i=0;i<8;i++){renderer.info.reset();engine.render();gl.finish();}
    for(let i=0;i<48;i++){
      renderer.info.reset();
      const start=performance.now();engine.render();gl.finish();
      samples.push(performance.now()-start);
      if(i===0)drawCalls=renderer.info.render.calls;
    }
  }finally{
    renderer.info.autoReset=autoReset;
  }
  return {display,enabled:display==='left'&&r9Enabled,samplesMs:samples,
    drawCalls,contextLost:gl.isContextLost()};
};
window.__a1R9LensBegin=()=>{
  r9Check();
  if(r9LensTarget)throw new Error('R9 lens capture is already active');
  const cyl=engine.cylindrical,renderer=engine.renderer;
  const size=cyl.composer.readBuffer;
  r9LensTarget=new WebGLRenderTarget(size.width,size.height,{
    format:RGBAFormat,type:HalfFloatType,depthBuffer:false});
  r9LensTarget.texture.colorSpace=LinearSRGBColorSpace;
  const old=renderer.getRenderTarget();
  try{
    renderer.setRenderTarget(r9LensTarget);
    renderer.render(cyl.screenScene,cyl.screenCamera);
    renderer.getContext().finish();
  }finally{renderer.setRenderTarget(old);}
  return {display,width:size.width,height:size.height,format:'RGBA16F',
    rect:cyl.lensMaterial.uniforms.uDisplayRect.value.toArray(),
    centersRadians:[...cyl.centers],enabled:display==='left'&&r9Enabled};
};
window.__a1R9LensChunk=(row,count)=>{
  r9Check();
  if(!r9LensTarget||!Number.isInteger(row)||!Number.isInteger(count)
    ||count<1||count>16||row<0||row+count>r9LensTarget.height)
    throw new Error('R9 lens chunk is invalid');
  const pixels=new Uint16Array(r9LensTarget.width*count*4);
  engine.renderer.readRenderTargetPixels(r9LensTarget,0,row,r9LensTarget.width,count,pixels);
  if(engine.renderer.getContext().getError()!==0)throw new Error('R9 lens readback failed');
  const bytes=new Uint8Array(pixels.buffer);
  let encoded='';
  for(let i=0;i<bytes.length;i+=8192)
    encoded+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return btoa(encoded);
};
window.__a1R9LensEnd=()=>{
  r9Check();r9LensTarget?.dispose();r9LensTarget=null;return true;
};
let r11Target=null,r11Enabled=false;
const r11Cylinder=native?.negativeProbe&&display==='primary'?engine.cylindrical:null;
if(r11Cylinder){
  const ensure=r11Cylinder.ensureSectors.bind(r11Cylinder);
  r11Cylinder.ensureSectors=()=>{
    ensure();
    if(!r11Enabled)return;
    if(!r11Target){
      const source=r11Cylinder.targets[0];
      r11Target=new WebGLRenderTarget(source.width,source.height,{
        format:RGBAFormat,type:HalfFloatType,depthBuffer:true,stencilBuffer:false,
        samples:source.samples});
      r11Target.texture.colorSpace=LinearSRGBColorSpace;
    }
    if(!r11Cylinder.targets.includes(r11Target))r11Cylinder.targets.unshift(r11Target);
    const extraCenter=r11Cylinder.centers[0]-50*Math.PI/180;
    if(Math.abs(extraCenter-(-107.993582484177)*Math.PI/180)>1e-5)
      throw new Error('R11 sector center differs from existing left source');
    r11Cylinder.centers.unshift(extraCenter);
  };
}
window.__a1R11Toggle=enabled=>{
  if(!native?.negativeProbe||!renderReady||disposed||frameRevision!==1
    ||!['left','primary'].includes(display)||typeof enabled!=='boolean'||r9LensTarget)
    throw new Error('R11 candidate toggle is unavailable');
  if(display==='primary'){
    r11Enabled=enabled;
    if(!enabled&&r11Target){
      const i=r11Cylinder.targets.indexOf(r11Target);
      if(i>=0)r11Cylinder.targets.splice(i,1);
      r11Target.dispose();r11Target=null;
    }
  }
  engine.render();engine.renderer.getContext().finish();
  return {display,enabled:display==='primary'&&r11Enabled,
    centersRadians:[...engine.cylindrical.centers],
    targetCount:engine.cylindrical.targets.length,
    contextLost:engine.renderer.getContext().isContextLost()};
};
let r12Base=null,r12Blend=null,r12Width=0;
window.__a1R12Policy=width=>{
  if(!native?.zeroTarget||!renderReady||disposed
    ||!['left','primary'].includes(display)||![0,64,128].includes(width))
    throw new Error('R12 policy is unavailable');
  const cyl=engine.cylindrical;
  if(display==='primary'){
    if(!r12Base)r12Base=cyl.lensMaterial;
    if(width>0&&!r12Blend){
      const from='vec3 background(vec3 v) { return lookupDirection(v, uCount, true); }';
      if(!r12Base.fragmentShader.includes(from))
        throw new Error('R12 lens shader contract changed');
      r12Blend=r12Base.clone();
      // ShaderMaterial.clone copies values; keep the live black-hole uniforms.
      r12Blend.uniforms={...r12Base.uniforms};
      r12Blend.uniforms.uR12JoinX={value:3840.0};
      r12Blend.uniforms.uR12Width={value:width};
      r12Blend.fragmentShader=r12Blend.fragmentShader
        .replace('uniform float uBHEnabled;',
          'uniform float uBHEnabled; uniform float uR12JoinX; uniform float uR12Width;')
        .replace(from,`vec3 background(vec3 v) {
  float x=uDisplayRect.x+vUv.x*uDisplayRect.z;
  float t=smoothstep(uR12JoinX,uR12JoinX+uR12Width,x);
  if(t<=0.0)return fallbackBackground(v,vec3(0.0));
  if(t>=1.0)return lookupDirection(v,uCount,true);
  return mix(fallbackBackground(v,vec3(0.0)),lookupDirection(v,uCount,true),t);
}`);
    }
    if(width>0){
      r12Blend.uniforms.uR12Width.value=width;
      cyl.lensMaterial=r12Blend;
    }else{
      cyl.lensMaterial=r12Base;
    }
  }
  r12Width=width;
  engine.render();engine.renderer.getContext().finish();
  const gl=engine.renderer.getContext();
  if(gl.isContextLost()||gl.getError()!==0)throw new Error('R12 rendering failed');
  return {display,width,active:display==='primary'&&width>0,
    centersRadians:[...cyl.centers],targetCount:cyl.targets.length,
    targets:cyl.targets.map(t=>[t.width,t.height,t.samples]),
    contextLost:gl.isContextLost()};
};
window.__a1R12Measure=()=>{
  if(!native?.zeroTarget||!renderReady||disposed
    ||!['left','primary'].includes(display))throw new Error('R12 measure is unavailable');
  const renderer=engine.renderer,gl=renderer.getContext(),samples=[];
  const autoReset=renderer.info.autoReset;
  renderer.info.autoReset=false;
  let drawCalls=0;
  try{
    for(let i=0;i<8;i++){renderer.info.reset();engine.render();gl.finish();}
    for(let i=0;i<48;i++){
      renderer.info.reset();
      const start=performance.now();engine.render();gl.finish();
      samples.push(performance.now()-start);
      if(i===0)drawCalls=renderer.info.render.calls;
    }
  }finally{renderer.info.autoReset=autoReset;}
  return {display,width:r12Width,drawCalls,samplesMs:samples,
    targetCount:engine.cylindrical.targets.length,
    textures:renderer.info.memory.textures,geometries:renderer.info.memory.geometries,
    contextLost:gl.isContextLost()};
};
window.__a1R10Yaw=yawDegrees=>{
  if(!(native?.sectorMotion||native?.negativeProbe||native?.zeroTarget)||!renderReady||disposed
    ||!Number.isFinite(yawDegrees)
    ||yawDegrees< -12||yawDegrees>12)throw new Error('Invalid R10 yaw');
  engine.camera.quaternion.setFromAxisAngle(new Vector3(0,1,0),yawDegrees*Math.PI/180);
  engine.camera.updateMatrixWorld();
  engine.blackHole.target(motionHoleBody,motionHolePosition,engine.camera.quaternion,
    engine.camera,engine.localVerticalFovRad,engine.height,0);
  nativeState.yawDegrees=yawDegrees;
  nativeState.cameraQuaternion=engine.camera.quaternion.toArray();
  nativeStateKey=JSON.stringify(nativeState);
  engine.render();engine.renderer.getContext().finish();frameRevision++;
  return {display,yawDegrees,stateKey:nativeStateKey,frameRevision,
    centersRadians:[...engine.cylindrical.centers],
    targetCount:engine.cylindrical.targets.length,
    contextLost:engine.renderer.getContext().isContextLost()};
};
window.__a1R10Trace=()=>{
  if(!(native?.sectorMotion||native?.negativeProbe)||!renderReady||disposed
    ||!['left','primary'].includes(display))throw new Error('R10 trace is unavailable');
  const cyl=engine.cylindrical,renderer=engine.renderer,gl=renderer.getContext();
  const base=cyl.lensMaterial,quad=cyl.screenScene.children[0];
  const oldMaterial=quad.material,oldTarget=renderer.getRenderTarget();
  const oldRect=base.uniforms.uDisplayRect.value.clone();
  const trace=base.clone();
  const body=`
vec3 background(vec3 v){
  float theta=atan(v.x,-v.z);
  float vertical=v.y/max(length(v.xz),1e-5);
  int chosen=0;float best=100.0;
  for(int i=0;i<8;i++)if(i<uCount){
    float delta=abs(atan(sin(theta-uCenters[i]),cos(theta-uCenters[i])));
    if(delta<best){best=delta;chosen=i;}
  }
  float delta=atan(sin(theta-uCenters[chosen]),cos(theta-uCenters[chosen]));
  vec2 uv=vec2(0.5+tan(delta)/(2.0*uTanHalfH),
    0.5+vertical/(cos(delta)*2.0*uTanHalfV));
  float branch=abs(delta)>0.6108652382?1.0:
    uv.x<0.0||uv.x>1.0?2.0:uv.y<0.0||uv.y>1.0?3.0:0.0;
  traceValue=uTraceMode<1.5?vec4(theta,vertical,float(chosen),1.0):
    vec4(float(chosen),uCenters[chosen],branch,uv.y);
  return vec3(0.0);
}`;
  trace.uniforms.uTraceMode={value:1};
  trace.fragmentShader=trace.fragmentShader
    .replace('uniform float uBHEnabled;',
      'uniform float uBHEnabled; uniform float uTraceMode; vec4 traceValue;')
    .replace('vec3 background(vec3 v) { return lookupDirection(v, uCount, true); }',body)
    .replace('gl_FragColor = vec4(background(weakSrc), 1.0);',
      'background(weakSrc); gl_FragColor = traceValue;')
    .replace('gl_FragColor = vec4(col + trans * bg, 1.0);',
      'gl_FragColor = traceValue;');
  if(!trace.fragmentShader.includes('traceValue=uTraceMode')
    ||trace.fragmentShader.includes('vec4(background(weakSrc), 1.0)')
    ||trace.fragmentShader.includes('vec4(col + trans * bg, 1.0)'))
    throw new Error('R10 trace shader contract changed');
  const region={x:3838,y:720,width:4,height:1440};
  const target=new WebGLRenderTarget(region.width,region.height,
    {format:RGBAFormat,type:HalfFloatType,depthBuffer:false});
  const sampled=new WebGLRenderTarget(64,64,
    {format:RGBAFormat,type:HalfFloatType,depthBuffer:false});
  const rows=[];
  try{
    for(const [mode,t,rect] of [[1,target,region],[2,target,region],
      [1,sampled,{x:oldRect.x,y:oldRect.y,width:oldRect.z,height:oldRect.w}]]){
      trace.uniforms.uTraceMode.value=mode;
      trace.uniforms.uDisplayRect.value.set(rect.x,rect.y,rect.width,rect.height);
      quad.material=trace;renderer.setRenderTarget(t);renderer.render(cyl.screenScene,cyl.screenCamera);
      const raw=new Uint16Array(t.width*t.height*4);
      renderer.readRenderTargetPixels(t,0,0,t.width,t.height,raw);
      if(gl.getError()!==gl.NO_ERROR)throw new Error('R10 trace readback failed');
      if(t===sampled){
        const angles=[];
        for(let i=0;i<raw.length;i+=4)if(DataUtils.fromHalfFloat(raw[i+3])>0.5)
          angles.push(DataUtils.fromHalfFloat(raw[i]));
        rows.push({sampleGrid:[64,64],count:angles.length,
          min:Math.min(...angles),max:Math.max(...angles)});
      }else{
        const pixels=[];
        for(let y=0;y<t.height;y++){
          const k=(t.height-1-y)*t.width*4;
          pixels.push([0,1,2,3].map(x=>[0,1,2,3].map(c=>
            DataUtils.fromHalfFloat(raw[k+x*4+c]))));
        }
        rows.push(pixels);
      }
    }
    return {display,yawDegrees:nativeState.yawDegrees,region,
      centersRadians:[...cyl.centers],rayRows:rows[0],choiceRows:rows[1],
      sampledEnvelope:rows[2],contextLost:gl.isContextLost()};
  }finally{
    trace.uniforms.uDisplayRect.value.copy(oldRect);
    quad.material=oldMaterial;renderer.setRenderTarget(oldTarget);
    trace.dispose();target.dispose();sampled.dispose();
  }
};
window.__a1RenderAgain=()=>{
  if(!native||!renderReady||disposed)throw new Error('Native fixture cannot render again');
  engine.render();frameRevision++;
  return frameRevision;
};
window.__a1MoveToYaw=yawDegrees=>{
  if(!native||native.fixtureId!=='hole-26-left'||!renderReady||disposed
    || !Number.isInteger(yawDegrees)||yawDegrees < -12||yawDegrees > 12)
    throw new Error('Invalid native motion step');
  engine.camera.quaternion.setFromAxisAngle(new Vector3(0,1,0),yawDegrees*Math.PI/180);
  engine.camera.updateMatrixWorld();
  engine.blackHole.target(motionHoleBody,motionHolePosition,engine.camera.quaternion,
    engine.camera,engine.localVerticalFovRad,engine.height,0);
  nativeState.yawDegrees=yawDegrees;
  nativeState.cameraQuaternion=engine.camera.quaternion.toArray();
  nativeStateKey=JSON.stringify(nativeState);
  engine.render();frameRevision++;
  return {sessionId:native.sessionId,fixtureId:native.fixtureId,yawDegrees,
    frameRevision,stateKey:nativeStateKey,mode:engine.projectionMode,error:null};
};
// B1 developer fixture only. Pixel rows are bottom-up RGBA8 from the final
// default framebuffer, immediately after the display render.
const b1={version:1,phase:'idle',frames:[],capacity:4,overflow:[],errors:[],
  callbacks:0,gaps:[],lastCallback:null,epochMs:null,capture:false,async:false,
  pending:[],free:[],buffers:[],peakPending:0,asyncSupport:null,disposed:false,
  intervalsMs:[]};
const b1Base64=bytes=>{
  let binary='';
  for(let i=0;i<bytes.length;i+=8192)
    binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return btoa(binary);
};
window.__b1Start=(epochMs,capture)=>{
  if(!native||native.fixtureId!=='hole-26-left'||native.post!=='final'
    ||native.bloomMipMode!=='native'||(native.mode==='cylindrical'&&native.guardPhysicalPixels!==512)
    ||b1.phase!=='idle'||!Number.isFinite(epochMs)||epochMs<Date.now()+300
    ||(typeof capture!=='boolean'&&capture!=='async'))throw new Error('Invalid B1 start');
  b1.phase='waiting';b1.epochMs=epochMs;b1.async=capture==='async';
  b1.capture=capture===true||b1.async;
  const gl=engine.renderer.getContext();
  b1.gl=gl;
  const crop=display==='left'?{x:d.width-192,y:800,width:192,height:550}
    :display==='primary'?{x:0,y:80,width:192,height:550}:null;
  if(b1.async){
    b1.asyncSupport={webgl2:typeof WebGL2RenderingContext!=='undefined'
      &&gl instanceof WebGL2RenderingContext,
      pixelPack:typeof gl.getBufferSubData==='function',
      fence:typeof gl.fenceSync==='function'&&typeof gl.clientWaitSync==='function'};
    if(!Object.values(b1.asyncSupport).every(Boolean))
      throw new Error('B1 asynchronous WebGL2 readback is unavailable');
    // The four-second 60 Hz sweep fits this fixed ring. The host drains it
    // after motion ends, so encoding cannot disturb the render callback.
    b1.capacity=256;
    if(crop){
      const bytes=crop.width*crop.height*4;
      for(let i=0;i<b1.capacity;i++){
        const buffer=gl.createBuffer();
        if(!buffer)throw new Error('B1 pixel-pack allocation failed');
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER,buffer);
        gl.bufferData(gl.PIXEL_PACK_BUFFER,bytes,gl.STREAM_READ);
        b1.buffers.push(buffer);b1.free.push(buffer);
      }
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);
      if(gl.getError()!==gl.NO_ERROR)throw new Error('B1 pixel-pack setup failed');
    }
  }
  const tick=t=>{
    if(b1.phase==='done'||b1.phase==='failed')return;
    const callbackMs=performance.timeOrigin+t;
    if(callbackMs<b1.epochMs){requestAnimationFrame(tick);return;}
    const id=++b1.callbacks;
    if(b1.lastCallback!==null){const dt=callbackMs-b1.lastCallback;
      b1.intervalsMs.push(dt);
      if(dt>50)b1.gaps.push({afterId:id-1,dtMs:dt});}
    b1.lastCallback=callbackMs;
    const virtualMs=Math.min(4000,Math.max(0,callbackMs-b1.epochMs));
    const intendedYaw=virtualMs<=2000?-10+virtualMs/100:30-virtualMs/100;
    let record={id,callbackMs,virtualMs,intendedYaw,actualYaw:null,
      renderStartMs:null,renderEndMs:null,readbackStartMs:null,readbackEndMs:null,
      crop,pixelFormat:null,bytes:null};
    try{
      engine.camera.quaternion.setFromAxisAngle(new Vector3(0,1,0),intendedYaw*Math.PI/180);
      engine.camera.updateMatrixWorld();
      engine.blackHole.target(motionHoleBody,motionHolePosition,engine.camera.quaternion,
        engine.camera,engine.localVerticalFovRad,engine.height,0);
      const forward=new Vector3(0,0,-1).applyQuaternion(engine.camera.quaternion);
      record.actualYaw=Math.atan2(-forward.x,-forward.z)*180/Math.PI;
      record.renderStartMs=performance.timeOrigin+performance.now();
      engine.render();frameRevision++;
      record.renderEndMs=performance.timeOrigin+performance.now();
      if(engine.renderer.getRenderTarget()!==null||gl.getParameter(gl.FRAMEBUFFER_BINDING)!==null
        ||gl.getParameter(gl.READ_FRAMEBUFFER_BINDING)!==null)
        throw new Error('B1 output is not the default framebuffer');
      if(gl.drawingBufferWidth!==d.width||gl.drawingBufferHeight!==d.height)
        throw new Error('B1 drawing buffer differs from physical display');
      if(b1.capture&&crop){
        if(crop.x<0||crop.y<0||crop.x+crop.width>d.width||crop.y+crop.height>d.height)
          throw new Error('B1 crop is outside physical display');
        record.pixelFormat='RGBA8 bottom-up';record.bytes=crop.width*crop.height*4;
        if(b1.async){
          const buffer=b1.free.pop();
          if(!buffer)b1.overflow.push(id);
          else{
            record.submitStartMs=performance.timeOrigin+performance.now();
            gl.bindBuffer(gl.PIXEL_PACK_BUFFER,buffer);
            try{gl.readPixels(crop.x,d.height-crop.y-crop.height,crop.width,crop.height,
              gl.RGBA,gl.UNSIGNED_BYTE,0);}
            finally{gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);}
            const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
            gl.flush();
            record.submitEndMs=performance.timeOrigin+performance.now();
            if(!fence||gl.getError()!==gl.NO_ERROR)throw new Error('B1 async submission failed');
            record.syncPolls=0;record.syncPollMs=0;
            b1.pending.push({record,buffer,fence});
            b1.peakPending=Math.max(b1.peakPending,b1.pending.length);
          }
        }else{
          const pixels=new Uint8Array(record.bytes);
          record.readbackStartMs=performance.timeOrigin+performance.now();
          gl.readPixels(crop.x,d.height-crop.y-crop.height,crop.width,crop.height,
            gl.RGBA,gl.UNSIGNED_BYTE,pixels);
          record.readbackEndMs=performance.timeOrigin+performance.now();
          if(gl.getError()!==gl.NO_ERROR)throw new Error('B1 readPixels failed');
          record.base64=b1Base64(pixels);
          record.encodeEndMs=performance.timeOrigin+performance.now();
        }
      }
      // The right display has no seam crop in this pilot. Keep its cadence
      // summary without competing with the two pixel streams for host transfer.
      if(display!=='right'&&!b1.async){
        if(b1.frames.length>=b1.capacity)b1.overflow.push(id);
        else b1.frames.push(record);
      }
    }catch(e){b1.errors.push({id,error:String(e)});b1.phase='failed';return;}
    if(virtualMs>=4000){b1.phase='done';return;}
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  return {version:b1.version,phase:b1.phase,epochMs:b1.epochMs,crop,
    captureMode:b1.async?'async':b1.capture?'capture':'baseline',
    asyncSupport:b1.asyncSupport};
};
window.__b1Drain=()=>{
  const gl=b1.gl;
  let frame=b1.frames.shift()??null;
  if(b1.async&&b1.pending.length){
    try{
      const head=b1.pending[0];
      const pollStart=performance.timeOrigin+performance.now();
      const result=gl.clientWaitSync(head.fence,0,0);
      const pollEnd=performance.timeOrigin+performance.now();
      head.record.syncPolls++;
      head.record.syncPollMs+=pollEnd-pollStart;
      if(result===gl.WAIT_FAILED)throw new Error('B1 GPU fence wait failed');
      if(result===gl.ALREADY_SIGNALED||result===gl.CONDITION_SATISFIED){
        b1.pending.shift();
        const pixels=new Uint8Array(head.record.bytes);
        head.record.transferStartMs=performance.timeOrigin+performance.now();
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER,head.buffer);
        try{gl.getBufferSubData(gl.PIXEL_PACK_BUFFER,0,pixels);}
        finally{gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);}
        head.record.transferEndMs=performance.timeOrigin+performance.now();
        gl.deleteSync(head.fence);b1.free.push(head.buffer);
        if(gl.getError()!==gl.NO_ERROR)throw new Error('B1 GPU buffer transfer failed');
        head.record.base64=b1Base64(pixels);
        head.record.encodeEndMs=performance.timeOrigin+performance.now();
        frame=head.record;
      }
    }catch(e){b1.errors.push({id:b1.pending[0]?.record.id??null,error:String(e)});
      b1.phase='failed';}
  }
  if(b1.async&&b1.phase==='done'&&!b1.pending.length&&!b1.disposed){
    for(const buffer of b1.buffers)gl.deleteBuffer(buffer);
    b1.free.length=0;b1.buffers.length=0;b1.disposed=true;
  }
  return {version:b1.version,phase:b1.phase,callbacks:b1.callbacks,
    queued:b1.async?b1.pending.length:b1.frames.length,capacity:b1.capacity,
    peakPending:b1.peakPending,asyncSupport:b1.asyncSupport,
    intervalsMs:b1.phase==='done'&&!(b1.async?b1.pending.length:b1.frames.length)
      ?b1.intervalsMs:null,
    overflow:b1.overflow,errors:b1.errors,gaps:b1.gaps,frame};
};
document.querySelector('#status').textContent=JSON.stringify(window.__a1Status(),null,2);
