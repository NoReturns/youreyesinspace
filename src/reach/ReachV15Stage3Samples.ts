import type { Rng } from '../gen/SystemGenerator';
import type { ReachV15Stage3Encounter } from './ReachV15Stage3';

type Append = (x: number, y: number, z: number, size: number, weight: number,
  red: number, green: number, blue: number, channel: number) => void;
type Vec = readonly [number, number, number];

const tau = 2 * Math.PI;
const noise = (rng: Rng) => (rng.next() + rng.next() + rng.next() - 1.5) * 1.15;

function core(add: Append, rng: Rng, center: Vec, radius: number, color: Vec,
  weight: number, points: number, channel: number): void {
  for (let i = 0; i < points; i++) {
    const t = rng.next() ** .72;
    const a = rng.range(0,tau);
    add(center[0]+radius*t*Math.cos(a),center[1]+radius*.74*t*Math.sin(a),center[2]+radius*.5*noise(rng),
      rng.range(.010,.019),weight*(1-.48*t)*rng.range(.09,.30),...color,channel);
  }
}

function beamedTde(add: Append, rng: Rng): void {
  core(add,rng,[-.72,-.13,-.06],.32,[.81,.65,.52],.31,1390,-1);
  core(add,rng,[-.71,-.13,.15],.037,[.69,.83,1],.92,88,0);
  add(-.71,-.13,.16,.050,.46,.76,.89,1,0);
  add(-.71,-.13,.16,.069,.095,.49,.69,1,0);
  // The observed source is unresolved. A taper in brightness depicts a beamed jet schematically.
  for (let i = 0; i < 6670; i++) {
    const t = rng.next();
    const spread = .026+.10*t;
    const x = -.69 + 1.98*t;
    const y = -.13+.52*t+.044*Math.sin(13*t)*t;
    const light = (.77*Math.exp(-1.87*t)+.15) * (.48+.52*Math.cos(22*t+1.4*Math.sin(t*6))**2);
    add(x+.065*noise(rng),y+spread*noise(rng),
      .14+.56*t+.11*Math.sin(8*t)+spread*noise(rng),rng.range(.013,.036),
      light*rng.range(.06,.40),.39+.39*(1-t),.67+.18*(1-t),1,1);
  }
  for (const t of [.22,.47,.71]) {
    core(add,rng,[-.69+1.98*t,-.13+.52*t+.044*Math.sin(13*t)*t,.14+.56*t+.11*Math.sin(8*t)],
      .054+.024*t,[.62,.72,1],.68-.31*t,125,1);
  }
}

function bubbles(add: Append, rng: Rng): void {
  for (let i = 0; i < 8520; i++) {
    const a = rng.range(0,tau);
    const r = rng.next() ** .83;
    const x = 1.68*r*Math.cos(a);
    const disc = .095*x+.012;
    const y = disc + .112*r*Math.sin(a) + (.036+.075*(1-r))*noise(rng);
    const dust = Math.abs(y-disc) < .028+.013*Math.sin(11*x);
    if (dust && rng.next()>.18) continue;
    add(x,y,.30*r*Math.sin(a)+.04*noise(rng),rng.range(.012,.029),
      rng.range(.046,.24)*(.36+.64*(1-r)),.97,.72+.12*r,.48+.33*r,-1);
  }
  for (const sign of [1,-1]) {
    const strong = sign === 1;
    for (let i = 0; i < (strong ? 4210 : 3010); i++) {
      const a = rng.range(0,tau);
      const edge = 1+.085*Math.sin(3*a+sign)+.055*Math.sin(9*a+1.2);
      const r = edge + .09*noise(rng);
      const y = sign*((strong ? .54 : .44) + (strong ? .47 : .37)*r*Math.sin(a));
      const waist = .66+.33*Math.min(1,Math.abs(y)/.66);
      const x = (strong ? .17 : -.13)*Math.abs(y)+(strong ? .43 : .37)*r*Math.cos(a)*waist;
      const rib = .46+.54*Math.sin(5*a+Math.sin(7*a))**2;
      add(x,y,-.07+.27*Math.cos(2*a)+.10*noise(rng),rng.range(.014,.032),
        rng.range(.045,.265)*rib*(strong ? 1 : .65),.64,.39,.92,0);
    }
  }
}

function pictor(add: Append, rng: Rng): void {
  core(add,rng,[-.66,-.03,-.02],.22,[.97,.76,.58],.69,1910,-1);
  core(add,rng,[-.66,-.03,.07],.030,[.81,.73,1],.73,66,0);
  // Broad radio lobes give scale. The far western end carries a narrow terminal shock.
  for (const [x,y,z,wide,tall,brightness] of [
    [-1.16,-.18,-.20,.51,.31,.65],[.64,.27,-.16,1.08,.48,.85],
  ]) {
    for (let i = 0; i < 4300; i++) {
      const a=rng.range(0,tau);
      const r=Math.sqrt(rng.next())*(1+.10*Math.sin(3*a));
      const along=wide*r*Math.cos(a);
      add(x+along,y+.21*along+tall*r*Math.sin(a),
        z+.22*noise(rng)*(1-.57*r),rng.range(.019,.043),brightness*(1-r*.65)*rng.range(.019,.091),
        .19,.53,.66,0);
    }
  }
  for (let i = 0; i < 3260; i++) {
    const t=rng.next();
    const width=.021+.034*t;
    const knot=.48+.52*Math.cos(19*t+Math.sin(6*t))**2;
    add(-.64+2.07*t+.041*noise(rng),-.03+.47*t+.034*Math.sin(6*t)+width*noise(rng),
      .05+.22*t+width*noise(rng),rng.range(.013,.026),rng.range(.066,.24)*knot*(1-.47*t),
      .73,.51,1,0);
  }
  for (let i = 0; i < 1660; i++) {
    const a=rng.range(-1.01,1.04);
    const r=.20+.057*noise(rng);
    add(1.27+r*Math.cos(a),.43+1.11*r*Math.sin(a),.29+.088*noise(rng),
      rng.range(.015,.036),rng.range(.088,.30)*(.70+.30*Math.cos(a)**2),
      .80,.62,1,0);
  }
  core(add,rng,[1.46,.43,.30],.066,[.87,.76,1],.66,200,0);
}

function holmberg(add: Append, rng: Rng): void {
  // Lopsided optical filaments provide context for the compact radio components.
  for (let i=0; i<10400; i++) {
    const a=rng.range(0,tau);
    const patch=.46+.23*Math.cos(3*a+.6)+.19*Math.sin(6*a);
    if (rng.next()>patch+.21) continue;
    const r=(.89+.11*Math.cos(3*a)+.068*Math.sin(8*a))*(.47+.53*rng.next()**.7)+.08*noise(rng);
    const x=1.10*r*Math.cos(a)+.12*Math.sin(2*a);
    const y=.77*r*Math.sin(a)+.17*x;
    add(x,y,-.12+.32*Math.cos(a)+.12*noise(rng),
      rng.range(.014,.033),rng.range(.055,.235)*(.63+.37*Math.cos(a*6)**2),
      .86,.43+.12*patch,.58+.12*patch,-1);
  }
  for (const [x,y,z,width,brightness] of [[-.44,.20,.08,.080,.82],[.01,.04,.19,.054,.92],[.48,-.16,.28,.093,.77]]) {
    core(add,rng,[x,y,z],width,[.31,.78,1],brightness,490,0);
    core(add,rng,[x,y,z],width*.45,[.57,.86,1],brightness*.65,115,0);
  }
  add(.01,.04,.22,.039,.51,1,.89,.73,0);
}

function cow(add: Append, rng: Rng): void {
  // A persistently visible, inclined host with the transient offset from its nucleus.
  for (let i=0; i<10900; i++) {
    const arm=i%5<3;
    const r=rng.next()**(arm ? .88 : 1.49);
    const a=arm ? .51+(i%2)*Math.PI+3.1*Math.log(r+.21)+.38*noise(rng) : rng.range(0,tau);
    const x=1.10*r*Math.cos(a);
    const y=.69*r*Math.sin(a)+.060*noise(rng);
    const young=arm ? r : .26*r;
    const arms=.59+.41*Math.cos(21*r+5*a)**2;
    add(-.26+.94*x+.34*y,.09-.34*x+.94*y,-.17+.25*r*Math.sin(a)+.095*noise(rng),
      rng.range(.011,.030),rng.range(.062,.257)*arms*(.38+.62*(1-r)),
      .98-.27*young,.74+.16*young,.47+.44*young,-1);
  }
  for (const [x,y,z] of [[-.88,.27,.04],[-.60,-.24,.06],[.39,.29,.05],[.67,-.22,.12]]) {
    core(add,rng,[x,y,z],.059,[.91,.57,.72],.64,165,-1);
  }
  core(add,rng,[.29,-.25,.25],.031,[.70,.84,1],1.15,160,0);
  add(.29,-.25,.26,.055,.87,.78,.89,1,0);
  add(.29,-.25,.26,.107,.16,.47,.66,1,0);
}

export const reachV15Stage3Samples: Record<ReachV15Stage3Encounter, (add: Append, rng: Rng) => void> = {
  'at2022cmc-beamed': beamedTde, 'ngc3079-bubbles': bubbles, 'pictora-hotspot': pictor,
  'holmberg2x1-knots': holmberg, 'at2018cow-decay': cow,
};
