import type { Rng } from '../gen/SystemGenerator';
import type { ReachV14Stage2Encounter } from './ReachV14Stage2';

type Append = (x: number, y: number, depth: number, size: number, weight: number,
  red: number, green: number, blue: number, channel: number) => void;
type Site = readonly [x: number, y: number, depth: number];
const turn = 2 * Math.PI;
const noise = (rng: Rng) => rng.next() + rng.next() + rng.next() - 1.5;

function galaxy(add: Append, rng: Rng, [x,y,z]: Site, radius: number, count: number, spiral = false): void {
  const angle = rng.range(-1.0,1.0);
  const c = Math.cos(angle), s = Math.sin(angle);
  const flat = rng.range(0.46,0.84);
  for (let i = 0; i < count; i++) {
    const r = radius * rng.next() ** (spiral ? 1.15 : 1.9);
    const arm = spiral && r > radius * 0.18 && rng.next() < 0.78;
    const a = arm ? (i % 2) * Math.PI + r * 7.5 / radius + noise(rng) * 0.65 : rng.range(0,turn);
    const u = Math.cos(a) * r, v = Math.sin(a) * r * flat;
    const core = Math.exp(-5 * r / radius);
    add(x + c*u - s*v, y + s*u + c*v, z + noise(rng)*radius*0.16,
      rng.range(0.006,0.024), rng.range(0.08,0.48)*(0.5+0.5*core),
      arm ? 0.61 : 1, arm ? 0.75 : 0.68 + 0.22*core, arm ? 1 : 0.52 + 0.34*core, -1);
  }
}

function clusterField(add: Append, rng: Rng, count: number): void {
  for (let i = 0; i < count; i++) {
    const x = rng.range(-2.35,2.4), y = rng.range(-1.45,1.65);
    galaxy(add,rng,[x,y,rng.range(-0.35,0.07)],rng.range(0.035,0.14),i%5===0 ? 105 : 42,i%4===0);
  }
}

function refsdal(add: Append, rng: Rng): void {
  clusterField(add,rng,56);
  galaxy(add,rng,[-0.57,0.08,-0.016],0.25,920);
  galaxy(add,rng,[0.91,0.51,-0.055],0.26,720);
  // Two apparent host images. The curved arms carry the same blue star-forming colors.
  for (let copy = 0; copy < 2; copy++) for (let i = 0; i < 1760; i++) {
    const t = rng.range(-1,1);
    const side = copy ? -1 : 1;
    const x = (copy ? 0.57 : -0.55) + t*(copy ? 0.37 : 0.48);
    const y = (copy ? 0.71 : 0.15) + side*(0.22*t*t - 0.13*t) + noise(rng)*0.115;
    const knots = 0.45 + 0.55*Math.cos(15*t+2*t*t)**4;
    add(x,y,-0.045+noise(rng)*0.032,rng.range(0.008,0.029),knots*rng.range(0.10,0.44),
      0.33,0.61,0.94,-1);
  }
  // Rounded tangent-plane offsets from Kelly et al., Table 2, in an east-right view.
  const images = [[-0.326,0.158,1.0],[-0.569,0.241,0.96],[-0.738,0.11,0.90],
    [-0.529,-0.077,0.52],[0.574,0.716,0.60]];
  images.forEach(([x,y,weight],channel) => {
    add(x,y,0.05,0.075,weight,1,0.90,0.99,channel);
    add(x,y,0.05,0.20,0.68*weight,0.70,0.34,1,channel);
    for (let i = 0; i < 80; i++) {
      const a = i*turn/80, r = 0.069 + 0.006*noise(rng);
      if (Math.abs(Math.sin(2*a)) < 0.30) continue;
      add(x+r*Math.cos(a),y+r*Math.sin(a),0.051,rng.range(0.009,0.018),
        0.64*weight,0.83,0.58,1,channel);
    }
  });
}

function einstein(add: Append, rng: Rng): void {
  for (let i = 0; i < 8600; i++) {
    const r = 2.2*rng.next()**1.32;
    const a = rng.range(0,turn);
    const arm = 0.35 + 0.65*(0.5 + 0.5*Math.cos(a*2 - 4.4*r))**2;
    const x = r*Math.cos(a), y = r*Math.sin(a)*0.77;
    const dust = 1-0.77*Math.exp(-((y+0.10*Math.sin(x*4)-0.14*x)**2)/0.008);
    add(0.81*x-0.586*y,0.586*x+0.81*y,-0.06+noise(rng)*0.044,
      rng.range(0.011,0.037),dust*arm*rng.range(0.035,0.24),1,0.64+0.17*arm,0.43+0.23*arm,-1);
  }
  for (let i = 0; i < 1400; i++) {
    const a = rng.range(0,turn), r = 0.42*Math.sqrt(rng.next());
    add(r*Math.cos(a),0.75*r*Math.sin(a),-0.03,rng.range(0.014,0.038),
      (1-r/0.48)*rng.range(0.035,0.14),1,0.74,0.53,-1);
  }
  // CASTLES offsets in arcseconds, referenced to the lens galaxy nucleus.
  const images = [[0,0,1.00],[0.673,1.697,0.91],[-0.635,1.210,0.72],[0.866,0.528,0.83]];
  images.forEach(([west,north,gain],i) => {
    const x = west - 0.075, y = north - 0.939;
    add(x,y,0.035,0.070,gain,0.89,0.96,1,i);
    add(x,y,0.035,0.16,0.64*gain,0.31,0.67,1,i);
    add(x,y,0.035,0.215,0.20*gain,0.18,0.41,0.92,i);
  });
}

function sunburst(add: Append, rng: Rng): void {
  clusterField(add,rng,93);
  galaxy(add,rng,[0.08,0.18,-0.06],0.36,1000);
  galaxy(add,rng,[0.45,0.52,-0.09],0.23,610);
  galaxy(add,rng,[-0.30,0.14,-0.12],0.23,570);
  // Three separated arcs north/east and one southwestern counterarc. Each interval
  // carries its own stretch and samples the same compact source motif.
  const groups = [
    { start: 0.98, end: 2.09, r: 1.31, count: 6 },
    { start: 0.42, end: 0.91, r: 1.53, count: 4 },
    { start: 0.13, end: 0.36, r: 1.57, count: 1 },
    { start: 3.68, end: 4.02, r: 1.43, count: 1 },
  ];
  for (const [index, group] of groups.entries()) {
    const step = (group.end-group.start)/group.count;
    const path = (a: number, striation: number) => {
      const r = group.r + striation + 0.053*Math.sin(4*a+index);
      return [r*Math.cos(a)+0.02, 0.74*r*Math.sin(a)+0.21] as const;
    };
    for (let i = 0; i < 1800; i++) {
      const t = rng.next(), phase = t*group.count;
      const strand = i%3;
      const r = (strand-1)*0.035 + noise(rng)*0.044;
      const [x,y] = path(group.start+t*(group.end-group.start),r);
      const modulation = 0.62 + 0.38*Math.sin(phase*Math.PI)**2;
      const taper = Math.min(1, 12*Math.min(t,1-t));
      const brightness = modulation*taper*rng.range(0.07,0.33)*Math.sqrt(group.end-group.start);
      add(x,y,0.076+noise(rng)*0.018,rng.range(0.009,0.029),brightness,
        strand ? 0.27 : 0.57,strand ? 0.73 : 0.59,1,index===3 ? 1 : -1);
    }
    for (let knot = 0; knot < group.count; knot++) {
      const a = group.start + step*(knot+0.5);
      // The principal and two weaker knots repeat. Reflected copies reverse the ordering.
      const parity = knot%2 === 0 ? 1 : -1;
      const spread = Math.min(0.056,step*0.33);
      for (let c = 0; c < 3; c++) {
        const [x,y] = path(a+parity*spread*[0,-0.73,0.91][c], [0,0.034,-0.027][c]);
        const gain = (c===0 ? 0.90 : 0.47)*(0.72+0.28*Math.cos(index+knot*1.9)**2);
        add(x,y,0.095,c===0 ? 0.076 : 0.039,gain,c===0 ? 1 : 0.30,
          c===0 ? 0.86 : 0.94,c===0 ? 0.66 : 1,index===3 ? 1 : 0);
        for (let i = 0; i < 55; i++) {
          add(x+noise(rng)*0.051,y+noise(rng)*0.028,0.09,rng.range(0.009,0.028),gain*rng.range(0.08,0.31),
            c===0 ? 0.99 : 0.34,c===0 ? 0.74 : 0.84,c===0 ? 0.59 : 1,index===3 ? 1 : 0);
        }
      }
    }
  }
}

function radioRelics(add: Append, rng: Rng): void {
  clusterField(add,rng,43);
  galaxy(add,rng,[0.14,0.09,-0.13],0.21,560);
  for (const side of [-1,1]) for (let i = 0; i < 5100; i++) {
    const a = rng.range(-1.27,1.34);
    const trail = rng.next()**1.8;
    const filament = i%5;
    const width = 0.06+0.26*trail+0.026*filament;
    const radius = 1.24 - width + 0.051*Math.sin(13*a+filament)+noise(rng)*(0.03+0.052*trail);
    const x = side*(0.21+radius*Math.cos(a));
    const y = (side<0 ? 0.83 : 0.63)*Math.sin(a)+side*0.13+0.053*Math.sin(4*a);
    const brightness = (1-0.72*trail)*(0.42+0.58*Math.cos(9*a+side+filament)**2);
    add(x,y,(0.36+0.19*side)*Math.sin(a)+noise(rng)*0.10,
      rng.range(0.011,0.043),brightness*rng.range(0.06,0.32),side<0 ? 0.38 : 0.59,side<0 ? 0.77 : 0.46,1,0);
  }
}

function orphan(add: Append, rng: Rng): void {
  // Cluster galaxies are contextual and outside the isolated cloud footprint.
  for (let i = 0; i < 31; i++) {
    const x = rng.range(-2.6,2.5), y = rng.range(-1.6,1.65);
    if (Math.hypot(x*0.87,y)>1.16) galaxy(add,rng,[x,y,rng.range(-0.67,-0.15)],rng.range(0.045,0.18),72);
  }
  for (let i = 0; i < 7100; i++) {
    const t = rng.next(), a = rng.range(0,turn);
    const r = Math.sqrt(rng.next())*(0.22 + 0.32*Math.sin(Math.PI*t));
    const x = -0.83 + 1.82*t + 0.48*r*Math.cos(a);
    const y = 0.56 - 0.87*t + 0.22*Math.sin(t*4.9) + r*Math.sin(a);
    const turbulence = (0.38+0.62*Math.cos(13*x+9*y+Math.sin(11*y))**2);
    add(x,y,0.30*r*Math.cos(a)+0.08*Math.sin(t*5),rng.range(0.014,0.052),
      (0.42+0.58*Math.sin(Math.PI*t))*turbulence*rng.range(0.047,0.22),0.29,0.60,1,1);
  }
  for (let i = 0; i < 5300; i++) {
    const t = rng.next(), branch = i%8;
    const x = -0.48 + t*0.94 + 0.03*branch + noise(rng)*0.11;
    const y = 0.22 - t*0.47 + Math.sin(t*4.2+branch*0.68)*(0.05+branch*0.017)
      + noise(rng)*0.12;
    const knot = 0.32 + 0.68*Math.cos(14*t+branch)**4;
    add(x,y,0.10+noise(rng)*0.11,rng.range(0.010,0.039),knot*rng.range(0.055,0.32),
      1,rng.range(0.30,0.56),0.30,0);
  }
}

export const reachV14Stage2Samples: Record<ReachV14Stage2Encounter,(add: Append,rng: Rng) => void> = {
  'refsdal-delay': refsdal, 'einstein-cross': einstein, 'sunburst-arcs': sunburst,
  'abell3376-relics': radioRelics, 'abell1367-cloud': orphan,
};
