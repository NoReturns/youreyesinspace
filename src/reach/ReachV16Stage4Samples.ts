import { CatmullRomCurve3, Vector3 } from 'three';
import type { Rng } from '../gen/SystemGenerator';
import type { ReachV16Stage4Encounter } from './ReachV16Stage4';

type Vec = readonly [number, number, number];
type Append = (x: number, y: number, z: number, size: number, gain: number,
  red: number, green: number, blue: number, channel: number) => void;
type Layer = (add: Append, rng: Rng) => void;
const turn = Math.PI * 2;
const warm = [1, .77, .53] as const;
const cool = [.67, .79, 1] as const;
const hydrogen = [1, .38, .34] as const;
const scatter = (rng: Rng) => (rng.next() + rng.next() + rng.next() - 1.5) * 1.85;

// Smooth projected light and radio emissivity, sampled from an elliptical Gaussian.
function light(add: Append, rng: Rng, center: Vec, sigma: Vec, angle: number, color: Vec,
  count: number, gain: number, size: number, channel = -1): void {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  for (let i = 0; i < count; i++) {
    const r = Math.sqrt(-2 * Math.log(Math.max(.0005, rng.next())));
    const azimuth = turn * rng.next();
    const x = sigma[0] * r * Math.cos(azimuth);
    const y = sigma[1] * r * Math.sin(azimuth);
    add(center[0] + c*x - s*y, center[1] + s*x + c*y, center[2] + sigma[2]*scatter(rng),
      size * rng.range(.73, 1.28), gain * rng.range(.52, 1), ...color, channel);
  }
}

function filament(add: Append, rng: Rng, path: readonly Vec[], color: Vec,
  count: number, width: number, gain: number, index: number): void {
  const curve = new CatmullRomCurve3(path.map(([x, y, z]) => new Vector3(x, y, z)));
  const p = new Vector3();
  for (let i = 0; i < count; i++) {
    const t = rng.next();
    if (Math.sin(33*t + index) > .83 && rng.next() < .68) continue;
    curve.getPoint(t, p);
    const spread = width * (.58 + .68*Math.sin(8*t + index)**2);
    const knots = .23 + .77*Math.sin(13*t + index*.72)**2;
    const ripple = spread * Math.sin(57*t + index);
    add(p.x + spread*scatter(rng), p.y + ripple + spread*scatter(rng), p.z + spread*scatter(rng),
      rng.range(.012, .029), gain*knots*rng.range(.48, 1), ...color, -1);
  }
}

function zigzag(add: Append, rng: Rng): void {
  // Mean HST F475W/F814W coordinates in arcseconds, east to the left.
  const images = [
    [-.4297, 1.7117, 1], [1.5023, 1.6739, .82], [-2.0028, -.0489, .87],
    [.9674, -1.5101, .48], [-2.5349, -1.2920, .37], [1.5733, -.1824, .19],
  ];
  for (const [east, north, brightness] of images) {
    add(-east*.43, north*.43, 0, .039 + .050*Math.sqrt(brightness), brightness, 1, .94, .88, -1);
    add(-east*.43, north*.43, 0, .15, .10*brightness, .56, .70, 1, -1);
  }
  // The inner curved patch near F and faint counter-image near E are images
  // of the more distant deflector. Both remain on the apparent sky plane.
  filament(add,rng,[[-.76,.19,0],[-.57,.12,0],[-.51,-.05,0],[-.45,-.23,0],[-.22,-.43,0]],
    [.72,.57,.47],1290,.027,.30,0);
  filament(add,rng,[[.93,-.68,0],[1.02,-.59,0],[1.08,-.49,0],[1.08,-.36,0]],
    [.71,.54,.44],500,.017,.17,1);
  filament(add,rng,[[-.62,.55,0],[-.52,.65,0],[-.34,.78,0],[-.08,.78,0],[.15,.73,0],[.40,.62,0],[.65,.50,0]],
    [.56,.70,.87],570,.024,.11,2);
}

function tidalFlare(add: Append): void {
  // One unresolved nucleus with a layered point-spread profile. Only the
  // transient responds to the time curve. A projected mesh supplies the host.
  add(0,0,0,.048,1.7,1,.98,.95,0);
  add(0,0,0,.123,.56,.75,.86,1,0);
  add(0,0,0,.238,.14,.52,.70,1,0);
}

function blazar(add: Append, rng: Rng): void {
  light(add,rng,[0,0,0],[.15,.105,.1],.31,warm,1320,.13,.045,2);
  const broadJet: readonly Vec[] = [[.015,-.02,0],[.13,-.27,-.1],[.31,-.48,-.15],[.70,-.62,-.30],[.93,-.85,-.39]];
  filament((x,y,z,size,gain,r,g,b) => add(x,y,z,size,gain,r,g,b,0), rng,
    broadJet,cool,2950,.068,.20,0);
  light(add,rng,[0,0,0],[.019,.028,.011],0,[1,.88,.71],215,.58,.026,0);
  add(0,0,0,.012,.55,1,.86,.68,3);
  light(add,rng,[.31,-.48,-.15],[.056,.035,.033],-.8,cool,450,.14,.039,0);
  // Kim et al. Table D.1, April 11 2017. 6.4 mpc/uas at the adopted angular scale.
  const components = [
    [0,0,.97,25,.79,47], [12.6,-22.1,.90,25,.65,170], [24,-17.1,1.40,31.5,.35,142],
    [-3,-98,1.16,35,.31,22], [-12.6,-123.8,.60,21,.85,70], [-10.9,-93,.57,14.6,.69,42],
  ];
  const radiansPerUnit = .0064 / 25;
  components.forEach(([ra, dec, flux, fwhm, ratio, pa], i) => {
    const sigma = fwhm * radiansPerUnit / 2.355;
    light(add,rng,[-ra*radiansPerUnit,dec*radiansPerUnit,0],
      [sigma,sigma*ratio,0],(90+pa)*Math.PI/180,i<3?[1,.71,.43]:[.58,.69,.93],
      Math.round(1200*flux),.13,.00078,1);
  });
}

const virgoFilaments: readonly (readonly Vec[])[] = [
  [[-.94,.00,-.02],[-.74,.17,-.03],[-.54,.29,-.02],[-.30,.20,.02],[-.11,.32,.04],[.16,.30,.07],[.43,.20,.03],[.62,.22,.02],[.91,.03,0]],
  [[-.91,.06,.02],[-.76,.07,.03],[-.58,.15,.04],[-.41,.02,.00],[-.20,.06,-.02],[.02,.16,-.02],[.29,.05,.02],[.50,.07,.04],[.75,.10,.01]],
  [[-.89,-.10,-.04],[-.74,-.18,-.03],[-.60,-.15,-.02],[-.41,-.28,.02],[-.26,-.23,.06],[-.07,-.29,.05],[.13,-.19,.03],[.28,-.20,.01],[.43,-.07,.02]],
  [[-.82,-.13,.01],[-.65,-.27,.04],[-.57,-.40,.04],[-.35,-.48,.02],[-.13,-.44,-.02],[.10,-.47,-.03],[.31,-.31,-.02]],
  [[-.67,.31,.03],[-.56,.42,.04],[-.43,.41,.02],[-.16,.43,-.02],[.03,.58,-.04],[.18,.53,-.05]],
  [[-.58,.25,.02],[-.39,.16,.04],[-.22,.24,.03],[-.01,.28,.03],[.21,.20,0],[.38,.30,-.02],[.58,.27,-.04]],
  [[.89,.00,-.02],[.75,-.12,.01],[.64,-.10,.03],[.51,-.18,.02],[.42,-.30,0],[.19,-.33,-.02],[.07,-.23,-.04]],
  [[.82,.10,-.04],[.73,.29,-.02],[.64,.36,0],[.54,.33,.02],[.37,.44,.04],[.23,.46,.03]],
  [[-.88,-.11,0],[-.80,-.29,.02],[-.81,-.42,.02],[-.62,-.56,.01],[-.56,-.68,-.02]],
];

function virgo(append: Append, rng: Rng): void {
  const add: Append = (x,y,z,size,gain,red,green,blue,channel) =>
    append(x,y-.20*x,z,size,gain,red,green,blue,channel);
  light(add,rng,[.99,.04,.00],[.29,.21,.13],-.33,[.95,.81,.66],2810,.15,.051);
  light(add,rng,[.99,.04,.00],[.088,.068,.05],-.33,warm,505,.27,.042);
  light(add,rng,[-.99,-.04,-.025],[.255,.067,.042],.78,[.71,.74,.81],1900,.13,.041);
  light(add,rng,[-.99,-.035,-.025],[.095,.039,.036],.78,warm,520,.21,.036);
  filament(add,rng,[[-1.28,-.30,.03],[-1.18,-.20,.04],[-1.07,-.16,.05],[-.98,-.05,.06],[-.89,.04,.065],[-.82,.21,.04]],
    [1,.49,.42],610,.030,.22,3);
  virgoFilaments.forEach((path,i) => filament(add,rng,path,hydrogen,
    i<4?1180:630,i<4?.020:.016,i<4?.34:.24,i));
}

function ckVul(add: Append, rng: Rng): void {
  for (const side of [-1, 1]) {
    for (let i=0; i<3400; i++) {
      const t = rng.range(.05, 1);
      const a = rng.range(0, turn);
      const wall = (.05 + .36*Math.sin(Math.PI*t)**.89) * (1 + .17*Math.sin(3*a + side));
      const angle = a + .07*Math.sin(t*23 + side*a);
      const x = wall*Math.cos(angle);
      const z = .64*wall*Math.sin(angle);
      const density = (.12 + .88*Math.cos(a*1.3-t*3.7)**4) * (.55 + .45*Math.sin(11*t+side)**2);
      const y = side*t*(side < 0 ? 1.03 : 1.16);
      add(x + .043*y + .023*scatter(rng),y,.12*y+z+.017*scatter(rng),
        rng.range(.015,.033),density*rng.range(.055,.34),1,.46,.33,-1);
    }
    const tip = side < 0 ? -1.03 : 1.16;
    light(add,rng,[.043*tip,tip,.12*tip],[.053,.027,.032],side*.4,[1,.66,.54],320,.34,.026);
    const molecularWall: Vec[] = [
      [side*.031,side*.055,0],[side*.15,side*.13,-side*.07],[side*.17,side*.28,-side*.17],
      [side*.089,side*.42,-side*.23],[-side*.046,side*.53,-side*.28],
    ];
    filament(add,rng,molecularWall,side<0?[.39,.72,.90]:[.58,.61,.96],1080,.041,.34,side);
    filament(add,rng,[[0,0,0],[-side*.13,side*.10,side*.05],[-side*.13,side*.22,side*.12],
      [-side*.066,side*.36,side*.19]], [.50,.68,.90],670,.028,.25,side+3);
  }
  light(add,rng,[0,0,0],[.122,.036,.071],-.15,[.83,.63,.46],760,.15,.037);
}

function doublePulsar(add: Append): void {
  // Each three-sprite profile is a single unresolved radio centroid.
  add(0,0,0,.057,1.41,.68,.84,1,0);
  add(0,0,0,.104,.36,.47,.68,1,0);
  add(0,0,0,.194,.096,.36,.58,1,0);
  add(0,0,0,.049,1.11,1,.78,.52,1);
  add(0,0,0,.082,.30,.87,.53,.30,1);
  add(0,0,0,.15,.086,.73,.44,.35,1);
}

export const reachV16Stage4Samples: Record<ReachV16Stage4Encounter, Layer> = {
  zigzag, 'at2019qiz': tidalFlare, '3c279': blazar, 'virgo-bridge': virgo, 'ck-vul': ckVul,
  'double-pulsar': doublePulsar,
};
