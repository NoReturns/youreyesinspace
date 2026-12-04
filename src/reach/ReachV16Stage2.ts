import { Matrix4, Vector3 } from 'three';
import type { LandmarkDef } from '../data/landmarks';
import { milkyWayBasis } from '../galaxy/frames';
import type { ReachStop } from './ReachDestinations';
import { reachV14ShotPose, type ReachV14Shot } from './ReachV14Stage1';

const scenes = {
  'milky-way-exterior': {
    name: 'Milky Way',
    kind: 'Barred spiral | Scientifically informed reconstruction',
    distance: 'About 26,700 light-years to the Galactic centre',
    description: 'The exterior view is about 160,000 light-years above the Galactic plane. Known nebulae are placed at catalogue positions and enlarged for visibility. Additional knots represent unresolved star-forming regions along the arms. Earth marks the approximate position of the Solar System.',
    hold: 58, visibility: 11,
  },
  'dragon-arc': {
    name: 'Dragon Arc',
    kind: 'Strong gravitational lens | Near-infrared reconstruction',
    distance: 'About 4.1 billion light-years to the lens (light-travel distance)',
    description: 'Abell 370 stretches a more distant galaxy into this arc along our sightline. Tiny points indicate selected magnified stellar sources. The subdued variation interprets JWST observations at two epochs.',
    anchor: [39.97106,-1.58502,1_464_000_000,145_000], hold: 42, visibility: 18,
    shots: [[0,-.09,.04,5.78,.05,.54],[.24,-.06,.05,4.81,.06,.51],
      [.52,.02,.05,4.35,.06,.53],[.76,.05,.05,4.43,.06,.49],[1,.10,.11,5.63,.02,.49]],
  },
  'penguin-egg': {
    name: 'Penguin and Egg',
    kind: 'Arp 142 | Interacting spiral and elliptical galaxies',
    distance: 'About 326 million light-years',
    description: 'NGC 2936 is the distorted spiral. Its dust and stellar lanes trace the hooked body. The compact elliptical NGC 2937 lies across the gap. Depth and the faint shared infrared envelope are reconstructed.',
    anchor: [144.43392,2.76088,100_000_000,34_000], hold: 44, visibility: 18,
    shots: [[0,-.78,.06,5.69,-.14,.65],[.22,-.57,.14,4.82,-.06,.77],
      [.50,-.06,.20,4.61,.01,.87],[.76,.53,.28,4.76,.00,.82],[1,.89,.31,5.64,.02,.70]],
  },
  'snr0509': {
    name: 'SNR 0509-67.5',
    kind: 'Type Ia remnant | Optical and calcium in false colour',
    distance: 'About 162,000 light-years (Large Magellanic Cloud)',
    description: 'The rose rim traces shocked hydrogen. Blue-violet marks two calcium emission layers inside the outer shock. Their separation supports a double detonation interpretation.',
    anchor: [77.38003,-67.52152,49_590,5.0], hold: 45, visibility: 15,
    shots: [[0,-.94,.19,5.44,-.03,.48],[.22,-.69,.08,4.55,.07,.49],
      [.49,.08,.15,4.32,.08,.50],[.78,.74,.27,4.54,.12,.50],[1,.87,.25,5.52,.04,.47]],
  },
  'r-aquarii': {
    name: 'R Aquarii',
    kind: 'Symbiotic stellar system | Optical emission reconstruction',
    distance: 'About 710 light-years',
    description: 'The visible stellar region lies between unequal, curved outflows. Narrow ridges and bright knots follow the observed optical gas. The star is represented as one unresolved source at this scale.',
    anchor: [356.6063,-15.2840,218,.15], hold: 44, visibility: 17,
    shots: [[0,-.73,.18,5.69,.07,.50],[.22,-.68,.20,4.74,.12,.51],
      [.52,.08,.12,4.31,.09,.49],[.76,.78,.21,4.65,.08,.50],[1,.99,.37,5.61,.02,.51]],
  },
  'magellanic-stream': {
    name: 'Magellanic Stream',
    kind: 'Trailing gas segment | 21 cm neutral hydrogen in false colour',
    distance: 'About 180,000 light-years (near-end distance proxy)',
    description: 'This local section follows the branching footprint of neutral hydrogen near the Magellanic Clouds. The blue-green tracks represent gas. Segment depth and the distance proxy are approximate.',
    anchor: [26.0,-69.0,55_000,14_000], hold: 46, visibility: 19,
    shots: [[0,-.90,.37,5.64,-.20,.53],[.21,-.78,.24,4.63,-.19,.49],
      [.48,-.19,.14,4.29,.05,.48],[.76,.78,.51,4.49,.13,.50],[1,1.07,.48,5.93,.04,.48]],
  },
} satisfies Record<string, { name:string; kind:string; distance:string; description:string;
  hold:number; visibility:number; anchor?:[number,number,number,number]; shots?:readonly ReachV14Shot[] }>;

export type ReachV16Stage2Encounter = keyof typeof scenes;
export const REACH_V16_STAGE2_INFO = scenes;
export const isReachV16Stage2Encounter = (id: string): id is ReachV16Stage2Encounter => Object.hasOwn(scenes,id);
const ids = Object.keys(scenes) as ReachV16Stage2Encounter[];
export const REACH_V16_STAGE2_STOPS: readonly ReachStop[] = ids.map(encounter => ({
  id: encounter==='milky-way-exterior' ? 'galaxy:g0' : 'l-v16-' + encounter, label: scenes[encounter].name,
  profile: encounter==='milky-way-exterior' ? 'galaxy' : 'landmark',
  ref: encounter==='milky-way-exterior' ? { kind:'galaxy', galaxyId:'g0' }
    : { kind:'landmark', landmarkId:'l-v16-' + encounter },
  developerEncounter:encounter,
}));
export const REACH_V16_STAGE2_LANDMARKS: readonly LandmarkDef[] = ids.flatMap(encounter => {
  const entry = scenes[encounter];
  if (!('anchor' in entry)) return [];
  const { name, kind, description, anchor:[ra,dec,distancePc,radiusPc] } = entry;
  return [{ id:'l-v16-'+encounter, name, kind:'cluster', galaxy:null, ra, dec, distancePc, radiusPc,
    absMag:65, color:[0,0,0], summary:kind, description, facts:{} }];
});
export const reachV16Stage2Hold = (id: ReachV16Stage2Encounter) => scenes[id].hold;
export const reachV16Stage2Visibility = (id: ReachV16Stage2Encounter) => scenes[id].visibility;

export function reachMilkyWayAxes() {
  const basis = milkyWayBasis();
  return {
    right: new Vector3().setFromMatrix3Column(basis,0),
    up: new Vector3().setFromMatrix3Column(basis,1),
    direction: new Vector3().setFromMatrix3Column(basis,2),
  };
}

function milkyWayPose(radius:number, fov:number, progress:number, inbound:boolean) {
  const { right,up,direction } = reachMilkyWayAxes();
  const side = inbound ? -1 : 1;
  const angle = 1.26 * progress;
  const boost = 3.15 * progress*progress*(3-2*progress);
  const distance = (.78+boost)*Math.tan(25*Math.PI/180)/Math.tan(fov/2);
  const azimuth = side*(.20+.38*progress);
  const plane = distance*Math.cos(angle);
  const offset = right.clone().multiplyScalar(plane*Math.cos(azimuth))
    .addScaledVector(direction,plane*Math.sin(azimuth))
    .addScaledVector(up,distance*Math.sin(angle)+.036*(1-progress)).multiplyScalar(radius);
  // The common panorama projects the primary display below the full optical
  // centre. Lead the rise slightly north so the full disc fits that viewport.
  const radial = offset.clone().normalize();
  const projectedNorth = up.clone().addScaledVector(radial,-up.dot(radial)).normalize();
  const aim = projectedNorth.multiplyScalar(radius * (.02+.62*progress));
  return { offset,aim,up,orientation:new Matrix4().lookAt(offset,aim,up) };
}

export function reachV16Stage2Pose(encounter: ReachV16Stage2Encounter, center: Vector3,
  radius:number, fov:number, progress:number, inbound:boolean) {
  if (encounter==='milky-way-exterior') return milkyWayPose(radius,fov,progress,inbound);
  return reachV14ShotPose(scenes[encounter].shots,center,radius,fov,progress,inbound);
}
