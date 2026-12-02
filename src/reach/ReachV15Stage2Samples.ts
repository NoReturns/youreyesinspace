import type { Rng } from '../gen/SystemGenerator';
import type { ReachV15Stage2Encounter } from './ReachV15Stage2';

type Append = (x: number, y: number, z: number, size: number, weight: number,
  red: number, green: number, blue: number, channel: number) => void;
type Vec = readonly [number, number, number];

const tau = 2 * Math.PI;
const noise = (rng: Rng) => (rng.next() + rng.next() + rng.next() - 1.5) * 1.15;

function disc(add: Append, rng: Rng, center: Vec, radius: number,
  tilt: number, angle: number, phase: number, count: number): void {
  const cos = Math.cos(angle), sin = Math.sin(angle);
  for (let i = 0; i < count; i++) {
    const spreading = i % 5 < 3;
    const r = rng.next() ** (spreading ? .77 : 1.45);
    const a = spreading ? phase + Math.PI * (i % 2) + 3.15 * Math.log(r + .21)
      + (.29 + .14 * (1-r)) * noise(rng) : rng.range(0, tau);
    const x = r * Math.cos(a);
    const y = tilt * r * Math.sin(a) + (.03 + .05 * (1-r)) * noise(rng);
    const armLight = .6 + .4 * Math.sin(r * 23 + a * 7) ** 2;
    const young = spreading ? r * .75 : r * .2;
    add(center[0] + radius*(x*cos-y*sin), center[1] + radius*(x*sin+y*cos),
      center[2] + radius*(.52*Math.sqrt(1-tilt*tilt)*r*Math.sin(a) + .06*noise(rng)),
      radius*rng.range(.016,.038),(.36+.64*(1-r))*armLight*rng.range(.064,.27),
      1-.29*young,.72+.19*young,.48+.50*young,-1);
  }
}

function knot(add: Append, rng: Rng, center: Vec, width: number, tint: Vec, intensity: number, count: number): void {
  for (let i = 0; i < count; i++) {
    const a = rng.range(0, tau);
    const r = rng.next() ** .70;
    const irregular = 1 + .16 * Math.sin(3*a) + .09 * noise(rng);
    add(center[0] + width*r*irregular*Math.cos(a), center[1] + width*.78*r*irregular*Math.sin(a),
      center[2] + width*.48*noise(rng),rng.range(.012,.025),intensity*(1-.48*r)*rng.range(.064,.31),
      tint[0],tint[1],tint[2],0);
  }
}

function splash(add: Append, rng: Rng): void {
  disc(add,rng,[-.36,.73,-.11],.62,.66,.49,.6,4050);
  disc(add,rng,[.36,.79,-.35],.46,.80,-.38,1.75,2830);
  disc(add,rng,[.31,-.84,.12],.53,.61,-.60,.08,3930);
  for (let i = 0; i < 1900; i++) {
    const t = rng.next();
    const width = .095 + .073 * t;
    const x = -.22 + .48*t + .11*Math.sin(3.4*t);
    add(x + width*noise(rng), .55 - 1.17*t + .054*noise(rng), -.16+.31*t+.12*noise(rng),
      rng.range(.013,.031),rng.range(.032,.12)*(.72+.28*Math.cos(t*21)**2),.76,.43,.65,0);
  }
  for (const [index,t] of [.10,.25,.40,.61,.76,.89].entries()) {
    const x = -.22 + .48*t + .11*Math.sin(3.4*t) + .025*(index%2 ? 1 : -1);
    knot(add,rng,[x,.55-1.17*t,-.16+.31*t],.056+.025*t,[.67+.18*t,.76-.20*t,1-.16*t],
      .90+.32*t,195+index*13);
  }
}

function jellyfish(add: Append, rng: Rng): void {
  disc(add,rng,[-.94,.12,.02],.61,.60,-.71,-.32,5700);
  for (let arm = 0; arm < 7; arm++) {
    const lane = arm-3;
    const length = [1.53,2.03,2.12,2.28,1.82,1.93,1.62][arm];
    const angle = .32 + arm*.49;
    const tint: Vec = arm%3 === 0 ? [.90,.34,.58] : [.72,.41,.73];
    for (let i = 0; i < 860; i++) {
      const t = rng.next();
      const fork = i%6 === 0 ? .31*Math.max(0,t-.42) : 0;
      const width = .042+.032*t;
      const x = -.75 + length*t + .085*Math.sin(5.8*t+angle)*t;
      const y = lane*(.11+.19*t) + .14*Math.sin(t*5.8+angle)*t - .41*t*t + fork;
      const streaks = .24+.76*Math.sin(18*t+angle+.5*Math.sin(8*t))**2;
      add(x+width*noise(rng),y+width*noise(rng),
        -.08+.14*lane*t+.17*Math.sin(t*3.9+angle)+.095*noise(rng),
        rng.range(.014,.031),rng.range(.057,.248)*streaks*(1-.59*t),...tint,0);
    }
    for (const t of [.22,.42,.65,.83]) {
      const x=-.75+length*t+.085*Math.sin(5.8*t+angle)*t;
      const y=lane*(.11+.19*t)+.14*Math.sin(t*5.8+angle)*t-.41*t*t;
      knot(add,rng,[x,y,-.08+.14*lane*t+.17*Math.sin(t*3.9+angle)],.030+.018*(1-t),
        [.91,.66,.88],.57,74);
    }
  }
}

function fireballs(add: Append, rng: Rng): void {
  disc(add,rng,[-1.02,.27,.05],.43,.80,-.27,1.44,4300);
  const heads = [
    [-.62,.20,.01,.074],[-.39,.16,-.08,.062],[-.19,.29,.08,.084],[.04,.12,.11,.052],
    [.22,-.01,.11,.073],[.48,.09,.19,.058],[.64,-.16,-.11,.077],[.88,-.13,-.10,.060],
    [1.04,-.34,.06,.065],[1.25,-.27,.10,.055],
  ];
  for (const [index,[x,y,z,width]] of heads.entries()) {
    const tint: Vec = index%3 === 1 ? [.61,.83,1] : [.80,.89,1];
    knot(add,rng,[x,y,z],width,tint,.97,255);
    knot(add,rng,[x+.026,y-.02,z+.024],width*.49,[.91,.61,.83],.48,105);
    for (let i = 0; i < 260; i++) {
      const t = rng.next();
      const streak = .17 + .04 * (index%4);
      const scatter = width*(.24+.34*t);
      add(x-streak*t+scatter*noise(rng),y+.10*t+.024*Math.sin(3*t)+scatter*noise(rng),
        z-.14*t+.05*noise(rng),rng.range(.012,.025),rng.range(.037,.16)*(1-.73*t),.57,.76,1,0);
    }
  }
}

function cocoon(add: Append, rng: Rng): void {
  disc(add,rng,[-.62,-.28,.11],.80,.49,.42,.25,6550);
  disc(add,rng,[.89,.42,-.22],.39,.72,-.39,1.34,2930);
  for (let i = 0; i < 3250; i++) {
    const t = rng.next();
    const width = .11+.085*Math.sin(Math.PI*t);
    const x = -.31 + .97*t;
    const y = -.06 + .47*t - .11*Math.sin(Math.PI*t);
    const density = .56+.44*Math.sin(t*15+.8)**2;
    add(x+.102*noise(rng),y+width*noise(rng),.08-.21*t+.085*noise(rng),
      rng.range(.013,.030),rng.range(.039,.13)*density,.87,.60,.63,0);
  }
  for (const [x,y,z,r] of [[-.49,-.22,.11,.08],[-.33,-.08,.14,.072],[-.08,.01,.09,.061],
    [.14,.07,.05,.046],[.39,.21,-.02,.062],[.58,.36,-.10,.068],[.75,.44,-.18,.065],[.96,.35,-.24,.075]]) {
    knot(add,rng,[x,y,z],r,[.99,.58,.69],.90,180);
  }
}

function mice(add: Append, rng: Rng): void {
  disc(add,rng,[-.34,-.44,.13],.44,.34,.76,.71,3690);
  disc(add,rng,[.42,-.63,-.15],.50,.77,-.26,1.73,4010);
  for (let i = 0; i < 1200; i++) {
    const t = rng.next();
    add(-.22+.48*t+.095*noise(rng),-.45-.15*t+.085*noise(rng),
      .08-.26*t+.07*noise(rng),rng.range(.013,.029),rng.range(.034,.11),.87,.72,.65,0);
  }
  for (let i = 0; i < 3500; i++) {
    const t = rng.next();
    const width = .058 + .065 * t;
    const x = -.34 - .73*t - .12*t*t;
    const y = -.25 + 1.63*t;
    const condensations = .55+.45*Math.sin(21*t+.6)**2;
    add(x+width*noise(rng),y+.052*noise(rng),
      .10-.40*t+.16*Math.sin(t*2.4)+.075*noise(rng),rng.range(.014,.032),
      rng.range(.055,.22)*condensations*(1-.49*t),.66,.79,1,0);
  }
  for (let i = 0; i < 3380; i++) {
    const t = rng.next();
    const x = .43 + .89*Math.sin(1.5*t) - .29*t*t;
    const y = -.61 - .10*Math.sin(3.5*t) + 1.47*t*t;
    const width = .075+.115*t;
    add(x+width*noise(rng),y+width*.72*noise(rng),
      -.12+.65*t+.15*noise(rng),rng.range(.014,.032),
      rng.range(.043,.16)*(1-.45*t),.90,.71,.59,0);
  }
}

export const reachV15Stage2Samples: Record<ReachV15Stage2Encounter, (add: Append, rng: Rng) => void> = {
  'arp194-splash': splash, 'jo206-tendrils': jellyfish, 'ic3418-fireballs': fireballs,
  'ngc4490-bridge': cocoon, 'ngc4676-mice': mice,
};
