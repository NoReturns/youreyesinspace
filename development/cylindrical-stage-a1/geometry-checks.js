import { Quaternion, Vector3 } from 'three';
import { cylinderFocal, paddedDisplayRect, projectCylindricalDirection,
  sectorCenters, displaySectorCenters } from '../../src/reach/CylindricalGeometry.ts';

const desktop={x:0,y:0,width:8320,height:2160};
const specs=[['left',0,0,3840,2160,1.5],['primary',3840,720,2560,1440,1],['right',6400,1080,1920,1080,1]];
const views=Object.fromEntries(specs.map(([id,x,y,width,height,dpr])=>[id,{schema:1,
  sessionId:'11111111111111111111111111111111',isPrimaryDisplay:id==='primary',
  monitorBounds:{x,y,width,height},virtualDesktopBounds:desktop,
  viewportOffsetX:x,viewportOffsetY:y,viewportWidth:width,viewportHeight:height,
  totalPanoramaWidth:8320,totalPanoramaHeight:2160,devicePixelRatio:dpr}]));
const focal=cylinderFocal(2160),shift=1216,pose=new Quaternion();
function direction(x,y){const a=(x-4160-shift)/focal,v=(1080-y)/focal;
  return new Vector3(Math.sin(a),v,-Math.cos(a)).normalize();}
function sphereRatio(x,y,angle=.5*Math.PI/180){
  const d=direction(x,y), tangentX=new Vector3(d.z,0,-d.x).normalize();
  const tangentY=new Vector3().crossVectors(tangentX,d).normalize();
  const points=[];
  for(let i=0;i<720;i++){
    const p=i*2*Math.PI/720;
    const ray=d.clone().multiplyScalar(Math.cos(angle))
      .addScaledVector(tangentX,Math.sin(angle)*Math.cos(p))
      .addScaledVector(tangentY,Math.sin(angle)*Math.sin(p));
    points.push(projectCylindricalDirection(ray,pose,views.left,shift,focal));
  }
  const xs=points.map(p=>p.x),ys=points.map(p=>p.y);
  return (Math.max(...xs)-Math.min(...xs))/(Math.max(...ys)-Math.min(...ys));
}
const centers=sectorCenters(8320,focal,shift);
const sectors=Object.fromEntries(Object.entries(views).map(([id,view])=>[id,
  displaySectorCenters(centers,{...view,...(()=>{const p=paddedDisplayRect(view);return {
    viewportOffsetX:p.x,viewportOffsetY:p.y,viewportWidth:p.width,viewportHeight:p.height};})()},focal,shift).length]));
const seamSamples=[3840,6400].flatMap(x=>[1080,1500,2000].map(y=>{
  const left=x===3840?views.left:views.primary,right=x===3840?views.primary:views.right;
  const ray=direction(x,y),a=projectCylindricalDirection(ray,pose,left,shift,focal);
  const b=projectCylindricalDirection(ray,pose,right,shift,focal);
  return {x,y,absoluteDisplacement:Math.hypot(a.x+left.viewportOffsetX-b.x-right.viewportOffsetX,
    a.y+left.viewportOffsetY-b.y-right.viewportOffsetY)};
}));
const result={focal,coverageDeg:8320/focal*180/Math.PI,sectors,
  sphereRatios:{leftOuter:sphereRatio(200,1080),leftCentre:sphereRatio(1920,1080),
    leftElevated:sphereRatio(1920,600),primaryCentre:sphereRatio(5120,1440)},
  seamSamples,guards:Object.fromEntries(Object.entries(views).map(([id,v])=>[id,paddedDisplayRect(v)]))};
document.querySelector('#results').textContent=JSON.stringify(result,null,2);
