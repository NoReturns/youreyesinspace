import type { Rng } from '../gen/SystemGenerator';
import type { ReachV13Stage3Encounter } from './ReachV13Stage3';

type Append = (x:number,y:number,depth:number,size:number,weight:number,
  red:number,green:number,blue:number,channel:number)=>void;
const turn = Math.PI * 2;
const cloud = (rng:Rng)=>(rng.next()+rng.next()+rng.next()-1.5)*1.55;

function s26(add:Append,rng:Rng):void {
  // The boundary of a prolate cocoon, with weaker emission around the waist.
  for(let i=0;i<9200;i++){
    const x=rng.range(-1.06,1.06), a=rng.range(0,turn);
    const radial=Math.sqrt(Math.max(0,1-(x/1.10)**2))*(.35+.10*Math.cos(a*2));
    const scatter=cloud(rng)*.055;
    add(x, .20*x+(radial+scatter)*Math.cos(a), (radial+scatter)*Math.sin(a),
      rng.range(.008,.028),rng.range(.07,.35)*(.43+.57*Math.abs(x)),1,.40,.29,-1);
  }
  for (const side of [-1,1]) {
    for(let i=0;i<3300;i++){
      const t=rng.next(), x=side*(.08+.82*t);
      const width=.014+.018*t;
      add(x,.20*x+cloud(rng)*width,cloud(rng)*width,
        rng.range(.005,.020),rng.range(.09,.44),.46,.75,1,-1);
    }
    for(let i=0;i<1700;i++){
      const x=side*(side>0?.94:.89)+cloud(rng)*.065;
      add(x,.20*x+cloud(rng)*.105,cloud(rng)*.079,
        rng.range(.008,.029),rng.range(.12,.55),.60,.89,1,-1);
    }
  }
  for(let i=0;i<450;i++)
    add(cloud(rng)*.031,cloud(rng)*.026,cloud(rng)*.026,rng.range(.006,.019),rng.range(.2,.53),1,.90,.65,-1);
}

function ulx(add:Append,rng:Rng):void {
  for(let i=0;i<5900;i++){
    const a=rng.range(0,turn), r=rng.range(.085,.66);
    add(r*Math.cos(a), .12*r*Math.cos(a)+cloud(rng)*r*.08, r*Math.sin(a),
      rng.range(.008,.041),rng.range(.07,.40)*(1-.64*r),1,.40+.4*(1-r),.19,-1);
  }
  for(const side of [-1,1]) for(let i=0;i<5200;i++){
    const t=rng.next(), a=rng.range(0,turn);
    const r=.085+.45*t**1.55+cloud(rng)*.031;
    add(r*Math.cos(a)-side*.17*t,side*(.07+.77*t),r*Math.sin(a),
      rng.range(.008,.032),rng.range(.07,.44)*(1-t*.52),.21+.15*(1-t),.75,1,a);
  }
  for(let i=0;i<450;i++)
    add(cloud(rng)*.035,cloud(rng)*.04,cloud(rng)*.034,rng.range(.007,.032),rng.range(.13,.57),.9,.94,1,-1);
}

function whale(add:Append,rng:Rng):void {
  for(let i=0;i<10500;i++){
    const x=rng.range(-1.40,1.40);
    const thickness=(.045+.12*Math.exp(-5*x*x))*Math.max(.20,1-Math.abs(x)/1.6);
    add(x,.12*x+cloud(rng)*thickness,cloud(rng)*.13,
      rng.range(.007,.036),rng.range(.07,.41)*(1-Math.abs(x)*.49),1,.75,.46,-1);
  }
  // Faraday reversal colors are illustrative and follow staggered regions
  // across one halo rather than a bipolar launch from the galaxy centre.
  for(let region=0;region<7;region++) {
    const foot=(region-3)*.34, polarity=region%2;
    for(let i=0;i<1800;i++){
      const t=rng.next(), side=i%7===0?-1:1;
      const x=foot+.22*t+.11*Math.sin(4*t+region*.72)+cloud(rng)*(.026+.06*t);
      const y=side*(.10+(.52+.18*Math.sin(region*1.09))*t);
      add(x,y+.12*x,cloud(rng)*(.075+.14*t),rng.range(.010,.033),
        rng.range(.05,.30)*(1-.73*t),polarity?.26:.35,polarity?.63:.89,polarity?1:.77,0);
    }
  }
}

function shells(add:Append,rng:Rng):void {
  for(let i=0;i<9000;i++){
    const a=rng.range(0,turn),r=rng.next()**1.34*.57;
    add(r*Math.cos(a),r*Math.sin(a)*.78,cloud(rng)*r,
      rng.range(.008,.037),rng.range(.035,.22)*(1-r),.99,.78,.55,-1);
  }
  const rings=[[.49,.14,1.21],[.66,2.68,1.34],[.83,-1.01,1.25],[1.03,1.58,1.28],[1.24,-.49,1.48]];
  for(const [r,mid,span] of rings) for(let i=0;i<2700;i++){
    const t=rng.next(),a=mid+(t-.5)*span*2;
    const edge=r+cloud(rng)*.029-.08*rng.next()**4;
    const brightness=Math.sin(Math.PI*t)*(.77+.23*Math.cos(7*a+r*6));
    add(edge*Math.cos(a),.84*edge*Math.sin(a)+.05*Math.cos(2*a),.29*edge*Math.sin(a)+cloud(rng)*.046,
      rng.range(.009,.039),rng.range(.055,.23)*brightness,.93,.80,.67,-1);
  }
}

function stripping(add:Append,rng:Rng):void {
  for(let i=0;i<9900;i++){
    const a=rng.range(0,turn),r=Math.sqrt(rng.next())*.86;
    const x=r*Math.cos(a), y=r*Math.sin(a)*.28;
    const edge=.65+.35*Math.sin(a*3-r*12);
    add(x-.12,y+.22*x,cloud(rng)*.060+r*Math.sin(a)*.35,
      rng.range(.008,.030),rng.range(.08,.35)*edge,1,.71,.48,-1);
  }
  for(let ribbon=0;ribbon<19;ribbon++) {
    const origin=rng.range(-.76,.75), length=rng.range(.47,1.04), skew=rng.range(.14,.61);
    for(let i=0;i<580;i++){
      const t=rng.next(), x=origin+skew*t+.07*Math.sin(t*5+ribbon)+cloud(rng)*(.026+.04*t);
      add(x-.12,.13+length*t+.19*origin+cloud(rng)*.036,cloud(rng)*(.065+.16*t),
        rng.range(.008,.032),rng.range(.06,.40)*(1-.55*t),.43+.29*t,.68+.12*t,.93,0);
    }
  }
  for(let i=0;i<1400;i++){
    const x=rng.range(-.76,.69);
    add(x-.12,.19+.22*x+cloud(rng)*.027,cloud(rng)*.074,
      rng.range(.010,.026),rng.range(.11,.52),.65,.81,1,-1);
  }
}

export const reachV13Stage3Samples:Record<ReachV13Stage3Encounter,(add:Append,rng:Rng)=>void>={
  's26-cocoon':s26,'ngc300-ulx-funnel':ulx,'ngc4631-radio-halo':whale,
  'm49-shells':shells,'ngc4522-stripping':stripping,
};
