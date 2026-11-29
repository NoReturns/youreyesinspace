import type { Rng } from '../gen/SystemGenerator';
import type { ReachV14Stage3Encounter } from './ReachV14Stage3';

type Append = (x: number, y: number, depth: number, size: number, weight: number,
  red: number, green: number, blue: number, channel: number) => void;
const turn = 2*Math.PI;
const noise = (rng: Rng) => rng.next()+rng.next()+rng.next()-1.5;

function galaxy(add: Append, rng: Rng, x: number, y: number, z: number, r: number, count: number,
  channel = -1): void {
  const angle = rng.range(-1.2,1.2), c = Math.cos(angle), s = Math.sin(angle);
  const flat = rng.range(0.45,0.85);
  for (let i=0; i<count; i++) {
    const radius = r*rng.next()**1.65, a = rng.range(0,turn);
    const u = radius*Math.cos(a), v = radius*Math.sin(a)*flat;
    const core = Math.exp(-4*radius/r);
    add(x+c*u-s*v,y+s*u+c*v,z+noise(rng)*r*0.17,rng.range(0.008,0.027),
      rng.range(0.13,0.60)*(0.34+0.66*core),1,0.69+0.20*core,0.46+0.33*core,channel);
  }
}

function bootes(add: Append, rng: Rng): void {
  // One stylized survey population on both sides of a porous, irregular boundary.
  for (const side of [-1,1]) for (let i=0; i<124; i++) {
    const a = rng.range(0,turn);
    const band = side>0 ? rng.range(0.43,1.35) : rng.range(0.48,1.48);
    const r = band + 0.18*Math.sin(3*a+side)+0.09*Math.cos(7*a);
    const x = r*Math.cos(a)*(side>0 ? 1.40 : 1.21) + (side>0 ? -0.30 : 0.17);
    const y = r*Math.sin(a)*0.83+0.12*Math.sin(2*a+side);
    // The near population wraps the entry instead of filling the optical axis.
    if (side>0 && Math.abs(x)<0.50 && Math.abs(y)<0.26) continue;
    const z = side*(1.31+0.46*Math.cos(r)+noise(rng)*0.38);
    galaxy(add,rng,x,y,z,rng.range(0.023,0.093),i%9===0 ? 106 : 32);
  }
  for (let i=0; i<3200; i++) {
    const a = rng.range(0,turn);
    const clump = 0.52+0.48*Math.cos(4*a+0.41)**2;
    const r = 1.28 + 0.14*Math.sin(3*a+0.6)+noise(rng)*0.24;
    add(1.18*r*Math.cos(a),0.80*r*Math.sin(a)+0.17,-1.42+noise(rng)*0.66,
      rng.range(0.008,0.027),clump*rng.range(0.055,0.32),0.51,0.68,0.91,-1);
  }
  // A few interior tracers preserve depth and leave the contrast visible.
  for (let i=0; i<16; i++) {
    galaxy(add,rng,rng.range(-0.88,0.87),rng.range(-0.47,0.53),rng.range(-1.16,1.10),
      rng.range(0.035,0.107),i%4===0 ? 110 : 38);
  }
}

function sloan(add: Append, rng: Rng): void {
  // A corrugated thin sheet with a populated spine and low-density exterior.
  for (let i=0; i<9200; i++) {
    const x = rng.range(-2.36,2.35);
    const z = rng.range(-1.16,1.12);
    const edge = 1-0.27*Math.abs(x) + 0.12*Math.cos(x*4);
    if (Math.abs(z)>edge) continue;
    const ridge = 0.44+0.56*Math.cos(x*4.1+z*2.1+Math.sin(x*2))**4;
    const warp = 0.11*Math.sin(x*1.7)+0.10*z*Math.cos(x*1.6);
    const y = warp+noise(rng)*(0.07+0.085*Math.abs(z));
    const taper = Math.min(1,(2.38-Math.abs(x))*2.6)*Math.min(1,4.0*(edge-Math.abs(z)));
    add(x,y,z,rng.range(0.008,0.030),taper*ridge*rng.range(0.08,0.37),
      rng.range(0.54,0.98),rng.range(0.62,0.85),rng.range(0.62,1),-1);
  }
  for (let i=0; i<56; i++) {
    const x = rng.range(-2.14,2.13), z = rng.range(-0.70,0.69);
    galaxy(add,rng,x,0.11*Math.sin(x*1.7)+0.10*z*Math.cos(x*1.6)+noise(rng)*0.075,z,
      rng.range(0.048,0.14),i%5===0 ? 104 : 35);
  }
  for (let i=0; i<410; i++) {
    add(rng.range(-2.85,2.85),rng.range(-0.74,0.74),rng.range(-1.53,1.49),
      rng.range(0.006,0.018),rng.range(0.025,0.13),0.46,0.57,0.72,-1);
  }
}

function hercules(add: Append, rng: Rng): void {
  galaxy(add,rng,0,0,0,0.22,1100);
  for (const side of [-1,1]) {
    for (let i=0; i<2760; i++) {
      const t = rng.next(), a = rng.range(0,turn);
      const width = Math.sin(Math.PI*t)**0.68*(side<0 ? 0.54 : 0.63);
      const r = Math.sqrt(rng.next())*width;
      const x = side*(0.88+0.99*t)+noise(rng)*0.08;
      const y = 0.21*x + r*Math.sin(a);
      add(x,y,r*Math.cos(a)*0.72,rng.range(0.017,0.041),rng.range(0.038,0.19)*width,
        0.54,0.32,0.92,0);
    }
    for (let ring=0; ring<(side<0 ? 4 : 5); ring++) for (let i=0; i<495; i++) {
      const a = rng.range(0,turn);
      const r = (0.28+ring*0.047)*(side<0 ? 0.93 : 1.08);
      const x = side*(0.83+ring*0.17)+0.10*Math.cos(a)-0.094*Math.sin(a)+noise(rng)*0.044;
      const y = 0.21*x + r*Math.sin(a)+noise(rng)*0.048;
      const rim = 0.43+0.57*Math.cos(a+ring*0.2+side*0.3)**2;
      add(x,y,0.61*r*Math.cos(a)+noise(rng)*0.045,rng.range(0.012,0.036),
        rim*rng.range(0.08,0.36),side<0 ? 1 : 0.86,side<0 ? 0.46 : 0.42,0.86,1);
    }
    for (let i=0; i<725; i++) {
      const t = rng.range(0.07,1.29);
      add(t*side,0.21*t*side+0.023*Math.sin(10*t)+noise(rng)*0.066,
        noise(rng)*0.077,rng.range(0.007,0.024),rng.range(0.07,0.38)*(1-0.31*t),
        0.92,0.49,0.87,0);
    }
  }
}

function quasar273(add: Append, rng: Rng): void {
  galaxy(add,rng,-0.56,0.22,-0.04,0.63,3730,0);
  // Simulated glare is local to the nucleus and fades continuously.
  add(-0.56,0.22,0.04,0.085,1,1,0.95,0.80,-1);
  add(-0.56,0.22,0.04,0.32,1,1,0.81,0.50,1);
  for (let i=0; i<1700; i++) {
    const a = rng.range(0,turn), r = 0.66*rng.next()**1.65;
    const bloom = (1-r/0.69)**2;
    add(-0.56+r*Math.cos(a),0.22+r*Math.sin(a),0.05,rng.range(0.019,0.073),
      bloom*rng.range(0.07,0.31),1,rng.range(0.65,0.88),0.44,1);
  }
  const knots = [0.63,0.75,0.87,1.01,1.13,1.29,1.41,1.56];
  for (const [k,t] of knots.entries()) for (let i=0; i<498; i++) {
    const width = 0.053+0.032*Math.sin(k*2.8)**2;
    const x = t+noise(rng)*width*1.4;
    const y = 0.23-(x+0.56)*0.32+0.040*Math.sin(x*7)+noise(rng)*width;
    const core = 0.65+0.35*Math.sin(k*1.6+1)**2;
    add(x,y,0.025+noise(rng)*0.027,rng.range(0.011,0.042),core*rng.range(0.08,0.36),
      k>4 ? 1 : 0.78,k>4 ? 0.54 : 0.70,k>4 ? 0.33 : 1,2);
  }
  for (let i=0; i<1380; i++) {
    const x = rng.range(-0.25,1.64);
    const y = 0.23-(x+0.56)*0.32+0.040*Math.sin(x*7)+noise(rng)*0.083;
    add(x,y,noise(rng)*0.070,rng.range(0.008,0.023),rng.range(0.032,x<0.52 ? 0.12 : 0.22),
      0.56,0.59,0.99,2);
  }
}

function balmerShell(add: Append, rng: Rng): void {
  // Sparse continuum around an unresolved nuclear source.
  galaxy(add,rng,-0.49,0.22,-0.09,0.52,1400);
  add(-0.49,0.22,0.02,0.055,1,0.76,0.87,1,-1);
  add(-0.49,0.22,0.03,0.18,0.68,0.34,0.52,1,-1);
  for (let i=0; i<9600; i++) {
    const a = rng.range(0,turn);
    const edge = 1.09 + 0.13*Math.sin(2*a+0.47)+0.11*Math.sin(5*a);
    const r = edge+noise(rng)*(i%5===0 ? 0.53 : 0.16);
    const x = r*Math.cos(a), y = 0.64*r*Math.sin(a);
    const knot = 0.43+0.57*Math.cos(10*a+0.52*Math.sin(4*a))**2;
    const line = 0.48+0.52*Math.sin(a+0.7)**2;
    add(0.38+0.91*x+0.41*y,-0.01-0.41*x+0.91*y,noise(rng)*0.23+0.16*Math.cos(a),
      rng.range(0.012,0.046),knot*line*rng.range(0.07,0.31),
      rng.range(0.68,1),rng.range(0.37,0.63),rng.range(0.28,0.76),0);
  }
}

function perseus(add: Append, rng: Rng): void {
  galaxy(add,rng,0.03,0.08,-0.07,0.64,5080);
  galaxy(add,rng,1.36,0.71,-0.46,0.15,280);
  galaxy(add,rng,-1.66,-0.58,-0.40,0.12,240);
  // Distinct curved filament bundles with gaps and independent depth.
  const threads = [
    [-0.46,0.23,-1.65,0.76,-0.18,0.28],[-0.34,0.42,-1.33,1.10,0.20,0.34],
    [-0.12,0.45,-0.94,1.18,0.13,-0.22],[0.23,0.40,0.53,1.20,-0.25,0.26],
    [0.41,0.28,1.62,0.64,0.22,0.26],[0.45,0.08,1.72,-0.11,-0.31,0.24],
    [0.40,-0.16,1.38,-0.82,0.23,-0.15],[0.19,-0.25,0.96,-1.13,0.44,0.22],
    [-0.10,-0.29,-0.44,-1.15,0.31,-0.35],[-0.34,-0.13,-1.49,-0.62,-0.36,0.32],
    [-0.34,0.07,-1.55,0.07,0.07,-0.30],[0.34,0.28,1.08,1.02,0.39,0.06],
  ];
  for (const [k,[sx,sy,ex,ey,depth,bend]] of threads.entries()) for (let i=0; i<790; i++) {
    const t=rng.next(), strand=i%4;
    const bow = bend*Math.sin(Math.PI*t);
    const split = (strand-1.5)*0.036*Math.sin(Math.PI*t);
    const x = sx+(ex-sx)*t+0.07*Math.sin(t*5+k)*t+noise(rng)*0.042;
    const y = sy+(ey-sy)*t+bow+split+0.018*Math.sin(t*17+k)+noise(rng)*0.046;
    const knots = 0.43+0.57*Math.cos(15*t+k)**4;
    const taper = Math.min(1,(1-t)*6);
    add(x,y,depth+0.14*Math.sin(t*4.9+k)+noise(rng)*0.073,rng.range(0.008,0.026),
      knots*taper*rng.range(0.08,0.33),1,rng.range(0.27,0.52),rng.range(0.34,0.62),0);
  }
}

export const reachV14Stage3Samples: Record<ReachV14Stage3Encounter,(add: Append,rng: Rng) => void> = {
  'bootes-void': bootes, 'sloan-wall': sloan, 'hercules-rings': hercules,
  'quasar-273': quasar273, 'j0313-shell': balmerShell, 'perseus-filaments': perseus,
};
