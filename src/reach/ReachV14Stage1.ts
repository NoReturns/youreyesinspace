import { Matrix4, Vector3 } from 'three';
import type { LandmarkDef } from '../data/landmarks';
import type { ReachStop } from './ReachDestinations';
import { reachV12Axes } from './ReachV12Stage1';

export const REACH_V14_STAGE1_INFO = {
  'vfts352-contact': { kind: 'Overcontact binary in 30 Doradus', name: 'VFTS 352',
    distance: 'About 160,000 light-years',
    description: 'Two hot O stars share a photosphere and orbit in 1.12 days. The modeled surface shows the contact waist and then turns through a grazing eclipse. The orbital phase is time-compressed.' },
  'voorwerp-echo': { kind: 'Quasar ionization echo', name: "Hanny's Voorwerp",
    distance: 'About 650 million light-years',
    description: "An oxygen-bright cloud lies beside IC 2497. The galaxy's now-faint nucleus helped ionize distant gas when it was much brighter. Green traces [O III] emission. The cloud depth is illustrative." },
  'quipu-survey': { kind: 'X-ray cluster survey reconstruction', name: 'Quipu',
    distance: 'About 380-900 million light-years (light-travel distance)',
    description: 'Member clusters span redshifts 0.027 to 0.065. Surveyed galaxy clusters form a chain with shorter branches across roughly 1.4 billion light-years. The schematic compresses the scene and uses illustrative cluster positions and linking populations.' },
  'bullet-cluster': { kind: 'Merging galaxy clusters', name: 'Bullet Cluster',
    distance: 'About 3.5 billion light-years (light-travel distance)',
    description: 'The merging clusters are at redshift 0.296. Warm points show the optical galaxies. Rose traces hot X-ray gas and its bow shock. Cyan contours show mass inferred from lensing. The gas lags the two displaced mass concentrations in this schematic view.' },
};

export type ReachV14Stage1Encounter = keyof typeof REACH_V14_STAGE1_INFO;
export const isReachV14Stage1Encounter = (id: string): id is ReachV14Stage1Encounter =>
  Object.hasOwn(REACH_V14_STAGE1_INFO, id);

// The radii set encounter-local scales. Quipu uses a schematic survey viewpoint.
const definitions = [
  ['l-v14-vfts352', 'vfts352-contact', 84.618567, -69.188647, 50_000, 3.96e-7, 42, 'cluster', 'l-30dor'],
  ['l-v14-hannysvoorwerp', 'voorwerp-echo', 145.265625, 34.729197, 199_000_000, 36_000, 43, 'cluster', 'l-hoag'],
  ['l-v14-quipu', 'quipu-survey', 73.55, -9.05, 181_000_000, 24_000_000, 47, 'cluster', 'l-tadpole'],
  ['l-v14-bullet', 'bullet-cluster', 104.612083, -55.9725, 1_040_000_000, 680_000, 45, 'cluster', 'galaxy:g57'],
] as const;

export const REACH_V14_STAGE1_LANDMARKS: readonly LandmarkDef[] = definitions.map(
  ([id, encounter, ra, dec, distancePc, radiusPc, , kind]) => ({
    id, name: REACH_V14_STAGE1_INFO[encounter].name, kind, galaxy: null, ra, dec, distancePc, radiusPc,
    absMag: 65, color: [0, 0, 0], summary: REACH_V14_STAGE1_INFO[encounter].kind,
    description: REACH_V14_STAGE1_INFO[encounter].description, facts: {},
  }));

export const REACH_V14_STAGE1_STOPS: readonly ReachStop[] = definitions.map(([id, encounter]) => ({
  id, label: REACH_V14_STAGE1_INFO[encounter].name, profile: 'landmark',
  ref: { kind: 'landmark', landmarkId: id }, developerEncounter: encounter,
}));

export const REACH_V14_STAGE1_INSERTIONS = new Map<string, ReachStop>(
  definitions.map((definition, index) => [definition[8], REACH_V14_STAGE1_STOPS[index]]));

const holds = Object.fromEntries(definitions.map(definition => [definition[1], definition[6]]));
export const reachV14Stage1ObserveSeconds = (encounter: ReachV14Stage1Encounter) => holds[encounter];

export type ReachV14Shot = readonly [progress: number, x: number, y: number, z: number, aimX: number, aimY: number];
type Shot = ReachV14Shot;
const shots: Record<ReachV14Stage1Encounter, readonly Shot[]> = {
  'bullet-cluster': [
    [0, -0.15, 0.09, 4.35, -0.11, 0.06], [0.23, -0.10, 0.06, 3.55, -0.12, 0.06],
    [0.69, 0.04, 0.11, 3.44, -0.12, 0.06], [0.87, 0.23, 0.16, 3.60, -0.16, 0.04],
    [1, 0.39, 0.22, 4.42, -0.14, 0.04],
  ],
  'quipu-survey': [
    [0, -0.89, -0.10, 2.46, -0.52, 0.12], [0.23, -0.46, 0.14, 2.34, -0.38, 0.09],
    [0.46, 0.13, 0.29, 2.95, -0.19, 0.04], [0.76, 0.56, 0.38, 4.15, 0.03, 0.26],
    [1, 0.74, 0.53, 4.78, 0.08, 0.22],
  ],
  'voorwerp-echo': [
    [0, -0.37, 0.08, 3.92, -0.29, 0.24], [0.23, -0.26, 0.09, 3.19, -0.27, 0.19],
    [0.48, 0.17, 0.11, 2.91, -0.04, 0.07], [0.77, 0.34, 0.20, 3.02, 0.03, 0.03],
    [1, 0.50, 0.24, 4.09, -0.08, 0.07],
  ],
  'vfts352-contact': [
    [0, -0.28, 0.29, 3.42, -0.12, 0.06], [0.23, -0.16, 0.25, 2.83, -0.10, 0.17],
    [0.53, 0.10, 0.22, 2.80, -0.12, 0.23], [0.76, 0.17, 0.14, 3.04, -0.12, 0.31],
    [1, 0.32, 0.22, 3.59, -0.12, 0.15],
  ],
};

export function reachV14Stage1Pose(encounter: ReachV14Stage1Encounter, center: Vector3,
  radius: number, fov: number, progress: number, inbound: boolean) {
  return reachV14ShotPose(shots[encounter], center, radius, fov, progress, inbound);
}

export function reachV14ShotPose(frames: readonly ReachV14Shot[], center: Vector3,
  radius: number, fov: number, progress: number, inbound: boolean) {
  const { right, up, direction } = reachV12Axes(center);
  const basis = new Matrix4().makeBasis(right, up, direction);
  const next = frames.findIndex(frame => frame[0] > progress);
  const index = next < 1 ? frames.length - 2 : next - 1;
  const [start, end] = [frames[index], frames[index + 1]];
  const t = Math.min(1, Math.max(0, (progress - start[0]) / (end[0] - start[0])));
  const blend = t * t * (3 - 2 * t);
  const lerp = (i: number) => start[i] * (1 - blend) + end[i] * blend;
  const scale = Math.tan(25 * Math.PI / 180) / Math.tan(fov / 2);
  const offset = new Vector3(lerp(1) * (inbound ? -1 : 1), lerp(2), lerp(3) * scale)
    .applyMatrix4(basis).multiplyScalar(radius);
  const aim = new Vector3(lerp(4), lerp(5), 0).applyMatrix4(basis).multiplyScalar(radius);
  return { offset, up, aim, orientation: new Matrix4().lookAt(offset, aim, up) };
}
