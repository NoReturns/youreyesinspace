import type { Rng } from '../gen/SystemGenerator';
import type { ReachV13Stage4Encounter } from './ReachV13Stage4';

type Append = (x: number, y: number, z: number, size: number, weight: number,
  red: number, green: number, blue: number, channel: number) => void;
const turn = Math.PI * 2;
const scatter = (rng: Rng) => (rng.next()+rng.next()+rng.next()-1.5)*1.55;

function frb(add: Append, rng: Rng): void {
  for (let i=0; i<13_900; i++) {
    const a=rng.range(0,turn), z=rng.range(-1,1);
    const r=rng.next()**1.45*.86, xy=r*Math.sqrt(1-z*z);
    add(.286+xy*Math.cos(a),.80*xy*Math.sin(a),z*r,rng.range(.009,.025),
      rng.range(.08,.37)*(1-r*.71),1,.82,.61,-1);
  }
  // Open astrometric marks around the measured source, with slowly replayed detections.
  for (let i=0; i<690; i++) {
    const a=turn*i/690, radius=.10+scatter(rng)*.008;
    if (Math.abs(Math.cos(a*2))>.76)
      add(radius*Math.cos(a),radius*Math.sin(a),.04,rng.range(.010,.017),.50,.40,.73,1,-2);
  }
  for (let ring=0; ring<3; ring++) for (let i=0; i<540; i++) {
    const a=rng.range(0,turn), r=.16+.085*ring+scatter(rng)*.007;
    add(r*Math.cos(a),r*Math.sin(a),.045+ring*.013,rng.range(.009,.019),rng.range(.18,.38),.45,.60,1,ring);
  }
}

function circinus(add: Append, rng: Rng): void {
  const warpedHeight = (x: number) => .64*x*x*x-.09*x;
  for (let i=0; i<6200; i++) {
    const a=rng.range(0,turn), r=rng.range(.13,1.05), x=r*Math.cos(a);
    add(x,warpedHeight(x)+scatter(rng)*(.03+.075*r)+.18*r*Math.sin(a),r*Math.sin(a),
      rng.range(.018,.046),rng.range(.02,.15),.85,.52,.33,-1);
  }
  for (let i=0; i<1300; i++) {
    const y=rng.range(.12,.88)*(i%2?1:-1);
    add(scatter(rng)*(.07+Math.abs(y)*.28),y,scatter(rng)*.19,
      rng.range(.009,.021),rng.range(.04,.15),.84,.81,.71,-1);
  }
  for (let spot=0; spot<52; spot++) {
    const outflow=spot>=28;
    const x=outflow?scatter(rng)*.54:rng.range(.13,.47)*(spot%2?1:-1);
    const y=outflow?rng.range(.23,.96)*(spot%2?1:-1):warpedHeight(x)+scatter(rng)*.026;
    const z=outflow?scatter(rng)*.33:rng.range(-.15,.15);
    const v=outflow?z*.9:Math.sign(x)*.35/Math.sqrt(Math.abs(x));
    const red=v>=0, saturation=Math.min(1,Math.abs(v)*1.85);
    for (let i=0; i<52; i++)
      add(x+scatter(rng)*.019,y+scatter(rng)*.016,z+scatter(rng)*.016,
        rng.range(.007,.017),rng.range(.09,.43),red?1:.26+.52*(1-saturation),
        .70-.32*saturation,red?.29+.52*(1-saturation):1,outflow?1:0);
  }
}

function boomerang(add: Append, rng: Rng): void {
  for (let i=0; i<9100; i++) {
    const y=rng.range(.035,.94)*(i%2?1:-1), a=rng.range(0,turn), t=Math.abs(y);
    const r=(.028+.29*Math.sin(t*Math.PI*.67))*(1+scatter(rng)*.17);
    add(r*Math.cos(a)+.14*y,y, r*Math.sin(a)*.65,
      rng.range(.010,.025),rng.range(.06,.36)*(1-.46*t),1,.69,.40,-1);
  }
  for (let i=0; i<11_000; i++) {
    const a=rng.range(0,turn), z=rng.range(-1,1), r=rng.range(.70,1.14);
    const h=Math.sqrt(1-z*z)*r;
    add(h*Math.cos(a)*.75-.09*z,z*r*1.14,h*Math.sin(a)*.57,
      rng.range(.012,.030),rng.range(.04,.23)*(.65+.35*Math.cos(a*3+z*7)),.29,.63,.96,0);
  }
  for (let i=0; i<490; i++)
    add(scatter(rng)*.09,scatter(rng)*.017,scatter(rng)*.055,rng.range(.008,.018),
      rng.range(.10,.39),.90,.73,.54,-1);
}

function fermi(add: Append, rng: Rng): void {
  // Thin stellar disc and bar provide the Galactic plane against the interpreted lobes.
  for (let i=0; i<8700; i++) {
    const a=rng.range(0,turn), r=rng.next()**1.18*1.82;
    const x=r*Math.cos(a), z=r*Math.sin(a);
    add(x,.075*x+scatter(rng)*(.035+.07*(1-r*.5)),z,
      rng.range(.008,.029),rng.range(.03,.25)*(1-r*.42),1,.78,.54,-1);
  }
  for (let i=0; i<7500; i++) {
    const a=rng.range(0,turn), y=rng.range(.10,1)*(i%2?1:-1), t=Math.abs(y);
    const r=(.13+.47*Math.sin(Math.PI*t))*(i%3?rng.range(.76,1):rng.range(.22,.78));
    add(r*Math.cos(a)+.085*y,y*.99,r*Math.sin(a)*.75,
      rng.range(.012,.025),rng.range(.023,.17)*(1-.35*t),.58,.40,.92,0);
  }
}

function counterrotation(add: Append, rng: Rng): void {
  for (let i=0; i<6500; i++) {
    const a=rng.range(0,turn), r=rng.next()**1.6*.55;
    add(r*Math.cos(a),scatter(rng)*r*.29,r*Math.sin(a),rng.range(.009,.037),
      rng.range(.04,.26)*(1-r),1,.86,.64,-1);
  }
  for (const stream of [1,2]) {
    for (let i=0; i<5500; i++) {
      const a=rng.range(0,turn), r=rng.next()**.68*1.28;
      add(r*Math.cos(a),scatter(rng)*(.028+.024*r),r*Math.sin(a),rng.range(.007,.025),
        rng.range(.04,.25)*(1-r*.54),stream===1?.28:1,stream===1?.68:.50,stream===1?1:.29,stream);
    }
    // Same disc and radii, phase-offset markers make the opposing motion legible.
    for (let arrow=0; arrow<6; arrow++) for (let i=0; i<115; i++) {
      const angle=arrow*turn/6+.39*stream, r=.71+.12*(arrow%2);
      const tail=rng.next(), a=angle-(stream===1?1:-1)*.19*tail;
      const width=(.05*Math.max(0,1-Math.abs(tail-.23)*3.4)+.006)*scatter(rng);
      add((r+width)*Math.cos(a),.055,(r+width)*Math.sin(a),rng.range(.009,.023),
        rng.range(.18,.56)*(1-tail*.55),stream===1?.31:1,stream===1?.77:.56,stream===1?1:.31,stream+2);
    }
  }
}

export const reachV13Stage4Samples: Record<ReachV13Stage4Encounter,(add: Append, rng: Rng) => void> = {
  'frb-cluster': frb, 'circinus-masers': circinus, 'boomerang-outflow': boomerang,
  'fermi-bubbles': fermi, 'ngc4550-counterrotation': counterrotation,
};
