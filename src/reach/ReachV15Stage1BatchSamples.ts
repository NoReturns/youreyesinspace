import type { Rng } from '../gen/SystemGenerator';
import type { ReachV15BatchEncounter } from './ReachV15Stage1Batch';

type Append = (x: number, y: number, z: number, size: number, weight: number,
  red: number, green: number, blue: number, channel: number) => void;

const turn = 2 * Math.PI;
const noise = (rng: Rng) => (rng.next() + rng.next() + rng.next() - 1.5) * 1.15;

type Disc = {
  x: number; y: number; z: number; radius: number; tilt: number;
  angle: number; twist: number; warmth: number; channel: number;
};

function spiral(add: Append, rng: Rng, disc: Disc, count: number): void {
  const cos = Math.cos(disc.angle), sin = Math.sin(disc.angle);
  const depth = Math.sqrt(1 - disc.tilt ** 2);
  for (let i = 0; i < count; i++) {
    const arm = i % 5 < 3;
    const r = rng.next() ** (arm ? 0.81 : 1.65);
    const a = arm ? ((i % 2) * Math.PI + disc.twist * Math.log(r + 0.20)
      + noise(rng) * (0.51 - 0.24 * r)) : rng.range(0, turn);
    const x = r * Math.cos(a);
    const y = r * Math.sin(a);
    const vertical = y * disc.tilt + noise(rng) * (0.035 + 0.075 * (1 - r));
    const knot = arm ? 0.62 + 0.38 * Math.sin(a * 7 + r * 32) ** 2 : 0.75;
    const young = arm ? Math.min(1, 0.14 + r) : 0.22 * r;
    const brightness = (0.38 + 0.62 * (1 - r)) * knot * rng.range(0.06, 0.29);
    add(disc.x + disc.radius * (x * cos - vertical * sin),
      disc.y + disc.radius * (x * sin + vertical * cos), disc.z + disc.radius * y * depth * 0.45,
      disc.radius * rng.range(0.011, 0.030), brightness,
      1 - young * (0.34 - disc.warmth), 0.76 + 0.18 * young, 0.55 + 0.45 * young, disc.channel);
  }
}

function overlap(add: Append, rng: Rng): void {
  spiral(add, rng, {x:.30,y:.14,z:-.68,radius:.99,tilt:.69,angle:-.45,twist:3.4,warmth:.08,channel:1}, 6750);
  spiral(add, rng, {x:-.24,y:-.09,z:.58,radius:.94,tilt:.55,angle:.31,twist:3.15,warmth:.17,channel:-1}, 6600);
}

function cloud(add: Append, rng: Rng): void {
  // Irregular, center-weighted H I column with a compressed flank and a diffuse opposite extension.
  for (let i = 0; i < 12600; i++) {
    const a = rng.range(0, turn);
    const r = Math.sqrt(rng.next());
    const flank = 0.98 + 0.18 * Math.cos(a + .8) + 0.12 * Math.cos(3 * a - .5);
    const x = r * flank * Math.cos(a) + 0.12 * r * r;
    const y = 0.69 * r * Math.sin(a) + 0.16 * x + 0.05 * Math.sin(3 * a) * r;
    const structure = 0.77 + 0.23 * Math.sin(x * 13 + y * 14 + Math.cos(y * 8)) ** 2;
    const weight = (1 - r * r) ** 1.4 * structure * rng.range(.022,.13);
    add(x,y,0.32*noise(rng)*(1-r)+.10*x,rng.range(.019,.038),weight,
      .27+.20*(1-r),.55+.23*(1-r),.93+.045*(1-r),0);
  }
}

function umbrella(add: Append, rng: Rng): void {
  spiral(add, rng, {x:-.65,y:-.15,z:-.12,radius:.78,tilt:.65,angle:-.37,twist:3.6,warmth:.02,channel:-1}, 6100);
  for (let i = 0; i < 2950; i++) {
    const t = rng.next();
    const scatter = .022 + .026 * t;
    add(-.25+1.45*t+scatter*noise(rng), -.10+.40*t+.13*Math.sin(Math.PI*t)+scatter*noise(rng),
      -.05+.32*t+.072*noise(rng), rng.range(.014,.029), rng.range(.054,.16)*(1-.34*t),
      .88,.77,.63,0);
  }
  for (let i = 0; i < 4100; i++) {
    const a = rng.range(-1.27,1.23);
    const t = rng.next();
    const rim = .61 - .13 * t;
    add(.69+rim*Math.cos(a)+.039*noise(rng),.34+(.72-.10*t)*Math.sin(a)+.047*noise(rng),
      .27+.23*Math.sin(a)+.095*noise(rng),rng.range(.013,.029),
      rng.range(.043,.19)*(1-.50*t)*(0.5+0.5*Math.cos(a*1.02)**2),.91,.81,.68,0);
  }
}

function ngc55(add: Append, rng: Rng): void {
  for (let i = 0; i < 10100; i++) {
    const a = rng.range(0, turn);
    const r = rng.next() ** .84;
    const x = 1.55 * r * Math.cos(a);
    const midplane = .10*x + .075*x*x*Math.sign(x) - .025;
    const y = midplane + .145*r*Math.sin(a) + noise(rng)*(.045+.06*(1-r));
    const gap = Math.abs(y-midplane) > (.016+.010*Math.sin(x*10)) || rng.next()<.13;
    if (!gap) continue;
    const activity = (0.50+0.50*Math.sin(x*18 + 6*y)**4)*(1-.58*r);
    add(x,y,-.38*r*Math.sin(a),rng.range(.010,.033),activity*rng.range(.06,.30),
      .88 + .12 * (1-r),.70+.17*r,.48+.41*r,-1);
  }
  for (const [x, y, depth, width] of [[-.35,.17,.21,.06],[.29,.29,-.09,.085]]) {
    for (let i = 0; i < 390; i++) {
      const t = rng.next();
      const spread = width * (.25 + .75 * t);
      add(x+(1-t)*.12+spread*noise(rng),.07+.13*x+(y-.07-.13*x)*t+.034*noise(rng),
        depth+.07*noise(rng),rng.range(.010,.022),rng.range(.032,.13),
        .91,.33,.48,0);
    }
    for (let i = 0; i < 310; i++) {
      const r = rng.next() ** 0.8;
      const a = rng.range(0, turn);
      add(x+width*r*Math.cos(a),y+width*.55*r*Math.sin(a),
        depth+noise(rng)*.045,rng.range(.013,.027),rng.range(.09,.28)*(1-.6*r),
        1,.35+.23*(1-r),.51+.26*(1-r),0);
    }
  }
}

function collisionalRing(add: Append, rng: Rng): void {
  const knots = [[-2.8,.42],[-2.15,.53],[-1.6,.36],[-.35,.29],[.40,.40],[2.52,.22]];
  for (let i = 0; i < 9450; i++) {
    const a = rng.range(-Math.PI, Math.PI);
    const knotsGain = Math.max(...knots.map(([center, gain]) => {
      const angle = Math.atan2(Math.sin(a-center), Math.cos(a-center));
      return gain * Math.exp(-angle*angle/.026);
    }));
    const ragged = .55 + .45*Math.sin(3*a+.6)**2;
    const r = 1+.073*Math.sin(2*a+.9)+.052*Math.cos(5*a)-.13*rng.next()**2+
      (.069+.05*ragged)*noise(rng);
    const x = r*Math.cos(a), y = .64*r*Math.sin(a);
    const brightness = (.22+knotsGain+.28*ragged)*rng.range(.075,.36);
    add(x*.94-y*.34,x*.34+y*.94,.32*r*Math.sin(a)+.07*noise(rng),
      rng.range(.013,.031),brightness,.48+knotsGain*.8,.70+knotsGain*.46,1,0);
  }
  for (let i = 0; i < 1620; i++) {
    const a = rng.range(0, turn);
    const r = .32+.16*noise(rng)+.035*Math.cos(2*a);
    add(-.22+r*Math.cos(a),.16+.57*r*Math.sin(a),.07+.13*Math.sin(a),
      rng.range(.012,.026),rng.range(.042,.16),.89,.72,.64,-1);
  }
  spiral(add, rng, {x:-.25,y:.18,z:.09,radius:.24,tilt:.56,angle:.53,twist:2.7,warmth:.22,channel:-1}, 1150);
  spiral(add, rng, {x:1.49,y:-.19,z:-.53,radius:.21,tilt:.62,angle:-.57,twist:2.9,warmth:.15,channel:-1}, 670);
  for (let i = 0; i < 710; i++) {
    const t = rng.next();
    add(-.55-.59*t+.12*noise(rng),.37+.43*t+.08*Math.sin(t*4)+.09*noise(rng),
      .10-.45*t+.11*noise(rng),rng.range(.014,.029),rng.range(.045,.14)*(1-t),.75,.74,.92,0);
  }
}

export const reachV15BatchSamples: Record<ReachV15BatchEncounter, (add: Append, rng: Rng) => void> = {
  'ngc3314-overlap': overlap, 'cloud9-hi': cloud, 'ngc4651-umbrella': umbrella,
  'ngc55-hii': ngc55, 'am0644-ring': collisionalRing,
};
