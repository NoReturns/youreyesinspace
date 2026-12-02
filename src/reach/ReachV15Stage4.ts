import type { Vector3 } from 'three';
import type { LandmarkDef } from '../data/landmarks';
import type { ReachStop } from './ReachDestinations';
import { reachV14ShotPose, type ReachV14Shot } from './ReachV14Stage1';

export const REACH_V15_STAGE4_INFO = {
  'infinity-rings': { name: 'Infinity Galaxy (Cosmic Owl)', kind: 'Twin collisional rings | Near-infrared and gas in false colour',
    distance: 'About 8.5 billion light-years (light-travel distance)',
    description: 'The system is at redshift 1.14. Two bright nuclei sit inside stellar rings. Young stars and shocked gas light the merging front. Central activity is observed. Whether it comes from a third supermassive black hole, and how that object formed, remain open.' },
  'leda074886-box': { name: 'LEDA 074886', kind: 'Emerald-cut dwarf | Optical reconstruction',
    distance: 'About 68 million light-years',
    description: 'A soft, rectangular envelope of stars surrounds a narrow rotating disc seen nearly edge-on. The inner disc is tilted relative to the boxy outer light.' },
  'rbh1-wake': { name: 'RBH-1', kind: 'Linear emission feature | H-alpha and [O III] in false colour',
    distance: 'About 7.8 billion light-years (light-travel distance)',
    description: 'The associated galaxy is at redshift 0.964. A 62 kpc emission streak ends in a bright gas knot. JWST kinematics support a bow shock from a runaway supermassive black hole. An edge-on star-forming galaxy is a competing explanation. The tip shows gas emission.' },
  'n6946bh1-fade': { name: 'N6946-BH1', kind: 'Optical white, infrared amber | Time compressed',
    distance: 'About 25 million light-years',
    description: 'The distance is to the host, NGC 6946 (the Fireworks Galaxy). A star in a spiral arm faded from optical view. Amber represents a persistent infrared source, enlarged for visibility. The observations allow both a failed supernova and a dust-obscured stellar merger.' },
  'ngc4214-cavities': { name: 'NGC 4214', kind: 'Metal-poor dwarf | Stars and ionized gas in false colour',
    distance: 'About 10 million light-years',
    description: 'Stellar winds carved cavities in the older complex. Bright ionized rims enclose dark interiors, while younger regions still glow as compact knots.' },
  'ngc1569-clusters': { name: 'NGC 1569', kind: 'Disturbed starburst dwarf | Optical reconstruction',
    distance: 'About 11 million light-years',
    description: 'The distorted stellar body gives way to a close pass of its massive young clusters. Two closely spaced components make up cluster A, with cluster B nearby. Scattered red gas threads trace stellar feedback.' },
};

export type ReachV15Stage4Encounter = keyof typeof REACH_V15_STAGE4_INFO;
export const isReachV15Stage4Encounter = (id: string): id is ReachV15Stage4Encounter =>
  Object.hasOwn(REACH_V15_STAGE4_INFO, id);

// Deep positions use approximate comoving distances. Artwork radii are schematic.
const definitions = [
  ['l-v15-infinity', 'infinity-rings', 150.05912, 2.21992, 3_630_000_000, 8_700, 48],
  ['l-v15-leda074886', 'leda074886-box', 55.1801, -18.6453, 21_000_000, 4_500, 42],
  ['l-v15-rbh1', 'rbh1-wake', 40.44039, -8.35045, 3_220_000_000, 25_000, 46],
  ['l-v15-n6946bh1', 'n6946bh1-fade', 308.86483, 60.13564, 7_700_000, 7_100, 49],
  ['l-v15-ngc4214', 'ngc4214-cavities', 183.9133, 36.3269, 3_000_000, 1_500, 45],
  ['l-v15-ngc1569', 'ngc1569-clusters', 67.7045, 64.8479, 3_400_000, 1_100, 45],
] as const;

export const REACH_V15_STAGE4_LANDMARKS: readonly LandmarkDef[] = definitions.map(
  ([id, encounter, ra, dec, distancePc, radiusPc]) => ({
    id, name: REACH_V15_STAGE4_INFO[encounter].name, kind: 'cluster', galaxy: null,
    ra, dec, distancePc, radiusPc, absMag: 65, color: [0, 0, 0],
    summary: REACH_V15_STAGE4_INFO[encounter].kind,
    description: REACH_V15_STAGE4_INFO[encounter].description, facts: {},
  }));

export const REACH_V15_STAGE4_STOPS: readonly ReachStop[] = definitions.map(([id, encounter]) => ({
  id, label: REACH_V15_STAGE4_INFO[encounter].name, profile: 'landmark',
  ref: { kind: 'landmark', landmarkId: id }, developerEncounter: encounter,
}));

const holds = Object.fromEntries(definitions.map(definition => [definition[1], definition[6]]));
export const reachV15Stage4ObserveSeconds = (encounter: ReachV15Stage4Encounter) => holds[encounter];

const shots: Record<ReachV15Stage4Encounter, readonly ReachV14Shot[]> = {
  'infinity-rings': [
    [0, -.48,.18,5.25, -.12,.54], [.23, -.48,.31,4.45, -.13,.43],
    [.52, .04,.20,3.92, .05,.49], [.75, .56,.39,4.08, .13,.57], [1, .87,.48,5.58, .09,.67],
  ],
  'leda074886-box': [
    [0, -.47,.36,5.45, -.13,.51], [.26, -.32,.17,4.30, -.11,.45],
    [.53, .02,.04,3.76, -.05,.43], [.77, .42,-.06,3.86, .02,.45], [1, .73,-.18,5.39, .05,.62],
  ],
  'rbh1-wake': [
    [0, -.56,.32,5.62, -.21,.64], [.20, -.62,.18,4.58, -.34,.57],
    [.51, .29,.14,4.12, .25,.55], [.77, 1.06,.27,2.86, .87,.50], [1, .77,.52,5.58, .31,.71],
  ],
  'n6946bh1-fade': [
    [0, -.53,.19,5.54, -.23,.51], [.10, .02,.17,3.92, .26,.46],
    [.72, .02,.17,3.92, .26,.46], [.86, .15,.31,4.26, .21,.52], [1, .63,.43,5.75, -.05,.61],
  ],
  'ngc4214-cavities': [
    [0, -.51,.31,5.43, -.13,.60], [.22, -.56,.37,3.81, -.36,.48],
    [.47, -.29,.13,2.85, -.27,.38], [.74, .50,.04,2.97, .18,.31], [1, .87,-.17,5.13, .04,.52],
  ],
  'ngc1569-clusters': [
    [0, -.59,.28,5.38, -.17,.54], [.24, -.35,.35,4.48, -.11,.50],
    [.50, -.04,.26,3.60, -.08,.40], [.76, .47,.12,2.61, .11,.36], [1, .85,.31,5.28, .05,.62],
  ],
};

export function reachV15Stage4Pose(encounter: ReachV15Stage4Encounter, center: Vector3,
  radius: number, fov: number, progress: number, inbound: boolean) {
  return reachV14ShotPose(shots[encounter], center, radius, fov, progress, inbound);
}
