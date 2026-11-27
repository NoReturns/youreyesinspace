import { Matrix4, Vector3 } from 'three';
import type { LandmarkDef } from '../data/landmarks';
import type { ReachStop } from './ReachDestinations';
import { reachV12Axes } from './ReachV12Stage1';

export const REACH_V12_STAGE3_INFO = {
  'barnard-dust': { kind: 'Irregular dwarf galaxy', name: "Barnard's Galaxy (NGC 6822)",
    distance: 'About 1.6 million light-years',
    description: 'Clumps of young stars and bright gas sit among patchy dust and a diffuse older population. The stellar field and gas structures are illustrative.' },
  'ngc5474-offset': { kind: 'Asymmetric galaxy near M101', name: 'NGC 5474',
    distance: 'About 23 million light-years',
    description: 'The bright component lies off-centre from the distorted disc. Its nature is uncertain. M101 is shown nearby with compressed separation.' },
  'ngc5253-radio': { kind: 'False-color radio view of an embedded cluster', name: 'NGC 5253 Radio Supernebula',
    distance: 'About 11 million light-years',
    description: 'Dust inside the dwarf galaxy hides a very compact young cluster. A false-color radio view illustrates the surrounding ionized gas at magnified scale.' },
  'n49-shock': { kind: 'Supernova remnant in the LMC', name: 'N49 Shock Front',
    distance: 'About 160,000 light-years',
    description: 'The remnant brightens unevenly where the blast encounters dense gas. The modeled filaments trace a broken shock front, with fainter material on the opposite side.' },
};

export type ReachV12Stage3Encounter = keyof typeof REACH_V12_STAGE3_INFO;
export function isReachV12Stage3Encounter(id: string): id is ReachV12Stage3Encounter {
  return Object.hasOwn(REACH_V12_STAGE3_INFO, id);
}

const observations: Record<ReachV12Stage3Encounter, number> = {
  'barnard-dust': 28, 'ngc5474-offset': 30, 'ngc5253-radio': 38, 'n49-shock': 28,
};
export function reachV12Stage3ObserveSeconds(encounter: ReachV12Stage3Encounter): number {
  return observations[encounter];
}

const definitions = [
  ['l-v12-ngc6822', 'barnard-dust', 296.235, -14.789, 500_000, 1_100],
  ['l-v12-ngc5474', 'ngc5474-offset', 211.258, 53.662, 6_980_000, 3_800],
  ['l-v12-ngc5253', 'ngc5253-radio', 204.9832, -31.6401, 3_370_000, 1_000],
  ['l-v12-n49', 'n49-shock', 81.50167, -66.08389, 50_000, 11],
] as const;

export const REACH_V12_STAGE3_LANDMARKS: readonly LandmarkDef[] = definitions.map(
  ([id, encounter, ra, dec, distancePc, radiusPc]) => ({
    id, name: REACH_V12_STAGE3_INFO[encounter].name, kind: 'cluster', galaxy: null, ra, dec,
    distancePc, radiusPc, absMag: 65, color: [0, 0, 0],
    summary: REACH_V12_STAGE3_INFO[encounter].kind,
    description: REACH_V12_STAGE3_INFO[encounter].description, facts: {},
  }));

export const REACH_V12_STAGE3_STOPS: readonly ReachStop[] = definitions.map(
  ([id, encounter]) => ({ id, profile: 'landmark', ref: { kind: 'landmark', landmarkId: id },
    developerEncounter: encounter, label: REACH_V12_STAGE3_INFO[encounter].name }));

type Shot = [progress: number, x: number, y: number, z: number, aimX: number, aimY: number];
const shots: Record<ReachV12Stage3Encounter, readonly Shot[]> = {
  'barnard-dust': [
    [0, -0.82, 0.36, 3.85, 0.04, 0.45], [0.29, -0.66, 0.06, 3.24, -0.03, 0.47],
    [0.68, 0.81, -0.14, 3.13, 0.23, 0.51], [1, 1.42, 0.47, 4.62, 0.11, 0.52],
  ],
  'ngc5474-offset': [
    [0, -1.30, 0.57, 5.78, -0.52, 0.70], [0.24, -0.81, 0.16, 4.58, -0.26, 0.62],
    [0.63, 0.63, 0.12, 3.81, 0.06, 0.52], [1, 1.26, 0.37, 5.83, -0.38, 0.69],
  ],
  'ngc5253-radio': [
    [0, -0.66, 0.22, 4.42, -0.22, 0.42], [0.17, -0.44, 0.27, 2.65, -0.13, 0.23],
    [0.37, -0.011, 0.003, 0.12, 0.001, 0.011], [0.56, 0.013, -0.005, 0.056, 0, 0.009],
    [0.71, -0.007, 0.009, 0.084, 0.002, 0.012], [0.85, 0.163, 0.097, 1.85, -0.05, 0.22],
    [1, 0.91, 0.40, 4.81, -0.13, 0.47],
  ],
  'n49-shock': [
    [0, -0.98, 0.34, 3.93, 0.33, 0.33], [0.26, -0.62, 0.13, 3.32, 0.42, 0.38],
    [0.65, 0.73, -0.13, 3.04, 0.48, 0.38], [1, 1.17, 0.43, 4.38, 0.40, 0.48],
  ],
};

export function reachV12Stage3Pose(encounter: ReachV12Stage3Encounter, center: Vector3,
  radius: number, fov: number, progress: number, inbound: boolean) {
  const { right, up, direction } = reachV12Axes(center);
  const basis = new Matrix4().makeBasis(right, up, direction);
  const frames = shots[encounter];
  const elapsed = Math.max(0, Math.min(1, progress));
  const next = frames.findIndex(frame => frame[0] > elapsed);
  const index = next === -1 ? frames.length - 2 : next - 1;
  const [start, end] = [frames[index], frames[index + 1]];
  const t = (elapsed - start[0]) / (end[0] - start[0]);
  const blend = t * t * (3 - 2 * t);
  const linear = (i: number) => start[i] * (1 - blend) + end[i] * blend;
  const distance = encounter === 'ngc5253-radio'
    ? Math.exp(Math.log(start[3]) * (1 - blend) + Math.log(end[3]) * blend) : linear(3);
  const fovScale = Math.tan(25 * Math.PI / 180) / Math.tan(fov / 2);
  const offset = new Vector3(linear(1) * (inbound ? -1 : 1), linear(2), distance * fovScale)
    .applyMatrix4(basis).multiplyScalar(radius);
  const aim = new Vector3(linear(4), linear(5), 0).applyMatrix4(basis).multiplyScalar(radius);
  return { offset, up, aim, orientation: new Matrix4().lookAt(offset, aim, up) };
}
