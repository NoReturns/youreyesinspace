import type { Vector3 } from 'three';
import type { LandmarkDef } from '../data/landmarks';
import type { ReachStop } from './ReachDestinations';
import { reachV14ShotPose, type ReachV14Shot } from './ReachV14Stage1';

export const REACH_V14_STAGE3_INFO = {
  'bootes-void': { name: 'Boötes Void', kind: 'Galaxy underdensity',
    distance: 'About 700 million light-years (light-travel distance)',
    description: 'The value estimates the distance to the void center. This schematic redshift survey starts outside a populated rim. A few galaxy tracers remain inside the void and the more populated far side stays in view. Depth and counts are illustrative.' },
  'sloan-wall': { name: 'Sloan Great Wall', kind: 'Extended galaxy overdensity',
    distance: 'About 1 billion light-years (light-travel distance)',
    description: 'The value is representative of the wall near redshift 0.08. A long ridge of galaxies appears thin from its edge. The camera rises to show the wider sheet within a finite survey slice. This schematic uses illustrative galaxy positions.' },
  'hercules-rings': { name: 'Hercules A', kind: 'Radio galaxy 3C 348',
    distance: 'About 2 billion light-years (light-travel distance)',
    description: 'Jets extend from the optical host into giant radio lobes. The false-color radio view shows nested brightness ridges inside the lobes. Their depth and fine structure are illustrated.' },
  'quasar-273': { name: '3C 273', kind: 'Quasar with a resolved optical jet',
    distance: 'About 2 billion light-years (light-travel distance)',
    description: 'A simulated coronagraph suppresses the brilliant nucleus. The host and a one-sided optical jet emerge, with the brightest knots separated from the core by a fainter inner segment.' },
  'j0313-shell': { name: 'J0313-1806', kind: 'Early-universe quasar and Balmer shell',
    distance: 'About 13.1 billion light-years (light-travel distance)',
    description: 'The quasar is at redshift 7.642. The quasar was already active about 670 million years after the Big Bang. A false-color H-beta view reveals an offset shell on kiloparsec scales. Its depth and origin are uncertain.' },
  'perseus-filaments': { name: 'NGC 1275', kind: 'Perseus A optical filaments',
    distance: 'About 230 million light-years',
    description: 'Slender ionized gas threads extend well beyond the active galaxy. Optical emission is shown in warm colors. The pass separates individual bundles in illustrative depth.' },
};

export type ReachV14Stage3Encounter = keyof typeof REACH_V14_STAGE3_INFO;
export const isReachV14Stage3Encounter = (id: string): id is ReachV14Stage3Encounter =>
  Object.hasOwn(REACH_V14_STAGE3_INFO, id);

export const REACH_V14_TURNAROUND_REVIEWS: ReadonlyMap<string, string> = new Map([
  ['v14-stage3-turn-sunburst', 'l-v14-sunburst'],
  ['v14-stage3-turn-quipu', 'l-v14-quipu'],
  ['v14-stage3-turn-j0313', 'l-v14-j0313'],
]);

const definitions = [
  ['l-v14-ngc1275', 'perseus-filaments', 49.950667, 41.511697, 71_000_000, 35_000, 44, 'l-v14-abell1367'],
  ['l-v14-bootes', 'bootes-void', 222.945833, 45.795556, 215_000_000, 24_000_000, 46, 'l-v14-quipu'],
  ['l-v14-sloan', 'sloan-wall', 174.0, -1.5, 310_000_000, 24_000_000, 46, 'l-v14-abell3376'],
  ['l-v14-herculesa', 'hercules-rings', 252.783917, 4.992589, 615_000_000, 155_000, 45, 'l-v14-einsteincross'],
  ['l-v14-3c273', 'quasar-273', 187.277875, 2.052389, 628_000_000, 33_000, 47, 'galaxy:g56'],
  ['l-v14-j0313', 'j0313-shell', 48.432667, -18.110111, 3_924_000_000, 1_170, 49, 'l-v14-refsdal'],
] as const;

export const REACH_V14_STAGE3_LANDMARKS: readonly LandmarkDef[] = definitions.map(
  ([id, encounter, ra, dec, distancePc, radiusPc]) => ({
    id, name: REACH_V14_STAGE3_INFO[encounter].name, kind: 'cluster', galaxy: null, ra, dec, distancePc, radiusPc,
    absMag: 65, color: [0, 0, 0], summary: REACH_V14_STAGE3_INFO[encounter].kind,
    description: REACH_V14_STAGE3_INFO[encounter].description, facts: {},
  }));

export const REACH_V14_STAGE3_STOPS: readonly ReachStop[] = definitions.map(([id, encounter]) => ({
  id, label: REACH_V14_STAGE3_INFO[encounter].name, profile: 'landmark',
  ref: { kind: 'landmark', landmarkId: id }, developerEncounter: encounter,
}));

export const REACH_V14_STAGE3_INSERTIONS = new Map<string, ReachStop>(
  definitions.map((definition, index) => [definition[7], REACH_V14_STAGE3_STOPS[index]]));
const holds = Object.fromEntries(definitions.map(definition => [definition[1], definition[6]]));
export const reachV14Stage3ObserveSeconds = (encounter: ReachV14Stage3Encounter) => holds[encounter];

const shots: Record<ReachV14Stage3Encounter, readonly ReachV14Shot[]> = {
  'bootes-void': [
    [0,-0.28,0.17,4.88,-0.15,0.26], [0.22,-0.18,0.13,3.27,-0.03,0.21],
    [0.50,0.12,0.07,1.57,-0.04,0.19], [0.77,0.24,0.04,1.30,0.07,0.24],
    [1,0.41,0.22,4.34,0.02,0.26],
  ],
  'sloan-wall': [
    [0,-0.74,0.30,5.01,-0.20,0.12], [0.21,-0.46,0.45,4.64,-0.16,0.16],
    [0.54,0.19,1.66,4.21,-0.08,0.24], [0.80,0.48,2.96,3.70,-0.06,0.23],
    [1,0.82,2.48,4.77,-0.02,0.22],
  ],
  'hercules-rings': [
    [0,-0.30,0.09,5.90,-0.27,0.43], [0.22,-0.31,0.13,4.46,-0.59,0.42],
    [0.54,0.19,0.28,4.92,0.02,0.45], [0.80,0.41,0.28,5.82,0.04,0.43],
    [1,0.58,0.34,6.32,0.03,0.43],
  ],
  'quasar-273': [
    [0,-0.25,0.12,4.97,-0.26,0.37], [0.23,-0.19,0.11,4.36,-0.32,0.34],
    [0.51,0.17,0.16,3.70,0.04,0.26], [0.78,0.46,0.28,3.95,0.27,0.22],
    [1,0.56,0.32,5.08,0.11,0.29],
  ],
  'j0313-shell': [
    [0,-0.21,0.11,6.03,0.50,0.39], [0.23,-0.15,0.13,4.80,0.65,0.45],
    [0.53,0.16,0.12,4.74,0.82,0.49], [0.78,0.22,0.16,4.92,0.75,0.47],
    [1,0.49,0.27,6.26,0.54,0.49],
  ],
  'perseus-filaments': [
    [0,-0.44,0.08,5.13,-0.21,0.32], [0.23,-0.45,0.14,4.34,-0.25,0.35],
    [0.52,0.23,0.22,4.12,-0.06,0.32], [0.79,0.47,0.27,5.44,0.02,0.39],
    [1,0.65,0.34,5.78,0.01,0.35],
  ],
};

export function reachV14Stage3Pose(encounter: ReachV14Stage3Encounter, center: Vector3,
  radius: number, fov: number, progress: number, inbound: boolean) {
  return reachV14ShotPose(shots[encounter], center, radius, fov, progress, inbound);
}
