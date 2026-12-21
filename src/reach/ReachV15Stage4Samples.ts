import type { Rng } from '../gen/SystemGenerator';
import type { ReachV15Stage4Encounter } from './ReachV15Stage4';

type Append = (x: number, y: number, z: number, size: number, weight: number,
  red: number, green: number, blue: number, channel: number) => void;
type Vec = readonly [number, number, number];

const tau = Math.PI * 2;
const scatter = (rng: Rng) => (rng.next() + rng.next() + rng.next() - 1.5) * 1.16;

function knot(add: Append, rng: Rng, center: Vec, extent: Vec, color: Vec,
  count: number, light: number, channel = -1): void {
  for (let i = 0; i < count; i++) {
    const a = rng.range(0, tau);
    const r = rng.next() ** 1.18;
    add(center[0] + extent[0]*r*Math.cos(a), center[1] + extent[1]*r*Math.sin(a),
      center[2] + extent[2]*scatter(rng), rng.range(.009,.023),
      light*(1-.57*r)*rng.range(.060,.28), ...color, channel);
  }
}

function infinity(add: Append, rng: Rng): void {
  // Inclined unequal rings share a contact region. Broken dust lanes and young knots
  // follow the warped rings, while the old nuclei retain a warmer colour.
  for (const [cx,cy,depth,wide,tall,phase] of [
    [-.70,-.16,-.06,.80,.59,0], [.73,.17,.04,.72,.58,1.9],
  ]) {
    for (let i = 0; i < 9700; i++) {
      const a = rng.range(0,tau);
      const radial = 1+.077*Math.sin(3*a+phase)+.037*Math.cos(5*a-phase);
      const fold = Math.sin(2*a+phase);
      const clump = .42+.58*Math.cos(7*a+1.1*Math.sin(3*a+phase))**2;
      const inRing = i < 7900;
      const r = inRing ? radial + (.09+.055*clump)*scatter(rng) : .27+.99*rng.next();
      if (inRing && Math.abs(r-radial+.055*Math.sin(6*a)) < .014 && rng.next() < .74) continue;
      const x = wide*r*Math.cos(a);
      const y = tall*r*Math.sin(a);
      const light = inRing ? (.29+.71*clump)*rng.range(.075,.34) : rng.range(.010,.056);
      const young = inRing && (i%7 < 3 || clump > .84);
      add(cx+x-.20*y,cy+.21*x+y,depth+.19*y+.075*fold+.080*scatter(rng),
        rng.range(.012,.034),light,young ? .60 : 1,young ? .72 : .67,young ? 1 : .47,-1);
    }
    for (const a of [.35,1.30,2.55,3.70,4.89,5.62]) {
      const angle = a + phase;
      const r = 1+.077*Math.sin(3*angle+phase)+.037*Math.cos(5*angle-phase);
      const x = wide*r*Math.cos(angle);
      const y = tall*r*Math.sin(angle);
      knot(add,rng,[cx+x-.20*y,cy+.21*x+y,depth+.19*y+.075*Math.sin(2*angle+phase)],
        [.105,.061,.070],[.74,.80,1],165,.62);
    }
    knot(add,rng,[cx,cy,depth],[.29,.205,.10],[1,.58,.36],1670,.76);
    knot(add,rng,[cx,cy,depth+.025],[.086,.065,.04],[1,.78,.52],380,.79);
  }
  for (let i = 0; i < 4900; i++) {
    const t = rng.range(-1,1);
    const strand = i%3;
    const x = -.25*t+.10*Math.sin(4*t)+(strand-1)*(.067+.041*t);
    const y = .13+.49*t;
    const z = .13+.17*t+.075*Math.sin(6*t+strand);
    const ridge = (.38+.62*Math.cos(9*t+strand)**2)*(1-.69*Math.abs(t)**1.6);
    add(x+.071*scatter(rng),y+.103*scatter(rng),z+.10*scatter(rng),
      rng.range(.015,.041),ridge*rng.range(.046,.30),1,.43+.18*(strand === 1 ? 1 : 0),.49,-1);
  }
  knot(add,rng,[.025,.23,.24],[.111,.154,.086],[1,.79,.62],490,.67);
  knot(add,rng,[.13,-.13,.20],[.095,.064,.077],[.74,.79,1],290,.57);
}

function leda(add: Append, rng: Rng): void {
  // Rounded, perturbed boxy isophotes taper continuously into a diffuse halo.
  for (let i = 0; i < 14800; i++) {
    const a = rng.range(0,tau);
    const c = Math.cos(a), s = Math.sin(a);
    const falloff = rng.next() ** .68;
    const n = 3.8 + .58*falloff;
    const box = (Math.abs(c)**n+Math.abs(s)**n)**(-1/n);
    const edge = 1+.049*Math.sin(3*a+.4)+.033*Math.sin(7*a)+.017*Math.cos(13*a);
    const r = box*edge*falloff;
    const x = 1.19*r*c + .040*scatter(rng);
    const y = .72*r*s + .037*scatter(rng);
    add(x+.13*y,y-.13*x,.34*(1-.72*falloff)*scatter(rng)+.09*y,
      rng.range(.013,.036),rng.range(.025,.21)*(1-.76*falloff**1.8),1,.76,.54,-1);
  }
  for (let i = 0; i < 5100; i++) {
    const x = .77*scatter(rng);
    const y = -.33*x + (.027+.048*Math.exp(-9*x*x))*scatter(rng);
    const dust = Math.abs(y+.33*x-.010*Math.sin(14*x)) < .010;
    if (dust && rng.next() < .83) continue;
    add(x,y,.11+.26*scatter(rng),rng.range(.009,.023),rng.range(.070,.32)*(1-.68*Math.abs(x)),
      1,.86,.73,-1);
  }
}

function wake(add: Append, rng: Rng): void {
  knot(add,rng,[-1.30,-.26,-.04],[.25,.20,.15],[.88,.74,.64],2250,.55);
  for (let i = 0; i < 9500; i++) {
    const t = rng.next();
    const spread = .043+.036*Math.sin(Math.PI*t);
    const x = -1.15+2.54*t;
    const y = -.23+.37*t+.028*Math.sin(11*t);
    const band = .60+.40*Math.cos(13*t+1.6*Math.sin(6*t))**2;
    const light = band*(.14+.76*t);
    const oxygen = i%9 < 4;
    add(x+.055*scatter(rng),y+spread*scatter(rng),.15+.22*t+.09*scatter(rng),
      rng.range(.010,.024),light*rng.range(.065,.31),oxygen ? .39 : .97,oxygen ? .81 : .66,oxygen ? .83 : .46,-1);
  }
  // The terminal arc and knot depict line emission. There is no black-hole sprite.
  for (let i = 0; i < 2300; i++) {
    const y = rng.range(-.20,.20);
    const x = 1.50-2.4*y*y+.038*scatter(rng);
    add(x,.125+y,.34+.22*y+.057*scatter(rng),rng.range(.012,.034),
      rng.range(.065,.27)*(1-2.9*Math.abs(y)),.43,.94,.89,-1);
  }
  knot(add,rng,[1.43,.125,.35],[.120,.077,.06],[.62,1,.92],980,.72);
}

function fireworksCandidate(add: Append, rng: Rng): void {
  for (let i = 0; i < 13500; i++) {
    const arm = i%7 < 5;
    const r = rng.next()**(arm ? .79 : 1.37);
    const a = arm ? (i%4)*tau/4+4.0*Math.log(r+.18)+.34*scatter(rng) : rng.range(0,tau);
    const x = 1.37*r*Math.cos(a);
    const y = .94*r*Math.sin(a);
    const young = arm ? .39+.55*r : .11;
    if (arm && Math.sin(19*r+5*a)>.61 && rng.next()<.54) continue;
    add(-.28+x-.14*y,.10+.14*x+y,-.17+.27*y+.074*scatter(rng),
      rng.range(.012,.030),rng.range(.038,.22)*(1-.58*r),
      1-.39*young,.68+.13*young,.47+.51*young,-1);
  }
  for (const p of [[-.87,.40,.03],[-.77,-.36,.07],[.37,.45,.09],[.62,-.09,.09],[.04,-.52,.01]] as const) {
    knot(add,rng,p,[.093,.060,.065],[.94,.50,.54],220,.54);
  }
  // The persistent host is channel -1. Only the localized source changes bands.
  knot(add,rng,[.37,-.29,.15],[.032,.032,.022],[1,.91,.78],140,1.08,0);
  add(.37,-.29,.16,.077,.83,1,.95,.87,0);
  add(.37,-.29,.16,.125,.18,1,.74,.58,0);
  knot(add,rng,[.37,-.29,.16],[.072,.052,.035],[1,.54,.18],380,.73,1);
  add(.37,-.29,.17,.065,.45,1,.60,.20,1);
}

const cavities = [
  [-.43,.08,.08,.35,.24], [-.12,.31,.13,.20,.15], [.19,-.06,.09,.25,.17],
] as const;

function dwarfCavities(add: Append, rng: Rng): void {
  for (let i = 0; i < 8700; i++) {
    const a = rng.range(0,tau), r = rng.next()**.71;
    const x = 1.35*r*Math.cos(a)+.11*Math.sin(3*a);
    const y = .76*r*Math.sin(a)-.29*x+.08*scatter(rng);
    add(x,y,-.21+.20*r*Math.sin(a)+.13*scatter(rng),rng.range(.012,.034),
      rng.range(.015,.13)*(1-.55*r),.75,.83,1,-1);
  }
  for (const [cx,cy,cz,wide,tall] of cavities) {
    for (let i = 0; i < 2340; i++) {
      const a = rng.range(0,tau);
      const r = 1+.13*Math.sin(3*a+cx*7)+.068*Math.sin(8*a)+.11*scatter(rng);
      const x = wide*r*Math.cos(a), y = tall*r*Math.sin(a);
      const weave = .24+.76*Math.cos(5*a+1.4*Math.sin(3*a))**2;
      add(cx+x,cy+y+.26*x,cz+.13*Math.sin(a)+.084*scatter(rng),rng.range(.012,.037),
        rng.range(.045,.32)*weave,.96,.37+.15*weave,.48+.16*weave,-1);
    }
  }
  for (const [x,y,z,r] of [[-.68,-.04,.17,.082],[-.25,-.12,.23,.060],[.42,-.24,.21,.13],
    [.58,-.35,.19,.096],[.69,-.23,.25,.073],[.36,-.40,.18,.055]]) {
    knot(add,rng,[x,y,z],[r,r*.68,r*.6],[1,.45,.51],395,.86);
    knot(add,rng,[x,y,z+.027],[r*.38,r*.27,r*.24],[.71,.85,1],115,.81);
  }
  knot(add,rng,[-.45,.045,.27],[.064,.053,.034],[.66,.83,1],205,.60);
}

function starburst(add: Append, rng: Rng): void {
  for (let i = 0; i < 14300; i++) {
    const a = rng.range(0,tau), r = rng.next()**.87;
    const shape = 1+.19*Math.sin(3*a+.7)+.09*Math.cos(7*a);
    const x = 1.28*r*shape*Math.cos(a);
    const y = .56*r*shape*Math.sin(a)+.29*x+.19*Math.sin(2.4*x);
    const lane = .25*x+.12*Math.sin(7*x);
    if (Math.abs(y-lane)<.044 && rng.next()<.74) continue;
    const blue = rng.next() < .23+.22*(1-r);
    add(x,y,-.19+.26*Math.sin(a)*r+.14*scatter(rng),rng.range(.010,.030),
      rng.range(.034,.23)*(1-.48*r),blue ? .59 : 1,blue ? .77 : .79,blue ? 1 : .57,-1);
  }
  for (let i = 0; i < 4080; i++) {
    const t = rng.next();
    const strand = i%6;
    const x = -.83+strand*.30 + (.26*Math.sin(5.8*t+strand)+.20*t)*(strand%2 ? 1 : -1);
    const dir = strand%3 < 2 ? 1 : -1;
    const y = .31*x+dir*(.11+.78*t)+.083*Math.sin(13*t+strand);
    add(x+.068*scatter(rng),y+.102*scatter(rng),.05+.12*t+.093*scatter(rng),
      rng.range(.011,.028),rng.range(.035,.19)*(1-.65*t),.91,.31,.36,-1);
  }
  for (const [x,y,z,r] of [[-.35,.03,.22,.081],[-.23,.04,.24,.071],[.32,.20,.24,.105]]) {
    knot(add,rng,[x,y,z],[r,r*.86,r*.55],[.52,.72,1],850,.96);
    knot(add,rng,[x,y,z+.013],[r*.54,r*.49,r*.33],[.89,.94,1],270,.94);
    add(x,y,z+.02,r*.48,.45,.88,.94,1,-1);
  }
}

export const reachV15Stage4Samples: Record<ReachV15Stage4Encounter, (add: Append, rng: Rng) => void> = {
  'infinity-rings': infinity, 'leda074886-box': leda, 'rbh1-wake': wake,
  'n6946bh1-fade': fireworksCandidate, 'ngc4214-cavities': dwarfCavities, 'ngc1569-clusters': starburst,
};
