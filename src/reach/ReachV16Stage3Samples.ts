import { CatmullRomCurve3, Vector3 } from 'three';
import type { Rng } from '../gen/SystemGenerator';
import type { ReachV16Stage3Encounter } from './ReachV16Stage3';

type Point = readonly [number, number, number];
type Append = (x: number, y: number, z: number, size: number, weight: number,
  red: number, green: number, blue: number, channel: number) => void;
type Layer = (add: Append, rng: Rng) => void;
const turn = Math.PI * 2;
const jitter = (rng: Rng) => (rng.next() + rng.next() + rng.next() - 1.5) * 1.25;

function cloud(add: Append, rng: Rng, center: Point, width: Point, color: Point,
  count: number, gain: number, size: number, channel = -1): void {
  for (let i = 0; i < count; i++) {
    add(center[0] + width[0] * jitter(rng), center[1] + width[1] * jitter(rng),
      center[2] + width[2] * jitter(rng), size * rng.range(.62, 1.4),
      gain * rng.range(.19, .93), ...color, channel);
  }
}

function restartedRadio(add: Append, rng: Rng): void {
  for (const side of [-1, 1]) {
    for (let i = 0; i < (side < 0 ? 4800 : 3650); i++) {
      const t = rng.range(.11, 1);
      const width = (.052 + .20 * Math.sin(Math.PI * t) ** 2) * (side < 0 ? .86 : 1.17);
      const x = side * t * (side < 0 ? 1.05 : .88);
      const y = -.43*x + .095 * Math.sin(5.3 * t + side);
      const rim = (.45 + .55 * Math.sin(10*t + side)**2) * (.72 + .28*t);
      add(x + .039*jitter(rng), y + width*jitter(rng), side * .29 * t + width*jitter(rng),
        rng.range(.017,.049), rng.range(.025,.21) * rim, .53, .63, .85, 0);
    }
    cloud(add, rng, [side*.96, -side*.43, side*.24], [.041,.062,.047],
      [.86,.65,.51], side < 0 ? 840 : 420, .22, .027, 0);
    const axis = side < 0 ? -1.06 : .86;
    for (let i = 0; i < 1100; i++) {
      const t = rng.range(.15,1);
      add(axis * .00045 * t + .000065*jitter(rng),
        -axis * .00013*t + .000073*jitter(rng), side*.00019*t + .000068*jitter(rng),
        rng.range(.000009,.000029), rng.range(.045,.31), .61,.76,.95, 1);
    }
    cloud(add,rng,[axis*.00043,-axis*.00013,side*.00019],
      [.000034,.000048,.000031],[1,.76,.59],330,.28,.000018,1);
  }
  cloud(add,rng,[0,0,0],[.010,.008,.008],[1,.81,.61],900,.15,.0009,2);
  cloud(add,rng,[0,0,0],[.000042,.000038,.00004],[1,.89,.68],265,.27,.000015,1);
}

// The projected trails follow distinct loops, broken ridges and crossings.
// Depth values supply parallax where the optical image alone constrains only projection.
const spaghettiTrails: readonly (readonly Point[])[] = [
  [[-.88,.16,.12],[-1.01,.48,.02],[-.81,.81,-.13],[-.48,.91,-.24],[-.27,.59,-.30],[-.03,.55,-.2],[.07,.83,.03],[.43,.94,.13],[.64,.69,.20],[.72,.37,.18]],
  [[-.95,.39,-.16],[-.83,.16,-.33],[-.63,.22,-.38],[-.35,.42,-.42],[-.21,.26,-.51],[-.44,.06,-.39],[-.53,-.13,-.17],[-.40,-.31,-.07]],
  [[-.81,.23,.07],[-.97,-.08,.18],[-.95,-.48,.26],[-.72,-.71,.30],[-.46,-.76,.22],[-.30,-.55,.17],[-.18,-.65,.07],[-.32,-.92,-.03]],
  [[-.61,-.63,-.30],[-.38,-.58,-.45],[-.28,-.37,-.44],[-.08,-.23,-.32],[.12,-.36,-.17],[.11,-.59,-.04],[.37,-.76,.12],[.62,-.68,.26],[.76,-.48,.29]],
  [[.77,.46,-.28],[.93,.37,-.19],[1.04,.08,-.02],[.96,-.20,.08],[.72,-.29,.13],[.65,-.13,.04],[.74,.12,-.12],[.60,.21,-.24]],
  [[.92,-.13,.12],[.91,-.42,.28],[.73,-.71,.46],[.53,-.84,.30],[.26,-.88,.12],[.04,-.82,-.07]],
  [[.26,.90,.32],[.21,.66,.45],[.43,.54,.54],[.49,.29,.57],[.34,.12,.45],[.28,-.18,.17],[.46,-.39,-.08],[.61,-.29,-.16]],
  [[-.20,.88,.41],[-.03,.72,.46],[-.06,.43,.54],[.12,.22,.50],[.30,.34,.40],[.50,.38,.27]],
  [[-.78,-.33,.42],[-.58,-.27,.51],[-.62,-.07,.55],[-.48,.07,.52],[-.28,-.02,.38],[-.13,-.09,.23],[.02,.02,.12]],
  [[-.12,-.76,.15],[-.08,-.52,.22],[.04,-.44,.35],[.08,-.21,.41],[.23,-.07,.43]],
];

function spaghetti(add: Append, rng: Rng): void {
  spaghettiTrails.forEach((points, index) => {
    const curve = new CatmullRomCurve3(points.map(([x,y,z])=>new Vector3(x,y,z)));
    const point = new Vector3();
    for (let i = 0; i < 1320; i++) {
      const t = rng.next();
      if (Math.sin(14*t + index) > .96 && rng.next() < .64) continue;
      curve.getPoint(t, point);
      const ripple = Math.sin(49*t + 2*index) + .44*Math.sin(93*t);
      const width = .013 + .020 * Math.sin(10*t + index)**2;
      const strength = (.36 + .64*Math.sin(11*t + index*.67)**2) * (index < 6 ? 1 : .67);
      add(point.x + width*jitter(rng), point.y + .020*ripple + width*jitter(rng),
        point.z + .029*ripple + 1.4*width*jitter(rng), rng.range(.010,.025),
        rng.range(.018,.26)*strength, .96,.45,.39,-1);
      if (i % 4 === 0) add(point.x + .035*ripple,point.y - .033*ripple,
        point.z + .046,.016,.08*strength,.83,.56,.51,-1);
    }
  });
}

function fleming(add: Append, rng: Rng): void {
  const ridge: readonly Point[] = [
    [.09,.08,.02],[.29,.31,.08],[.47,.36,.15],[.63,.28,.19],
    [.83,.37,.21],[.91,.57,.33],[1.03,.68,.41],[1.21,.65,.36],
  ];
  for (const side of [-1,1]) {
    const mirrored = (p: Point): Point => [side*p[0], side*p[1], side*p[2]];
    ridge.forEach((p, i) => {
      const gain = (.19 + (i % 3)*.065) * (side < 0 ? .74 : 1);
      cloud(add,rng,mirrored(p),[.039+.005*i,.024+.003*i,.043],
        [.89,.53,.61],240 + (i % 3)*52,gain,.021);
      cloud(add,rng,mirrored(p),[.020,.016,.023],[.73,.77,.99],91,gain*.86,.020);
    });
    for (let i=0;i<1550;i++) {
      const angle=rng.range(-1.10,1.10);
      const radius=rng.range(.095,.27);
      add(side*(.06+radius*Math.cos(angle)),side*.15 + radius*Math.sin(angle),
        .13*jitter(rng),rng.range(.012,.026),rng.range(.016,.16),.53,.72,.79,-1);
    }
  }
  cloud(add,rng,[0,0,0],[.12,.07,.07],[.78,.55,.50],950,.16,.023);
  cloud(add,rng,[0,0,.02],[.017,.019,.019],[.90,.84,.75],170,.23,.020);
}

function arSco(add: Append, rng: Rng): void {
  const companion = .38;
  for (let i = 0; i < 6100; i++) {
    const y = rng.range(-1,1);
    const angle = rng.range(0,turn);
    const rim = Math.sqrt(1-y*y);
    const size = .245 + .001*jitter(rng);
    const x = rim*Math.cos(angle);
    const z = rim*Math.sin(angle);
    const variation = .75 + .25*Math.sin(17*x + 9*y + 6*z)**2;
    add(companion + size*x,.08+size*y,size*z,rng.range(.006,.013),
      rng.range(.029,.16)*variation*(.76 + .24*z),.98,.40,.23,-2);
    if (i % 3 === 0 && x < -.3) add(companion + .251*x,.08+.251*y,.251*z,
      .012,.09*variation,.88,.65,.59,1);
  }
  cloud(add,rng,[companion,.08,0],[.24,.24,.25],[.84,.29,.18],480,.018,.023);
  cloud(add,rng,[-.61,-.06,0],[.019,.014,.016],[.70,.83,.98],210,.33,.021);
  cloud(add,rng,[-.61,-.06,0],[.07,.065,.06],[.55,.67,.93],450,.045,.033,0);
  cloud(add,rng,[.17,.09,.04],[.035,.12,.069],[.76,.62,.68],510,.14,.019,1);
}

function sn1006(add: Append, rng: Rng): void {
  for (let i = 0; i < 15500; i++) {
    const a=rng.range(0,turn);
    const depth=.31*jitter(rng);
    const bilateral=Math.abs(Math.cos(a-.68))**10;
    const asymmetry=.78+.22*Math.cos(a-.68);
    const radius=(1+.045*Math.sin(3*a+.4)+.027*Math.sin(11*a)+.012*Math.sin(26*a))
      *Math.sqrt(1-depth*depth) + (.009+.025*bilateral)*jitter(rng);
    const broken=.52+.48*Math.sin(31*a+.6*Math.sin(10*a))**2;
    const luma=(.022+.24*bilateral*asymmetry)*broken;
    add(radius*Math.cos(a), .92*radius*Math.sin(a),depth,rng.range(.012,.027),
      rng.range(.25,1)*luma, .47+.17*(1-bilateral),.66,.94,-1);
    if (i % 4 === 0 && Math.sin(a+1.3) < -.18) {
      const redR=radius+.025+.012*Math.cos(21*a);
      add(redR*Math.cos(a),.92*redR*Math.sin(a),depth+.019,.017,
        .026+.072*Math.sin(7*a+.4)**2,.95,.48,.36,-1);
    }
  }
}

function backwardSpiral(add: Append, rng: Rng): void {
  for (let i=0;i<9500;i++) {
    const radius=Math.sqrt(rng.next())*1.02;
    const a=rng.range(0,turn);
    const dust=1-.76*Math.exp(-250*(radius-(.43+.025*Math.sin(a)))**2)
      *(.55+.45*Math.sin(a+.8)**2);
    const gain=Math.exp(-2.4*radius)*dust;
    add(radius*Math.cos(a),.90*radius*Math.sin(a),.08*jitter(rng),
      rng.range(.009,.022),rng.range(.025,.16)*gain,.94,.81,.61,-1);
  }
  cloud(add,rng,[.00,.015,0],[.16,.142,.113],[1,.86,.63],4000,.16,.018);
  for (let i=0;i<4800;i++) {
    const r=rng.range(.13,.51);
    const a=.87-7.6*(r-.13) + .19*jitter(rng);
    const fade=.47+.53*Math.sin(16*r+.8)**2;
    add(r*Math.cos(a)+.016*jitter(rng),.92*r*Math.sin(a),.052*jitter(rng),
      rng.range(.010,.027),rng.range(.031,.24)*fade,.97,.79,.54,-1);
  }
  for (const phase of [.28,Math.PI+.28]) {
    for (let i=0;i<5300;i++) {
      const r=rng.range(.43,1.08);
      const band=6.2*(r-.43);
      const a=phase+band+.24*jitter(rng)+.12*Math.sin(19*r+phase);
      const edges=Math.sin(Math.PI*(r-.43)/.65)**.62;
      const knots=.54+.46*Math.cos(28*r+phase)**2;
      add(r*Math.cos(a)+.021*jitter(rng),.88*r*Math.sin(a),.040*jitter(rng),
        rng.range(.010,.026),rng.range(.035,.26)*edges*knots,.66,.77,.94,-1);
    }
  }
  for (let i=0;i<2100;i++) {
    const a=rng.range(0,turn);
    const r=.48+.020*Math.sin(a+.52)+.028*jitter(rng);
    add(.028+r*Math.cos(a),.01+.89*r*Math.sin(a),.047*jitter(rng),
      rng.range(.012,.021),rng.range(.019,.09),.86,.74,.62,-1);
  }
}

export const reachV16Stage3Samples: Record<ReachV16Stage3Encounter, Layer> = {
  '3c236': restartedRadio, spaghetti, fleming1: fleming, 'ar-scorpii': arSco,
  sn1006, ngc4622: backwardSpiral,
};
