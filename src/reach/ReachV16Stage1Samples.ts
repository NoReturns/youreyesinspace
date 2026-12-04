import type { Rng } from '../gen/SystemGenerator';
import type { ReachV16Encounter } from './ReachV16Stage1';

type Point = readonly [number, number, number];
type Append = (x: number, y: number, z: number, size: number, weight: number,
  red: number, green: number, blue: number, channel: number) => void;
type Layer = (add: Append, rng: Rng) => void;

const tau = Math.PI * 2;
const jitter = (rng: Rng) => (rng.next() + rng.next() + rng.next() - 1.5) * 1.35;
const pink: Point = [.94,.44,.29];
const blue: Point = [.28,.66,1];
const amber: Point = [1,.64,.33];

function light(add: Append, rng: Rng, center: Point, color: Point, radius: number, count: number): void {
  for (let i = 0; i < count; i++) {
    const r = radius * rng.next() ** 1.7;
    const a = rng.range(0,tau);
    add(center[0]+r*Math.cos(a), center[1]+r*Math.sin(a), center[2]+r*jitter(rng),
      rng.range(.012,.023),rng.range(.035,.21),...color,0);
  }
  add(...center,.047,.52,...color,0);
}

function guitar(add: Append, rng: Rng): void {
  const shells = [
    { x: -.92, y: -.26, length: .77, width: .56, depth: .44, count: 4500 },
    { x: -.08, y: -.14, length: .53, width: .27, depth: .27, count: 2850 },
    { x: .49, y: -.07, length: .33, width: .116, depth: .14, count: 1880 },
  ];
  for (const { x, y, length, width, depth, count } of shells) {
    for (let i = 0; i < count; i++) {
      const angle = rng.range(0,tau);
      const along = Math.cos(angle);
      const side = Math.sin(angle);
      const w = (1-.24*along)*(1+.08*Math.sin(5*angle+.7));
      const rim = rng.next() < .70;
      const az = rim ? (rng.next() < .55 ? 0 : Math.PI) + .32*jitter(rng) : rng.range(0,tau);
      add(x+length*along+.030*jitter(rng),y+width*w*side*Math.cos(az)+.023*jitter(rng),
        depth*side*Math.sin(az)+.046*jitter(rng),rng.range(.011,.026),
        rng.range(.11,.36)*(rim?1:.30)*(.83+.17*Math.cos(9*angle)),...pink,0);
    }
  }
  const head: Point = [.80,-.035,.03];
  light(add,rng,head,[.92,.92,1],.040,68);
  // A tilted X-ray filament starts at the pulsar, with no symmetric counterpart.
  for (let i = 0; i < 2500; i++) {
    const t = rng.next();
    const width = .022+.048*t;
    add(head[0]-.69*t+.062*Math.sin(3.6*t)+width*jitter(rng),
      head[1]+1.34*t+.030*Math.sin(12*t)+width*jitter(rng),
      head[2]+.24*t+width*jitter(rng),rng.range(.013,.031),
      rng.range(.069,.38)*(1-.70*t)*(.71+.29*Math.cos(8*t)**2),...blue,0);
  }
}

function redRectangle(add: Append, rng: Rng): void {
  for (const sign of [-1,1]) {
    for (let i = 0; i < 6200; i++) {
      const height = .035 + 1.25 * rng.next() ** 1.18;
      const az = rng.range(0,tau);
      const radius = .073+.79*height;
      const wall = 1+.058*Math.sin(7*az+9*height)+.075*jitter(rng);
      const limb = Math.abs(Math.cos(az)) ** 3;
      const mottling = .64+.36*Math.sin(5*az+10*height+Math.sin(13*height))**2;
      const taper = Math.min(1,(1.34-height)/.23);
      add(radius*wall*Math.cos(az),sign*height,.45*radius*wall*Math.sin(az)+.045*height,
        rng.range(.018,.037),rng.range(.035,.24)*(.32+.68*limb)*taper*mottling,
        .89,.21+.16*limb,.13+.06*limb,0);
    }
    for (const [n,height] of [.26,.43,.61,.82,1.03,1.22].entries()) {
      for (let i = 0; i < 350; i++) {
        const az = rng.range(-.35, Math.PI+.32);
        const radius = .072+.79*height;
        const front = Math.sin(az);
        const shift = .012*Math.sin(n+az*5);
        const texture = .61+.39*Math.sin(9*az+n)**2;
        add(radius*Math.cos(az)+.018*jitter(rng),
          sign*(height+shift+.030*front+.018*jitter(rng)),
          .45*radius*front+.045*height,rng.range(.010,.025),
          rng.range(.11,.37)*(1-.36*height)*texture,1,.48,.27,0);
      }
    }
    // The lit inner lips join the wall bases across the obscuring equatorial band.
    for (let i = 0; i < 1600; i++) {
      const az = rng.range(0,tau);
      const radius = rng.range(.065,.36);
      const edge = 1 - ((radius-.065)/.295)**2;
      const height = .078+.059*edge+.027*jitter(rng);
      add(radius*Math.cos(az),sign*height,.71*radius*Math.sin(az),
        rng.range(.018,.035),rng.range(.042,.20)*edge,.67,.22,.12,0);
    }
  }
  // Dim scattering from the flared disc skin indicates dust density through
  // contrast. The midplane stays much darker than the lips and has no star.
  for (let i = 0; i < 2800; i++) {
    const az = rng.range(0,tau);
    const radius = .12+.31*rng.next()**.8;
    const height = (.026+.035*(radius/.43)**2)*jitter(rng);
    const falloff = 1-(radius/.51)**2;
    add(radius*Math.cos(az),height,.71*radius*Math.sin(az),
      rng.range(.015,.031),rng.range(.040,.135)*falloff,.40,.12,.075,0);
  }
}

function mira(add: Append, rng: Rng): void {
  const star: Point = [1.12,.07,.10];
  for (let i = 0; i < 9400; i++) {
    const t = rng.next();
    const a = rng.range(0,tau);
    const w = (.102+.27*t)*(.73+.27*Math.cos(20*t-.35));
    const wave = .095*Math.sin(12*t-.7)*t+.075*Math.sin(25*t)*t;
    const edge = .32+.68*rng.next() ** .43;
    const braid = Math.sin(9*a+3*Math.PI*t);
    add(star[0]-.20-2.72*t+.046*jitter(rng),
      star[1]-.092-t*.13+wave+edge*w*Math.cos(a)+.02*jitter(rng),
      .09-.40*t+.19*Math.sin(8*t)*t+edge*w*.84*Math.sin(a),
      rng.range(.013,.036),rng.range(.046,.25)*(1-.61*t)*(.62+.38*braid**2),
      .26+.16*(1-t),.64+.12*(1-t),.87+.11*(1-t),0);
  }
  for (let i = 0; i < 2350; i++) {
    const a = rng.range(-1.70,1.70);
    const swirl = rng.range(0,tau);
    const longitudinal = .016+.008*Math.abs(a);
    add(star[0]+.26*Math.cos(a)-.113+longitudinal*jitter(rng),
      star[1]+.26*Math.sin(a)+.019*jitter(rng),star[2]+.09*Math.sin(swirl)+.051*a,
      rng.range(.011,.025),rng.range(.090,.36)*(1-.29*Math.abs(a)),.47,.80,.98,0);
  }
  light(add,rng,star,[1,.67,.37],.070,140);
}

function disc(add: Append, rng: Rng, center: Point, scale: number, angle: number,
  flattening: number, color: Point, count: number): void {
  const c = Math.cos(angle), s = Math.sin(angle);
  for (let i = 0; i < count; i++) {
    const r = rng.next() ** .86;
    const a = rng.range(0,tau);
    const u = scale*r*Math.cos(a);
    const v = scale*(flattening*r*Math.sin(a)+.065*jitter(rng));
    const lane = .052*Math.sin(u*5+angle);
    if (Math.abs(v-lane) < .022 && r>.15 && rng.next()<.72) continue;
    const arm = Math.cos(2*a-8*r);
    add(center[0]+u*c-v*s,center[1]+u*s+v*c,center[2]+.53*scale*r*Math.sin(a)+.043*jitter(rng),
      rng.range(.010,.028),rng.range(.055,.26)*(1-.75*r)*(.47+.53*arm**2),...color,0);
  }
  light(add,rng,center,color,.091*scale,115);
}

function taffy(add: Append, rng: Rng): void {
  disc(add,rng,[-1.14,-.23,-.14],.80,1.03,.28,[.99,.70,.48],3950);
  disc(add,rng,[1.08,.34,.18],.67,.82,.51,[.73,.81,.95],3190);
  // Filament families span the gap at different depths. Sparse warm knots appear
  // only near the observed bridge end, well below galactic stellar densities.
  for (let strand = 0; strand < 18; strand++) {
    const a = rng.range(0,tau);
    const extent = rng.range(.19,.50);
    const frequency = rng.range(4,11);
    const weight = rng.range(.12,.29);
    for (let i = 0; i < 590; i++) {
      const t = rng.next();
      const envelope = Math.sin(Math.PI*t)**.67;
      const ridge = Math.sin(frequency*t+a)+.32*Math.sin(21*t+2*a);
      const offset = extent*envelope*Math.cos(a)+.15*ridge*envelope;
      add(-1.10+2.10*t+.076*jitter(rng),
        -.24+.56*t+offset+.052*jitter(rng),
        -.15+.26*t+extent*envelope*Math.sin(a)+.12*ridge+.066*jitter(rng),
        rng.range(.015,.035),weight*rng.range(.14,.81)*(.57+.43*Math.cos(21*t+a)**2),
        .22+.10*(1-t),.57+.20*t,.74+.17*(1-t),0);
    }
  }
  for (const center of [[.63,.28,.18],[.51,.39,.06]] as const)
    light(add,rng,center,[.86,.78,.65],.026,24);
}

function jetInteraction(add: Append, rng: Rng): void {
  const nucleus: Point = [-.93,-.24,-.16];
  const companion: Point = [.16,.18,.13];
  const strike: Point = [.33,.10,.20];
  disc(add,rng,nucleus,.66,.64,.71,[.92,.73,.50],4300);
  disc(add,rng,companion,.53,1.15,.74,[.94,.83,.69],3500);
  light(add,rng,nucleus,[.74,.83,1],.044,94);
  light(add,rng,companion,amber,.055,65);
  for (let i = 0; i < 4200; i++) {
    const t = rng.next();
    const width = .022+.027*t;
    const ridge = .77+.23*Math.cos(15*t-.4)**2;
    add(nucleus[0]+(strike[0]-nucleus[0])*t+width*jitter(rng),
      nucleus[1]+(strike[1]-nucleus[1])*t+width*jitter(rng),
      nucleus[2]+(strike[2]-nucleus[2])*t+width*jitter(rng),
      rng.range(.011,.025),rng.range(.057,.33)*ridge,.31,.66,1,0);
  }
  light(add,rng,strike,[.52,.76,1],.086,210);
  for (let i = 0; i < 4980; i++) {
    const t = rng.next();
    const width = .035+.23*t**.85;
    const r = jitter(rng);
    add(strike[0]+1.59*t+.084*jitter(rng),
      strike[1]+.86*t+.13*Math.sin(t*5)*t+width*r,
      strike[2]-.64*t+width*jitter(rng),rng.range(.014,.038),
      rng.range(.034,.23)*(1-.68*t)*(.59+.41*Math.cos(11*t+2*r)**2),.36,.56,.90,0);
  }
}

export const reachV16Stage1Samples: Record<ReachV16Encounter, Layer> = {
  'guitar-nebula': guitar, 'red-rectangle': redRectangle, mira, taffy, '3c321': jetInteraction,
};
