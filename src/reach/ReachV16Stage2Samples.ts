import { Vector3 } from 'three';
import { LANDMARKS } from '../data/landmarks';
import { GalaxyModel, POPULATION_COLOR } from '../galaxy/GalaxyModel';
import type { Rng } from '../gen/SystemGenerator';
import { raDecToScene } from '../math/frames';
import type { ReachV16Stage2Encounter } from './ReachV16Stage2';
import { REACH_V13_STAGE4_LANDMARKS } from './ReachV13Stage4';
import { REACH_V16_LANDMARKS } from './ReachV16Stage1';
import { REACH_V16_STAGE2_LANDMARKS } from './ReachV16Stage2';
import { REACH_V16_STAGE3_LANDMARKS } from './ReachV16Stage3';

type Point = readonly [number, number, number];
type Append = (x:number,y:number,z:number,size:number,weight:number,
  red:number,green:number,blue:number,channel:number)=>void;
type Layer = (add:Append,rng:Rng,model?:GalaxyModel)=>void;
const tau=2*Math.PI;
const jitter=(rng:Rng)=>(rng.next()+rng.next()+rng.next()-1.5)*1.35;

function patch(add:Append,rng:Rng,center:Point,extent:Point,color:Point,count:number,
  weight:number,size:number,channel=-1):void {
  for(let i=0;i<count;i++) {
    add(center[0]+extent[0]*jitter(rng),center[1]+extent[1]*jitter(rng),center[2]+extent[2]*jitter(rng),
      size*rng.range(.65,1.36),weight*rng.range(.18,.94),...color,channel);
  }
}

// Bright nearby regions complement Reach's measured nebula/remnant anchors.
// Entries are approximate ICRS coordinates and heliocentric parsecs.
export const MILKY_WAY_EXTRA_NEBULAE = [
  ['Rosette',98.05,4.95,1500],['North America',314.65,44.32,800],
  ['Heart',38.17,61.45,2100],['Soul',43.63,60.4,2000],['Veil',312.75,30.7,735],
  ['NGC 3603',168.79,-61.26,7000],['W43',281.8,-1.9,5500],
  ['W51',290.82,14.51,5400],['W49A',287.57,9.10,11000],
  ['RCW 49',156.03,-57.76,4200],['Trifid',270.62,-23.03,1250],
  ['Cygnus X',309.16,41.1,1400],
] as const;
const milkyWayCompactIds = new Set(['l-wd1', 'l-v13-boomerang', 'l-v16-guitar-nebula',
  'l-v16-red-rectangle', 'l-v16-mira', 'l-v16-r-aquarii',
  'l-v16-spaghetti', 'l-v16-fleming1', 'l-v16-sn1006']);
export const MILKY_WAY_REACH_NEBULAE = [
  ...LANDMARKS, ...REACH_V13_STAGE4_LANDMARKS, ...REACH_V16_LANDMARKS,
  ...REACH_V16_STAGE2_LANDMARKS, ...REACH_V16_STAGE3_LANDMARKS,
].filter(l => l.galaxy === null && l.distancePc !== undefined && l.distancePc < 12_000
  && ((l.kind === 'nebula' || l.kind === 'remnant') && l.radiusPc < 100 || milkyWayCompactIds.has(l.id)));

function milkyWay(add:Append,rng:Rng,model?:GalaxyModel):void {
  if(!model) throw new Error('Milky Way preview requires the existing galaxy model');
  const local=new Vector3();
  const radius=model.radius;
  const pitch=Math.tan(model.p.pitchDeg*Math.PI/180);
  const armCount=model.p.arms;
  const barAngle=.49;
  const spiralOrigin=model.barLength/radius;
  const arm=(r:number, i:number)=>barAngle+Math.log(r/spiralOrigin)/pitch+i*tau/armCount
    +.095*Math.sin(13*r+i)+.09*Math.sin(5*r+2*i);
  for(let i=0;i<55500;i++) {
    const pop=model.sample(rng,local);
    const r=Math.hypot(local.x,local.z)/radius;
    if(r>1.08) continue;
    const theta=Math.atan2(local.z,local.x)+barAngle;
    let dust=1;
    if(r>.27 && pop!=='bulge') {
      const phased=theta-arm(Math.max(r,spiralOrigin),0)-.22-.034*Math.sin(r*33);
      const phase=phased*armCount;
      const lane=Math.exp(-((1-Math.cos(phase))/.10));
      dust=1-.84*lane;
    }
    const color=POPULATION_COLOR[pop].map((channel, i) => channel * .62 + [.91,.85,.76][i] * .38);
    const height=local.y/radius;
    const fade=Math.max(0,1-(r/1.10)**4);
    add(r*Math.cos(theta),height,r*Math.sin(theta),rng.range(.006,.015),
      (pop==='bulge'?.19:pop==='arm'?.17:pop==='hii'?.15:.108)*rng.range(.11,.85)*dust*fade,
      color[0],color[1],color[2],-1);
  }
  // Older interarm stars give the arms a continuous disc to sit in.
  for (let i=0;i<21500;i++) {
    const r=Math.sqrt(rng.next())*1.02;
    const theta=rng.range(0,tau);
    const wave=theta-arm(Math.max(r,spiralOrigin),i%armCount)-.18;
    const lane=Math.exp(-13*(1-Math.cos(wave*armCount)));
    const envelope=Math.exp(-1.7*r)*Math.max(0,1-r**5)*(1-.65*lane);
    const height=(.023+.024*r)*jitter(rng)+.052*Math.max(0,r-.65)*Math.sin(theta);
    add(r*Math.cos(theta),height,r*Math.sin(theta),rng.range(.007,.016),
      envelope*rng.range(.040,.21),.90,.82,.73,-1);
  }
  // Broad warm bar shares the same tilt as the arm system.
  for(let i=0;i<5100;i++) {
    const along=.34*jitter(rng), cross=.061*jitter(rng);
    add(along*Math.cos(barAngle)-cross*Math.sin(barAngle),.049*jitter(rng),
      along*Math.sin(barAngle)+cross*Math.cos(barAngle),rng.range(.010,.022),
      rng.range(.028,.16),1,.71,.42,-1);
  }
  // Narrow, irregular stellar ridges border darker inter-arm lanes.
  for(let i=0;i<armCount;i++) {
    const major=i%2===0;
    for(let j=0;j<(major?3700:2450);j++) {
      const r=rng.range(spiralOrigin,.99);
      const spread=.14+.20*r+.09*Math.sin(17*r+i)**2;
      const theta=arm(r,i)+spread*jitter(rng)+.052*Math.sin(48*r+i);
      const gain=(1-r**3)*(.46+.54*Math.sin(10*r+i+Math.sin(16*r))**2);
      add(r*Math.cos(theta),.017*jitter(rng)+.065*Math.max(0,r-.65)*Math.sin(theta),
        r*Math.sin(theta),rng.range(.008,.017),rng.range(.031,.22)*gain,
        .72,.80,.92,-1);
    }
    for(let j=0;j<(major?16:11);j++) {
      const r=rng.range(.38,.96), theta=arm(r,i)+.16*jitter(rng);
      const size=rng.range(.015,.026);
      const color:Point=[.86,.63,.61];
      patch(add,rng,[r*Math.cos(theta),.013*jitter(rng),r*Math.sin(theta)],
        [size,.009,size*.8],color,43,rng.range(.054,.10),.009);
    }
  }
  for(let i=0;i<2200;i++) {
    const a=rng.range(0,tau), v=rng.range(-1,1), r=.28+.77*rng.next()**1.7;
    add(r*Math.sqrt(1-v*v)*Math.cos(a),.50*r*v,r*Math.sqrt(1-v*v)*Math.sin(a),
      rng.range(.004,.008),rng.range(.010,.040)*(1-r*.55),.85,.77,.68,-1);
  }
  const region=(ra:number,dec:number,parsecs:number,size:number,luma:number)=>{
    const p=model.toLocal(raDecToScene(ra,dec).multiplyScalar(parsecs)).divideScalar(radius);
    const c:Point=[p.x,p.y,p.z];
    // Broad complexes blend into the disc. Compact objects retain only a faint contribution.
    patch(add,rng,c,[size*1.30,size*.27,size*.80],[.88,.69,.65],67,luma,.008);
    patch(add,rng,[p.x+size*.33,p.y,p.z-size*.23],[size*.70,size*.18,size*.50],
      [.78,.79,.88],25,luma*.66,.007);
  };
  MILKY_WAY_REACH_NEBULAE.forEach(l=>region(l.ra,l.dec,l.distancePc!,
    Math.min(.017,.0035+.0016*Math.sqrt(l.radiusPc)),l.radiusPc < 2 ? .025 : .063));
  MILKY_WAY_EXTRA_NEBULAE.forEach(([,ra,dec,d])=>region(ra,dec,d,.012,.062));
}

// Fudamoto et al. Table 1 subset. Offsets are microdegrees from
// (39.970700, -1.584950). Epoch 0 is 2022 and epoch 1 is 2023.
const dragonEpochSites = [
  [-1283,204,0,28.6],[-1231,212,0,27.6],[-758,64,0,28.3],[-606,-83,0,28.6],
  [-564,15,0,28.2],[-326,-59,0,27.9],[-300,-144,0,27.5],[-232,-324,0,28.3],
  [379,63,0,28.4],[1068,-13,0,28.5],[1252,114,0,27.3],[1345,161,0,27.4],
  [1463,115,0,27.5],[1548,243,0,27.3],[-1579,350,1,28.6],[-1244,146,1,28.5],
  [-626,29,1,27.2],[-509,-122,1,28.6],[-338,-148,1,28.1],[-264,-297,1,28.1],
  [-122,-237,1,28.7],[-81,-201,1,27.7],[737,113,1,28.4],[1271,89,1,28.6],
  [1312,151,1,27.5],[1469,165,1,28.1],
] as const;

function dragon(add:Append,rng:Rng):void {
  // The north-up, east-left tangent plane is fixed. The faint backbone
  // follows control points fitted by eye to the image and Table 1 footprint.
  const spine = [[-1.75,.78],[-1.42,.65],[-1.00,.52],[-.58,.58],[-.15,.38],
    [.18,.20],[.43,.26],[.72,.42],[1.12,.62],[1.55,.73],[1.78,.90]] as const;
  const track=(t:number, branch:boolean):Point=>{
    const at=t*(spine.length-1);
    const index=Math.min(spine.length-2,Math.floor(at));
    const blend=at-index;
    const left=spine[index], right=spine[index+1];
    return [left[0]+(right[0]-left[0])*blend,
      left[1]+(right[1]-left[1])*blend+(branch?.15*Math.sin(Math.PI*t):0),0];
  };
  for(let i=0;i<10600;i++) {
    const branch=rng.next()<.19;
    const t=branch?rng.range(.35,.80):rng.next();
    const [x,y]=track(t,branch);
    const width=(branch?.030:.063)*(1.1-.27*t);
    const ridges=.53+.47*Math.cos(23*t+2*Math.sin(7*t))**2;
    add(x+.044*jitter(rng),y+width*jitter(rng),0,rng.range(.011,.025),
      rng.range(.033,.24)*ridges*(branch?.69:1),.58+.37*(1-t),.57+.17*t,.84+.15*t,-1);
  }
  const tangentScale=.00104;
  const cosDec=Math.cos(1.58495*Math.PI/180);
  for(const [east,north,epoch,mag] of dragonEpochSites) {
    const color:Point=mag<27.8?[1,.75,.59]:[.84,.89,1];
    const gain=.13+.12*Math.min(1,(28.8-mag)/1.6);
    patch(add,rng,[-east*tangentScale*cosDec,.55+north*tangentScale,0],
      [.013,.011,0],color,22,gain,.018,epoch);
  }
  for(const [c,r,color] of [
    [[-.86,-.53,-.10],.25,[.85,.64,.44]],
    [[.68,-.48,-.11],.33,[.92,.74,.56]],
    [[1.48,.32,-.11],.12,[.85,.64,.51]],
    [[-.31,1.27,-.10],.14,[.80,.63,.45]],
  ] as const) patch(add,rng,c,[r,r*.61,r*.40],color,440,.082,.018);
}

function penguin(add:Append,rng:Rng):void {
  const spine=(t:number):Point=>[
    -.70+2.18*t-.22*Math.sin(Math.PI*t),
    .64+.47*Math.sin(Math.PI*t*.93)-1.22*t**4,
    .06-.24*t+.15*Math.sin(Math.PI*t),
  ];
  for(let i=0;i<12300;i++) {
    const t=rng.next();
    const [x,y,z]=spine(t);
    const wide=.10+.32*Math.sin(Math.PI*t)**1.7;
    const cross=jitter(rng);
    const dust=.20+.18*Math.sin(17*t)-.24*Math.sin(6*t);
    const gap=Math.exp(-((cross-dust)**2)/.017);
    const luminosity=(1-.82*gap)*(.78-.39*t)*(.74+.26*Math.sin(22*t)**2);
    add(x+.12*jitter(rng),y+wide*cross,z+.23*jitter(rng),rng.range(.011,.027),
      rng.range(.032,.31)*luminosity,.55+.31*(1-t),.62,.91,-1);
  }
  for(let i=0;i<3300;i++) {
    const t=rng.range(.10,.96);
    const [x,y,z]=spine(t);
    const rim=(.035+.20*Math.sin(Math.PI*t))*(1+.25*Math.sin(13*t));
    add(x+.043*jitter(rng),y+rim+.050*jitter(rng),z+.06+.065*jitter(rng),
      rng.range(.010,.023),rng.range(.040,.28)*(.64+.36*Math.cos(24*t)**2),.81,.73,.95,-1);
  }
  const nucleus=spine(.26);
  patch(add,rng,nucleus,[.10,.085,.11],[1,.73,.47],1020,.25,.021);
  patch(add,rng,[-.96,-.45,-.10],[.31,.23,.20],[1,.76,.54],3500,.23,.020);
  patch(add,rng,[-.96,-.45,-.10],[.092,.076,.071],[1,.81,.62],540,.27,.023);
  // A very faint infrared envelope is separated from the optical dust spine.
  for(let i=0;i<1700;i++) {
    const t=rng.next(), a=Math.PI*(.15+1.1*t);
    add(.73*Math.cos(a)-.35+.17*jitter(rng),.52*Math.sin(a)-.29+.11*jitter(rng),
      -.42+.15*jitter(rng),rng.range(.018,.032),rng.range(.008,.049),.35,.50,.73,-1);
  }
}

function remnant(add:Append,rng:Rng):void {
  for(const [radius,count,color,amplitude] of [
    [1.05,6300,[.97,.39,.45],.30],[.86,4700,[.59,.37,.96],.18],
    [.62,4030,[.35,.67,.98],.19],
  ] as const) {
    for(let i=0;i<count;i++) {
      const a=rng.range(0,tau);
      const v=rng.next()<.69 ? .37*jitter(rng) : rng.range(-1,1);
      const lateral=Math.sqrt(1-v*v);
      const structured=1+.024*Math.sin(8*a)+.029*Math.sin(17*a+.6*radius);
      const r=radius*structured+.016*jitter(rng);
      const limb=.32+.68*(1-Math.abs(v))**4;
      const mask=.44+.56*Math.sin(4*a+radius+.38*Math.sin(11*a))**2;
      add(r*lateral*Math.cos(a),r*lateral*.91*Math.sin(a),r*v,
        rng.range(.010,.027),rng.range(.039,amplitude)*limb*mask*1.33,color[0],color[1],color[2],-1);
    }
  }
}

function aquarii(add:Append,rng:Rng):void {
  patch(add,rng,[-.04,.13,.12],[.028,.026,.04],[1,.82,.64],140,.31,.026);
  patch(add,rng,[-.04,.13,.04],[.11,.16,.12],[.88,.46,.38],1000,.11,.025);
  const jet=(t:number, north:boolean):Point=> north
    ? [-.04+.92*t+.39*Math.sin(5.7*t)*t,.13+1.12*t-.16*Math.sin(9.5*t)*t,.32*t+.26*Math.sin(5*t)*t]
    : [-.04-.98*t+.44*Math.sin(4.15*t)*t,.13-.95*t-.19*Math.sin(5.4*t)*t,-.43*t+.19*Math.sin(7*t)*t];
  for(const north of [true,false]) {
    for(let i=0;i<(north?5700:3650);i++) {
      const t=rng.next();
      const [x,y,z]=jet(t,north);
      const w=(.046+.14*t)*(.69+.31*Math.cos(13*t+.4));
      const force=(1-.61*t)*(.41+.59*Math.cos(17*t+1.1*Math.sin(8*t))**2);
      add(x+w*jitter(rng),y+w*jitter(rng),z+w*jitter(rng),rng.range(.012,.033),
        rng.range(.031,.27)*force,north?.52:.79,north?.71:.47,north?.96:.53,-1);
    }
    for(const t of north?[.26,.44,.59,.78,.90]:[.22,.51,.74]) {
      patch(add,rng,jet(t,north),[.055,.048,.050],north?[.72,.85,1]:[.97,.69,.49],
        140,.18*(1-.40*t),.018);
    }
  }
  for(let i=0;i<2700;i++) {
    const t=rng.next(), a=rng.range(0,tau);
    const r=.43+.52*t;
    add(r*Math.cos(a)*(.70+.31*Math.sin(5*a)),r*.76*Math.sin(a)-.18+.09*jitter(rng),
      r*.29*Math.sin(2*a),rng.range(.019,.040),rng.range(.008,.072)*(1-.62*t),.79,.29,.37,-1);
  }
}

function stream(add:Append,rng:Rng):void {
  for(const [branch,count,weight] of [[0,7200,.20],[1,5900,.21],[2,3100,.13]] as const) {
    for(let i=0;i<count;i++) {
      const t=branch===2?rng.range(.34,.96):rng.next();
      const separation=branch===0?0:branch===1?.17+.27*t:-.25*(t-.34);
      const x=-1.82+3.50*t;
      const y=.07+.38*Math.sin(3.5*t-.34)+separation+.055*Math.sin(15*t+branch);
      const clump=.38+.62*Math.cos(16*t+.8*Math.sin(17*t+branch))**2;
      const w=.058+.13*t;
      add(x+.069*jitter(rng),y+w*jitter(rng),-.28+.15*Math.sin(4.3*t+branch)+w*jitter(rng),
        rng.range(.016,.037),rng.range(.035,weight)*clump*(1-.38*t),
        .25+.11*(1-t),branch===1?.74:.63,branch===1?.83:.94,-1);
    }
  }
  for(let i=0;i<3300;i++) {
    const t=rng.next();
    add(-1.88+3.52*t+.16*jitter(rng),.10+.39*Math.sin(3.5*t-.34)+.44*jitter(rng),
      -.36+.32*jitter(rng),rng.range(.023,.044),rng.range(.010,.045),.19,.48,.65,-1);
  }
}

export const reachV16Stage2Samples:Record<ReachV16Stage2Encounter,Layer>={
  'milky-way-exterior':milkyWay,'dragon-arc':dragon,'penguin-egg':penguin,
  snr0509:remnant,'r-aquarii':aquarii,'magellanic-stream':stream,
};
