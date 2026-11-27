import { Matrix4, Vector3 } from 'three';
import type { LandmarkDef } from '../data/landmarks';
import type { ReachStop } from './ReachDestinations';
import { reachImageAxes } from './ReachEncounterImages';

export const REACH_V12_STAGE1_INFO = {
  'm77-cone': { kind: 'Seyfert 2 galaxy', name: 'M77 Ionization Cone', distance: 'About 42 million light-years',
    description: 'Radiation from an obscured active nucleus lights a wedge of surrounding gas. The gas colors and depth are illustrative.' },
  'virgo-hydrogen': { kind: 'False-color 21 cm radio view', name: 'NGC 4532 / DDO 137', distance: 'About 45 million light-years',
    description: 'A neutral hydrogen bridge joins two dwarfs. The extended southwest tail is shown in false color with compressed length and illustrative depth.' },
  'm31-recurrent-nova': { kind: 'Recurrent nova and super-remnant', name: 'M31N 2008-12a', distance: 'About 2.5 million light-years',
    description: 'A repeated nova eruption flashes within a much older shell. The illustrated flash is time-compressed. The shell persists throughout.' },
  'n44-superbubble': { kind: 'Stellar superbubble', name: 'N44 Superbubble', distance: 'About 160,000 light-years',
    description: 'Stellar winds and supernovae evacuated a cavity in the Large Magellanic Cloud. An oblique pass separates its near rim and far wall.' },
};

export type ReachV12Encounter = keyof typeof REACH_V12_STAGE1_INFO;
export function isReachV12Encounter(id: string): id is ReachV12Encounter {
  return Object.hasOwn(REACH_V12_STAGE1_INFO, id);
}

const observations: Record<ReachV12Encounter, number> = {
  'm77-cone': 28, 'virgo-hydrogen': 38, 'm31-recurrent-nova': 28, 'n44-superbubble': 26,
};

export function reachV12ObserveSeconds(encounter: ReachV12Encounter): number {
  return observations[encounter];
}

const definitions = [
  // M77 uses the local g38 centre and a narrow-line region presentation radius.
  ['l-v12-m77', 'm77-cone', 40.670, -0.013, 12_900_000, 800],
  ['l-v12-ngc4532', 'virgo-hydrogen', 188.600, 6.4197, 13_800_000, 42_000],
  ['l-v12-m31nova', 'm31-recurrent-nova', 11.37004, 41.90275, 780_000, 67],
  ['l-v12-n44', 'n44-superbubble', 80.54, -67.96, 50_000, 33],
] as const;

export const REACH_V12_STAGE1_LANDMARKS: readonly LandmarkDef[] = definitions.map(
  ([id, encounter, ra, dec, distancePc, radiusPc]) => ({
    id, name: REACH_V12_STAGE1_INFO[encounter].name, kind: 'cluster', galaxy: null, ra, dec,
    distancePc, radiusPc, absMag: 65, color: [0, 0, 0],
    summary: REACH_V12_STAGE1_INFO[encounter].kind,
    description: REACH_V12_STAGE1_INFO[encounter].description, facts: {},
  }));

export const REACH_V12_STAGE1_STOPS: readonly ReachStop[] = [...definitions].sort((a, b) => a[4] - b[4]).map(
  ([id, encounter]) => ({ id, profile: 'landmark', ref: { kind: 'landmark', landmarkId: id },
    developerEncounter: encounter, label: REACH_V12_STAGE1_INFO[encounter].name }));

export function reachV12Axes(center: Vector3) {
  const { direction, up } = reachImageAxes(center);
  return { direction, up, right: new Vector3().crossVectors(up, direction).normalize() };
}

// Coordinates are expressed in presentation radii. The hydrogen tail is compressed
// so that the two dwarfs are still recognizable in the final wide frame.
type Shot = [x: number, y: number, depth: number, lookX: number, lookY: number];
const shots: Record<ReachV12Encounter, readonly Shot[]> = {
  'm77-cone': [[-0.70, 0.36, 3.35, 0.11, 0.42], [-0.28, -0.08, 2.97, 0.26, 0.56],
    [0.68, 0.20, 3.19, 0.32, 0.55], [1.14, 0.52, 3.95, 0.18, 0.32]],
  'virgo-hydrogen': [[-0.58, 0.35, 2.48, 0.01, 0.12], [0.23, -0.12, 2.35, 0, 0.10],
    [0.76, 0.57, 3.65, -0.48, -0.06], [0.43, 1.08, 6.70, -1.79, -0.15]],
  'm31-recurrent-nova': [[-0.63, 0.35, 3.20, 0.05, 0.33], [-0.37, 0.02, 3.11, 0.02, 0.42],
    [0.37, -0.05, 3.15, -0.02, 0.43], [0.80, 0.29, 3.71, 0.04, 0.32]],
  'n44-superbubble': [[-0.76, 0.33, 3.23, -0.06, 0.48], [-0.45, -0.18, 3.04, -0.06, 0.45],
    [0.56, -0.02, 3.04, 0.05, 0.46], [0.95, 0.41, 3.60, 0.13, 0.40]],
};

export function reachV12Pose(encounter: ReachV12Encounter, center: Vector3,
  radius: number, fov: number, progress: number, inbound: boolean) {
  const { right, up, direction } = reachV12Axes(center);
  const basis = new Matrix4().makeBasis(right, up, direction);
  const frames = shots[encounter];
  const time = Math.max(0, Math.min(1, progress)) * (frames.length - 1);
  const segment = Math.min(Math.floor(time), frames.length - 2);
  const t = time - segment;
  const mix = t * t * (3 - 2 * t);
  const at = (i: number) => frames[segment][i] * (1 - mix) + frames[segment + 1][i] * mix;
  const side = inbound ? -1 : 1;
  const fovScale = Math.tan(25 * Math.PI / 180) / Math.tan(fov / 2);
  const offset = new Vector3(at(0) * side, at(1), at(2) * fovScale).applyMatrix4(basis).multiplyScalar(radius);
  const aim = new Vector3(at(3), at(4), 0).applyMatrix4(basis).multiplyScalar(radius);
  return { offset, up, aim, orientation: new Matrix4().lookAt(offset, aim, up) };
}
