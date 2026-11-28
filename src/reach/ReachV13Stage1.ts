import { Matrix4, Vector3 } from 'three';
import type { LandmarkDef } from '../data/landmarks';
import type { ReachStop } from './ReachDestinations';
import { reachV12Axes } from './ReachV12Stage1';

export const REACH_V13_STAGE1_INFO = {
  'ngc247-void': { kind: 'Sculptor Group spiral galaxy', name: 'NGC 247', distance: 'About 11 million light-years',
    description: 'A large, asymmetric stellar underdensity interrupts the northern disc. Stars are still present inside the region. Its outline and depth are illustrated here.' },
  'e0102-bands': { kind: 'Oxygen-rich supernova remnant', name: 'E0102', distance: 'About 200,000 light-years',
    description: 'Thin optical filaments (amber) and a nest of X-ray structures (cyan) trace different parts of the ejecta and shocks. False color separates the bands during the pass.' },
  'snr0540-wind': { kind: 'Pulsar wind nebula', name: 'SNR 0540', distance: 'About 160,000 light-years',
    description: 'A young pulsar powers a compact, elongated wind nebula inside older ejecta. The inclined inner structure and asymmetric polar emission are shown schematically.' },
  'ngc185-dust': { kind: 'Dust-bearing dwarf elliptical galaxy', name: 'NGC 185', distance: 'About 2 million light-years',
    description: 'Patchy dust near the centre absorbs background starlight. The recessed view exaggerates the cloud separations so their silhouettes can be followed.' },
  'fornax5-nested': { kind: 'Globular cluster in a dwarf galaxy', name: 'Fornax 5', distance: 'About 480,000 light-years',
    description: 'The cluster lies well away from the projected centre of the Fornax dwarf spheroidal. This scale transition shows the sparse host before resolving its compact cluster.' },
};

export type ReachV13Stage1Encounter = keyof typeof REACH_V13_STAGE1_INFO;
export const isReachV13Stage1Encounter = (id: string): id is ReachV13Stage1Encounter =>
  Object.hasOwn(REACH_V13_STAGE1_INFO, id);

// Outbound insertion order. The radius is a camera and geometry scale in parsecs.
const definitions = [
  ['l-v13-snr0540', 'snr0540-wind', 85.046675, -69.33172, 50_000, 7.2, 30, 'star:l17', 'remnant'],
  ['l-v13-e0102', 'e0102-bands', 16.01039, -72.03131, 61_000, 6.2, 34, 'galaxy:g4', 'remnant'],
  ['l-v13-fornax5', 'fornax5-nested', 40.58825, -34.101914, 147_000, 1_460, 36, 'l-ngc602', 'cluster'],
  ['l-v13-ngc185', 'ngc185-dust', 9.74154, 48.33738, 620_000, 1_050, 32, 'galaxy:g5', 'cluster'],
  ['l-v13-ngc247', 'ngc247-void', 11.78564, -20.76040, 3_400_000, 7_100, 30, 'galaxy:g14', 'cluster'],
] as const;

export const REACH_V13_STAGE1_LANDMARKS: readonly LandmarkDef[] = definitions.map(
  ([id, encounter, ra, dec, distancePc, radiusPc, , , kind]) => ({
    id, name: REACH_V13_STAGE1_INFO[encounter].name, kind, galaxy: null, ra, dec, distancePc, radiusPc,
    absMag: 65, color: [0, 0, 0], summary: REACH_V13_STAGE1_INFO[encounter].kind,
    description: REACH_V13_STAGE1_INFO[encounter].description, facts: {},
  }));

export const REACH_V13_STAGE1_STOPS: readonly ReachStop[] = definitions.map(
  ([id, encounter]) => ({ id, profile: 'landmark', ref: { kind: 'landmark', landmarkId: id },
    developerEncounter: encounter, label: REACH_V13_STAGE1_INFO[encounter].name }));

export const REACH_V13_STAGE1_INSERTIONS = new Map<string, ReachStop>(
  definitions.map((definition, index) => [definition[7], REACH_V13_STAGE1_STOPS[index]]));

const holds = Object.fromEntries(definitions.map(definition => [definition[1], definition[6]]));
export const reachV13Stage1ObserveSeconds = (encounter: ReachV13Stage1Encounter) => holds[encounter];

type Shot = readonly [progress: number, x: number, y: number, z: number, aimX: number, aimY: number];
const shots: Record<ReachV13Stage1Encounter, readonly Shot[]> = {
  'ngc247-void': [
    [0, -0.55, -0.10, 3.65, 0.03, 0.12], [0.26, -0.35, -0.07, 2.75, 0.12, 0.16],
    [0.57, 0.18, 0.20, 2.26, 0.31, 0.21], [0.80, 0.48, 0.22, 2.46, 0.19, 0.16],
    [1, 0.80, 0.42, 3.75, 0.10, 0.13],
  ],
  'e0102-bands': [
    [0, -0.58, -0.01, 3.35, 0.00, 0.14], [0.27, -0.31, 0.11, 2.75, 0.04, 0.17],
    [0.57, 0.26, 0.24, 2.64, 0.07, 0.15], [0.83, 0.56, 0.05, 2.89, 0.06, 0.13],
    [1, 0.82, -0.12, 3.65, 0, 0.11],
  ],
  'snr0540-wind': [
    [0, -0.55, -0.10, 3.35, 0.0, 0.10], [0.24, -0.32, 0.03, 1.96, 0.00, 0.10],
    [0.53, 0.22, 0.18, 1.32, 0.00, 0.11], [0.76, 0.36, 0.19, 1.47, 0.03, 0.11],
    [1, 0.77, 0.37, 3.45, 0.07, 0.16],
  ],
  'ngc185-dust': [
    [0, -0.52, 0.12, 3.42, 0.04, 0.11], [0.26, -0.20, 0.05, 1.42, 0.02, 0.04],
    [0.52, 0.013, 0.045, 0.63, 0.019, 0.052], [0.74, 0.23, 0.082, 0.81, 0.04, 0.069],
    [1, 0.52, 0.27, 3.47, 0.05, 0.12],
  ],
  'fornax5-nested': [
    [0, 0.012, 0.009, 0.067, 0, 0.008], [0.26, 0.022, 0.011, 0.071, 0, 0.010],
    [0.56, 0.034, 0.018, 0.104, 0.004, 0.010], [0.79, 0.075, 0.039, 0.29, -0.018, -0.012],
    [1, 0.25, 0.13, 1.85, -0.20, -0.18],
  ],
};

export function reachV13Stage1Pose(encounter: ReachV13Stage1Encounter, center: Vector3,
  radius: number, fov: number, progress: number, inbound: boolean) {
  const { right, up, direction } = reachV12Axes(center);
  const basis = new Matrix4().makeBasis(right, up, direction);
  const frames = shots[encounter];
  const next = frames.findIndex(frame => frame[0] > progress);
  const index = next < 1 ? frames.length - 2 : next - 1;
  const [start, end] = [frames[index], frames[index + 1]];
  const t = Math.min(1, Math.max(0, (progress - start[0]) / (end[0] - start[0])));
  const blend = t * t * (3 - 2 * t);
  const lerp = (i: number) => start[i] * (1 - blend) + end[i] * blend;
  const distance = Math.exp(Math.log(start[3]) * (1 - blend) + Math.log(end[3]) * blend);
  const fovScale = Math.tan(Math.PI * 25 / 180) / Math.tan(fov / 2);
  const offset = new Vector3(lerp(1) * (inbound ? -1 : 1), lerp(2), distance * fovScale)
    .applyMatrix4(basis).multiplyScalar(radius);
  const aim = new Vector3(lerp(4), lerp(5), 0).applyMatrix4(basis).multiplyScalar(radius);
  return { offset, up, aim, orientation: new Matrix4().lookAt(offset, aim, up) };
}
