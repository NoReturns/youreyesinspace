import { Matrix4, Vector3 } from 'three';
import type { LandmarkDef } from '../data/landmarks';
import type { ReachStop } from './ReachDestinations';
import { reachV12Axes } from './ReachV12Stage1';

export const REACH_V12_STAGE2_INFO = {
  'ngc4625-uv': { kind: 'False-color ultraviolet view', name: 'NGC 4625 Ultraviolet Disc',
    distance: 'About 31 million light-years',
    description: 'A small optical disc gives way to patchy ultraviolet spiral arms extending to about four times its radius. Cyan and violet encode the ultraviolet structure.' },
  'm60-ucd1': { kind: 'Ultracompact dwarf galaxy', name: 'M60-UCD1',
    distance: 'About 54 million light-years',
    description: 'The small companion lies about 6,600 parsecs in projection from M60. Its half-light radius is only about 24 parsecs. A staged zoom illustrates the contrast in scale.' },
  'wlm-sparse': { kind: 'Isolated irregular dwarf galaxy', name: 'WLM',
    distance: 'About 3 million light-years',
    description: 'A sparse sheet of old stars and scattered young associations sits well away from the Local Group giants. The camera picks out individual stars in the tilted field.' },
  'ic342-infrared': { kind: 'Infrared view through Milky Way dust', name: 'IC 342 Hidden Galaxy',
    distance: 'About 10 million light-years',
    description: 'Milky Way dust dims the optical view. A false-color infrared reveal shows IC 342 behind the foreground screen. The distance between the layers is compressed.' },
};

export type ReachV12Stage2Encounter = keyof typeof REACH_V12_STAGE2_INFO;
export function isReachV12Stage2Encounter(id: string): id is ReachV12Stage2Encounter {
  return Object.hasOwn(REACH_V12_STAGE2_INFO, id);
}

const observations: Record<ReachV12Stage2Encounter, number> = {
  'ngc4625-uv': 32, 'm60-ucd1': 36, 'wlm-sparse': 28, 'ic342-infrared': 34,
};
export function reachV12Stage2ObserveSeconds(encounter: ReachV12Stage2Encounter): number {
  return observations[encounter];
}

const definitions = [
  ['l-v12-ngc4625', 'ngc4625-uv', 190.46958, 41.27372, 9_500_000, 3_000],
  ['l-v12-m60ucd1', 'm60-ucd1', 190.89990, 11.53470, 16_500_000, 1_000],
  ['l-v12-wlm', 'wlm-sparse', 0.492, -15.461, 930_000, 1_550],
  ['l-v12-ic342', 'ic342-infrared', 56.70214, 68.09611, 3_100_000, 9_000],
] as const;

export const REACH_V12_STAGE2_LANDMARKS: readonly LandmarkDef[] = definitions.map(
  ([id, encounter, ra, dec, distancePc, radiusPc]) => ({
    id, name: REACH_V12_STAGE2_INFO[encounter].name, kind: 'cluster', galaxy: null, ra, dec,
    distancePc, radiusPc, absMag: 65, color: [0, 0, 0],
    summary: REACH_V12_STAGE2_INFO[encounter].kind,
    description: REACH_V12_STAGE2_INFO[encounter].description, facts: {},
  }));

export const REACH_V12_STAGE2_STOPS: readonly ReachStop[] = definitions.map(
  ([id, encounter]) => ({ id, profile: 'landmark', ref: { kind: 'landmark', landmarkId: id },
    developerEncounter: encounter, label: REACH_V12_STAGE2_INFO[encounter].name }));

type Shot = [progress: number, x: number, y: number, z: number, aimX: number, aimY: number];
const shots: Record<ReachV12Stage2Encounter, readonly Shot[]> = {
  'ngc4625-uv': [
    [0, -0.82, 0.24, 3.65, 0.07, 0.30], [0.23, -0.37, 0.02, 3.46, 0.12, 0.34],
    [0.61, 0.90, 0.46, 7.62, 0.18, 0.84], [1, 1.39, 0.81, 9.55, 0.24, 0.94],
  ],
  'm60-ucd1': [
    [0, -1.0, 0.55, 18.0, -3.27, 2.20], [0.16, -0.51, 0.25, 13.1, -2.56, 1.45],
    [0.35, -0.024, 0.010, 0.48, -0.015, 0.039],
    [0.56, 0.045, 0.023, 0.186, 0, 0.026], [0.70, -0.030, 0.014, 0.25, 0, 0.029],
    [0.86, 0.062, 0.045, 1.30, -0.09, 0.10], [1, 0.44, 0.63, 17.6, -3.00, 2.24],
  ],
  'wlm-sparse': [
    [0, -0.98, 0.35, 3.76, -0.13, 0.44], [0.29, -0.73, 0.04, 2.94, -0.11, 0.37],
    [0.68, 0.71, -0.25, 2.80, 0.12, 0.31], [1, 1.33, 0.21, 4.48, 0.18, 0.46],
  ],
  'ic342-infrared': [
    [0, -1.15, 0.43, 8.10, 0.08, 0.88], [0.28, -0.75, 0.31, 7.10, 0.06, 0.79],
    [0.64, 0.72, -0.02, 6.52, 0.18, 0.68], [1, 1.71, 0.44, 9.12, 0.24, 0.90],
  ],
};

export function reachV12Stage2Pose(encounter: ReachV12Stage2Encounter, center: Vector3,
  radius: number, fov: number, progress: number, inbound: boolean) {
  const { right, up, direction } = reachV12Axes(center);
  const basis = new Matrix4().makeBasis(right, up, direction);
  const frames = shots[encounter];
  const next = frames.findIndex(frame => frame[0] > progress);
  const index = next < 1 ? frames.length - 2 : next - 1;
  const [start, end] = [frames[index], frames[index + 1]];
  const t = Math.min(1, Math.max(0, (progress - start[0]) / (end[0] - start[0])));
  const blend = t * t * (3 - 2 * t);
  const linear = (i: number) => start[i] * (1 - blend) + end[i] * blend;
  const distance = encounter === 'm60-ucd1'
    ? Math.exp(Math.log(start[3]) * (1 - blend) + Math.log(end[3]) * blend)
    : linear(3);
  const fovScale = Math.tan(25 * Math.PI / 180) / Math.tan(fov / 2);
  const offset = new Vector3(linear(1) * (inbound ? -1 : 1), linear(2), distance * fovScale)
    .applyMatrix4(basis).multiplyScalar(radius);
  const aim = new Vector3(linear(4), linear(5), 0).applyMatrix4(basis).multiplyScalar(radius);
  return { offset, up, aim, orientation: new Matrix4().lookAt(offset, aim, up) };
}
