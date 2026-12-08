import type { Vector3 } from 'three';
import type { LandmarkDef } from '../data/landmarks';
import type { ReachStop } from './ReachDestinations';
import { reachV14ShotPose, type ReachV14Shot } from './ReachV14Stage1';

export const REACH_V14_STAGE2_INFO = {
  'refsdal-delay': { name: 'Supernova Refsdal', kind: 'One explosion, five lensed images',
    distance: 'About 9.5 billion light-years (light-travel distance)',
    calibratedDescription: 'The explosion is at redshift 1.489. Four images appear around one galaxy in MACS J1149. The same explosion appears again elsewhere in the cluster about 376 days after the first image. The replay compresses the delays.',
    description: 'The explosion is at redshift 1.489. Its foreground lens is about 5.5 billion light-years away by light travel. Four images appear around one galaxy in MACS J1149. The same explosion appears again elsewhere in the cluster about 376 days after the first image. The replay compresses the delays.' },
  'einstein-cross': { name: 'Einstein Cross', kind: 'Quadruply lensed quasar Q2237+0305',
    distance: 'About 10 billion light-years (light-travel distance)',
    calibratedDescription: 'The quasar is at redshift 1.695. Four compact images of one quasar surround a barred spiral galaxy. The soft center is the foreground galaxy nucleus. The relative positions use measured angular offsets.',
    description: 'The quasar is at redshift 1.695. The foreground galaxy is about 550 million light-years away by light travel. Four compact images of one quasar surround a barred spiral galaxy. The soft center is the foreground galaxy nucleus. The relative positions use measured angular offsets.' },
  'sunburst-arcs': { name: 'Sunburst Arc', kind: 'Galaxy cluster gravitational lens',
    distance: 'About 11 billion light-years (light-travel distance)',
    calibratedDescription: 'The arc is light from a galaxy at redshift 2.37. The foreground cluster bends light from a background galaxy into four arc groups. Twelve views of the same bright star-forming knot repeat along the arcs, including a counterimage across the field.',
    description: 'The arc is light from a galaxy at redshift 2.37. The foreground lens is about 4.8 billion light-years away by light travel. The foreground cluster bends light from a background galaxy into four arc groups. Twelve views of the same bright star-forming knot repeat along the arcs, including a counterimage across the field.' },
  'abell3376-relics': { name: 'Abell 3376', kind: 'Merging cluster with two radio relics',
    distance: 'About 650 million light-years',
    description: 'Two opposing radio relics bracket a quieter field of cluster galaxies. Filaments along the curved rims trace shocks in the merging cluster. Radio emission is shown in false color.' },
  'abell1367-cloud': { name: 'Abell 1367 orphan cloud', kind: 'Isolated intracluster gas',
    distance: 'About 300 million light-years',
    description: 'A small H-alpha filament network sits inside a wider soft X-ray cloud. The offset and false colors distinguish the two gas phases. The galaxy that supplied the gas is unknown.' },
};

export type ReachV14Stage2Encounter = keyof typeof REACH_V14_STAGE2_INFO;
export const isReachV14Stage2Encounter = (id: string): id is ReachV14Stage2Encounter =>
  Object.hasOwn(REACH_V14_STAGE2_INFO, id);

// Distances are route coordinates. Radii stage the angular lens fields and gas layers.
const definitions = [
  ['l-v14-abell1367', 'abell1367-cloud', 176.1105, 20.2025, 92_000_000, 47_000, 42, 'l-v14-hannysvoorwerp'],
  ['l-v14-einsteincross', 'einstein-cross', 340.126, 3.3584, 165_000_000, 730, 40, 'l-v12-ngc4532'],
  ['l-v14-abell3376', 'abell3376-relics', 90.425833, -39.985056, 195_000_000, 810_000, 43, 'l-v14-quipu'],
  ['l-v14-refsdal', 'refsdal-delay', 177.397917, 22.400639, 1_640_000_000, 48_000, 52, 'l-v14-bullet'],
  ['l-v14-sunburst', 'sunburst-arcs', 237.529167, -78.191992, 1_416_000_000, 113_000, 48, 'm87star'],
] as const;

export const REACH_V14_STAGE2_LANDMARKS: readonly LandmarkDef[] = definitions.map(
  ([id, encounter, ra, dec, distancePc, radiusPc]) => ({
    id, name: REACH_V14_STAGE2_INFO[encounter].name, kind: 'cluster', galaxy: null, ra, dec, distancePc, radiusPc,
    absMag: 65, color: [0, 0, 0], summary: REACH_V14_STAGE2_INFO[encounter].kind,
    description: REACH_V14_STAGE2_INFO[encounter].description, facts: {},
  }));

export const REACH_V14_STAGE2_STOPS: readonly ReachStop[] = definitions.map(([id, encounter]) => ({
  id, label: REACH_V14_STAGE2_INFO[encounter].name, profile: 'landmark',
  ref: { kind: 'landmark', landmarkId: id }, developerEncounter: encounter,
}));

export const REACH_V14_STAGE2_INSERTIONS = new Map<string, ReachStop>(
  definitions.map((definition, index) => [definition[7], REACH_V14_STAGE2_STOPS[index]]));

const holds = Object.fromEntries(definitions.map(definition => [definition[1], definition[6]]));
export const reachV14Stage2ObserveSeconds = (encounter: ReachV14Stage2Encounter) => holds[encounter];

// Keep the three apparent lens fields close to the observed line of sight.
const shots: Record<ReachV14Stage2Encounter, readonly ReachV14Shot[]> = {
  'refsdal-delay': [
    [0, -0.28, 0.06, 4.70, -0.26, 0.23], [0.24, -0.16, 0.07, 2.55, -0.44, 0.13],
    [0.46, -0.10, 0.10, 2.72, -0.38, 0.16], [0.63, 0.12, 0.14, 3.70, 0.17, 0.35],
    [0.83, 0.20, 0.10, 3.36, 0.26, 0.48], [1, 0.31, 0.17, 4.69, 0.08, 0.34],
  ],
  'einstein-cross': [
    [0, -0.22, 0.11, 6.22, -0.06, 0.31], [0.24, -0.15, 0.10, 4.32, 0.01, 0.35],
    [0.55, 0.04, 0.09, 3.68, 0.09, 0.38], [0.79, 0.13, 0.10, 3.73, 0.09, 0.39],
    [1, 0.24, 0.13, 5.24, 0.02, 0.37],
  ],
  'sunburst-arcs': [
    [0, -0.14, 0.10, 5.40, 0.32, 0.92], [0.24, -0.11, 0.07, 3.82, 0.47, 1.01],
    [0.49, 0.14, 0.13, 4.50, 0.25, 0.80], [0.76, 0.25, 0.19, 5.76, -0.04, 0.54],
    [1, 0.37, 0.21, 6.40, -0.04, 0.55],
  ],
  'abell3376-relics': [
    [0, -0.63, 0.09, 5.0, -0.18, 0.32], [0.25, -0.44, 0.17, 4.39, -0.12, 0.33],
    [0.56, 0.13, 0.23, 4.0, -0.08, 0.38], [0.80, 0.52, 0.25, 4.45, 0.12, 0.35],
    [1, 0.72, 0.34, 5.32, 0.03, 0.34],
  ],
  'abell1367-cloud': [
    [0, -0.42, 0.07, 4.66, -0.09, 0.34], [0.22, -0.30, 0.08, 3.84, -0.03, 0.27],
    [0.57, 0.13, 0.16, 3.50, -0.03, 0.29], [0.81, 0.47, 0.24, 3.82, 0.08, 0.31],
    [1, 0.64, 0.28, 4.90, 0.06, 0.32],
  ],
};

export function reachV14Stage2Pose(encounter: ReachV14Stage2Encounter, center: Vector3,
  radius: number, fov: number, progress: number, inbound: boolean) {
  return reachV14ShotPose(shots[encounter], center, radius, fov, progress, inbound);
}
