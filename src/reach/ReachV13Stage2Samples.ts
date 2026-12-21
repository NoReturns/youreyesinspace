import type { Rng } from '../gen/SystemGenerator';
import { SN1993J_EPOCHS, type ReachV13Stage2Encounter } from './ReachV13Stage2';

type Append = (x: number, y: number, depth: number, size: number, weight: number,
  red: number, green: number, blue: number, channel: number) => void;
const turn = 2 * Math.PI;
const noise = (rng: Rng) => (rng.next() + rng.next() + rng.next() - 1.5) * 1.4;

function hh1177(add: Append, rng: Rng) {
  for (let i = 0; i < 8700; i++) {
    const a = rng.range(0, turn);
    const r = 0.045 + Math.sqrt(rng.next()) * 0.70;
    const arm = 0.56 + 0.44 * Math.sin(4*a + Math.log(r)*5);
    const hot = 1 - r;
    add(r*Math.cos(a), .16*r*Math.sin(a) + .21*r*Math.cos(a) + noise(rng)*(.015 + r*.04),
      .91*r*Math.sin(a), rng.range(.006,.031), rng.range(.08,.48)*arm*hot,
      1, .27 + hot*.48, .13 + hot*.40, -1);
  }
  for (const sign of [-1,1]) for (let i = 0; i < 3700; i++) {
    const t = rng.next();
    const span = sign === 1 ? 1.13 : 1.02;
    const width = .014 + .08*t*t;
    const knot = 0.23 + 0.77*Math.pow(.5+.5*Math.cos(42*t + sign),6);
    add(-sign*t*.23+noise(rng)*width, sign*(.04+t*span), sign*.25*t + noise(rng)*width,
      rng.range(.004,.028), rng.range(.09,.56)*knot, .34+.27*t,.68+.13*t,1,-1);
  }
  for (let i = 0; i < 750; i++) add(noise(rng)*.050,noise(rng)*.048,noise(rng)*.035,
    rng.range(.007,.030),rng.range(.12,.40),1,.87,.61,-1);
}

function sn1885(add: Append, rng: Rng) {
  // A bulge star field behind the remnant and a low-density foreground population.
  for (let i = 0; i < 24900; i++) {
    const x = noise(rng)*1.87;
    const y = noise(rng)*1.45;
    const foreground = i >= 23800;
    const flank = .34 + .54*Math.exp(-((x-.47)**2 + (y+.04)**2)/1.4);
    add(x,y,foreground?rng.range(.17,.54):rng.range(-.79,-.12),
      rng.range(.016,.049),rng.range(.048,.30)*flank, .98,rng.range(.59,.83),rng.range(.38,.63),-1);
  }
}

function smcx1(add: Append, rng: Rng) {
  // Donor photosphere, limb and mottling are original and phase-independent.
  for (let i = 0; i < 10100; i++) {
    const z = rng.range(-1,1);
    const a = rng.range(0,turn), r = Math.sqrt(1-z*z);
    const x = r*Math.cos(a), y = r*Math.sin(a);
    const texture = .72 + .28*Math.sin(12*x+9*y+14*z)*Math.cos(20*y-10*z);
    add(.40*x, .40*y, .40*z, rng.range(.009,.028), texture*rng.range(.08,.31),
      .38+.31*texture,.63+.24*texture,1,-1);
  }
  for (let i = 0; i < 6900; i++) {
    const a=rng.range(0,turn), r=rng.range(.07,.40);
    const warp=.68*r*Math.sin(a) + 1.04*r*r*Math.sin(2*a+.5);
    add(r*Math.cos(a), .19*r*Math.sin(a) + warp + noise(rng)*.013, .76*r*Math.sin(a),
      rng.range(.006,.024),rng.range(.09,.54)*(1-.86*r),1,rng.range(.36,.66),.24,0);
  }
  // Optically thin material above and below the disk plane can remain in
  // view when rays from the compact disk pass through the donor photosphere.
  for (const side of [-1,1]) for (let i=0;i<680;i++) {
    const t=rng.range(.25,1);
    const spread=.038+.10*t;
    add(noise(rng)*spread,side*(.18+.37*t)+noise(rng)*.04,noise(rng)*spread,
      rng.range(.012,.032),rng.range(.10,.31)*(1-.55*t),1,.56,.28,2);
  }
  for (let i = 0; i < 830; i++) add(noise(rng)*.034,noise(rng)*.032,noise(rng)*.031,
    rng.range(.006,.026),rng.range(.17,.66),.58,.91,1,1);
}

function sn1993j(add: Append, rng: Rng) {
  for (const [epoch, info] of SN1993J_EPOCHS.entries()) {
    for (let i = 0; i < 3600; i++) {
      const a=rng.range(0,turn);
      const r=info.radius*(.96 + noise(rng)*.12 + .017*Math.sin(5*a+.35*epoch));
      const hotspot=.62+.21*Math.sin(a*3+.6)+.17*Math.cos(7*a+.3);
      add(r*Math.cos(a),r*Math.sin(a)*.91+.025,r*noise(rng)*.21,
        rng.range(.009,.036),rng.range(.12,.41)*hotspot,.28+.08*epoch,.61+.06*epoch,1,epoch);
    }
  }
}

function mrk71(add: Append, rng: Rng) {
  for (let i = 0; i < 14800; i++) {
    const x=noise(rng)*1.11, y=noise(rng)*.82;
    const tx=(.77*x+.64*y), ty=(-.64*x+.77*y);
    const width=.11+.30*Math.max(0,tx);
    const wall=Math.abs(Math.abs(ty)-width);
    // The cone opens onto the diffuse host. Its interior remains much emptier than the margins.
    if(tx>0 && Math.abs(ty)<width && rng.next()<.97)continue;
    const bright=tx>0 ? Math.exp(-wall*wall/.0034)*Math.max(0,1-tx*.53):0;
    const extent=Math.max(0,1-Math.hypot(x*.55,y));
    const ripple=.61+.39*Math.sin(17*x+3*Math.cos(12*y));
    add(x,y,.09*tx+noise(rng)*(.06+Math.abs(ty)*.24),rng.range(.010,.050),
      rng.range(.035,.30)*(extent*ripple+bright*.69),.56+.36*extent,.35+.40*bright,.48+.48*bright,-1);
  }
  for (const [x,y,r] of [[-.10,-.02,.085],[-.38,.17,.11]]) for(let i=0;i<2200;i++){
    add(x+noise(rng)*r,y+noise(rng)*r,noise(rng)*r*.78,rng.range(.007,.035),
      rng.range(.08,.49),.88,.88,1,-1);
  }
}

export const reachV13Stage2Samples: Record<ReachV13Stage2Encounter,(add:Append,rng:Rng)=>void> = {
  'hh1177-disc':hh1177, 'sn1885-absorption':sn1885, 'smcx1-warp':smcx1,
  'sn1993j-radio':sn1993j, 'mrk71-channel':mrk71,
};
