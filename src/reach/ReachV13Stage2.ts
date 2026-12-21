import { Matrix4, Vector3 } from 'three';
import type { LandmarkDef } from '../data/landmarks';
import type { ReachStop } from './ReachDestinations';
import { reachV12Axes } from './ReachV12Stage1';

export const REACH_V13_STAGE2_INFO = {
  'hh1177-disc': { kind: 'Massive young stellar system', name: 'HH 1177', distance: 'About 160,000 light-years',
    description: 'A rotating disc feeds a massive forming star. Optical observations trace jets on opposite sides of the disc. The disc is enlarged relative to the jets to show their geometry.' },
  'sn1885-absorption': { kind: 'Supernova absorption remnant', name: 'SN 1885A', distance: 'About 2.5 million light-years',
    description: 'Ejecta absorb starlight from Andromeda’s bulge. The view alternates between schematic calcium-rich and iron-rich absorption patterns. The remnant is seen in silhouette.' },
  'smcx1-warp': { kind: 'Eclipsing X-ray pulsar binary', name: 'SMC X-1', distance: 'About 200,000 light-years',
    description: 'A supergiant eclipses the accreting neutron star. The bending disc also obscures the compact source as the viewing geometry changes. The eclipse and warp are compressed into a schematic sequence.' },
  'sn1993j-radio': { kind: 'Type IIb radio supernova remnant', name: 'SN 1993J', distance: 'About 12 million light-years',
    description: 'Radio interferometry resolved a growing shell. This false-color sequence shows four representative observing years at a common image scale. Faint outlines mark earlier radii.' },
  'mrk71-channel': { kind: 'Candidate ionizing-photon escape channel', name: 'Mrk 71', distance: 'About 11 million light-years',
    description: 'A young cluster in NGC 2366 sits beside a low-density outflow. Gas conditions suggest a possible escape path for ionizing photons. The open channel is an interpretation of those conditions.' },
};
export type ReachV13Stage2Encounter = keyof typeof REACH_V13_STAGE2_INFO;
export const isReachV13Stage2Encounter = (id: string): id is ReachV13Stage2Encounter =>
  Object.hasOwn(REACH_V13_STAGE2_INFO, id);

// ICRS centres and rounded host distances. Radius sets the authored framing scale.
const definitions = [
  ['l-v13-hh1177', 'hh1177-disc', 87.23004125, -70.08627194, 50_000, 1.8, 36, 'l-ngc1850', 'nebula'],
  ['l-v13-smcx1', 'smcx1-warp', 19.27144, -73.44334, 61_000, 0.00000115, 38, 'l-ngc346', 'cluster'],
  ['l-v13-sn1885a', 'sn1885-absorption', 10.67963, 41.26783, 780_000, 1.05, 34, 'star:l23', 'remnant'],
  ['l-v13-sn1993j', 'sn1993j-radio', 148.85323, 69.02047, 3_630_000, 0.087, 40, 'l-v12-ngc4449', 'remnant'],
  ['l-v13-mrk71', 'mrk71-channel', 112.17833, 69.18917, 3_400_000, 90, 36, 'l-v12-ngc4449', 'nebula'],
] as const;

export const REACH_V13_STAGE2_LANDMARKS: readonly LandmarkDef[] = definitions.map(
  ([id, encounter, ra, dec, distancePc, radiusPc, , , kind]) => ({
    id, name: REACH_V13_STAGE2_INFO[encounter].name, kind, galaxy: null, ra, dec, distancePc, radiusPc,
    absMag: 65, color: [0, 0, 0], summary: REACH_V13_STAGE2_INFO[encounter].kind,
    description: REACH_V13_STAGE2_INFO[encounter].description, facts: {},
  }));
export const REACH_V13_STAGE2_STOPS: readonly ReachStop[] = definitions.map(
  ([id, encounter]) => ({ id, profile: 'landmark', ref: { kind: 'landmark', landmarkId: id },
    developerEncounter: encounter, label: REACH_V13_STAGE2_INFO[encounter].name }));
export function reachV13Stage2Following(anchorId: string): readonly ReachStop[] {
  return REACH_V13_STAGE2_STOPS.filter((_, index) => definitions[index][7] === anchorId);
}
const holds = Object.fromEntries(definitions.map(definition => [definition[1], definition[6]]));
export const reachV13Stage2ObserveSeconds = (encounter: ReachV13Stage2Encounter) => holds[encounter];

// Common-point outer radii in mas from Marti-Vidal et al., Table 1.
const radioReferenceRadius = 4.94;
export const SN1993J_EPOCHS = [
  { year: '1993', start: 0, radius: 0.67 / radioReferenceRadius },
  { year: '1995', start: 0.24, radius: 2.11 / radioReferenceRadius },
  { year: '1998', start: 0.47, radius: 3.74 / radioReferenceRadius },
  { year: '2001', start: 0.70, radius: 1 },
] as const;
export function reachSn1993jEpoch(progress: number): number {
  return SN1993J_EPOCHS.findLastIndex(epoch => epoch.start <= Math.max(0, progress));
}
export function reachSn1885Band(progress: number): string {
  return progress < 0.53 ? 'Calcium' : 'Iron';
}

type Shot = readonly [progress: number, x: number, y: number, z: number, aimX: number, aimY: number];
const shots: Record<ReachV13Stage2Encounter, readonly Shot[]> = {
  'hh1177-disc': [[0,-.32,.08,4.0,0,.24],[.27,-.23,.16,3.15,.03,.23],
    [.64,.26,.27,2.95,.05,.22],[1,.57,.32,4.05,.04,.24]],
  'sn1885-absorption': [[0,-.29,.16,3.80,.12,.24],[.23,-.12,.08,2.85,.11,.20],
    [.48,.07,.07,2.45,.11,.22],[.73,.17,.08,2.53,.13,.25],[1,.48,.26,3.94,.15,.25]],
  'smcx1-warp': [[0,-.38,.055,3.86,0,.23],[.20,-.22,.046,3.06,.02,.24],
    [.43,-.06,.014,2.98,.02,.22],[.64,.14,.045,2.94,.03,.22],[1,.58,.19,4.1,.07,.23]],
  'sn1993j-radio': [[0,-.08,.11,3.42,0,.28],[1,-.08,.11,3.42,0,.28]],
  'mrk71-channel': [[0,-.44,.02,3.65,.05,.25],[.24,-.26,.07,3.15,.09,.22],
    [.55,.16,.19,2.77,.20,.26],[.79,.45,.23,2.98,.17,.28],[1,.74,.32,3.85,.12,.25]],
};

export function reachV13Stage2Pose(encounter: ReachV13Stage2Encounter, center: Vector3,
  radius: number, fov: number, progress: number, inbound: boolean) {
  const { right, up, direction } = reachV12Axes(center);
  const basis = new Matrix4().makeBasis(right, up, direction);
  const frames = shots[encounter];
  const next = frames.findIndex(frame => frame[0] > progress);
  const index = next < 1 ? frames.length - 2 : next - 1;
  const [start, end] = [frames[index], frames[index + 1]];
  const t = Math.min(1, Math.max(0, (progress - start[0]) / (end[0] - start[0])));
  const blend = t * t * (3 - 2 * t);
  const value = (i: number) => start[i] * (1 - blend) + end[i] * blend;
  const offset = new Vector3(value(1) * (inbound ? -1 : 1), value(2),
    value(3) * Math.tan(Math.PI * 25 / 180) / Math.tan(fov / 2)).applyMatrix4(basis).multiplyScalar(radius);
  const aim = new Vector3(value(4), value(5), 0).applyMatrix4(basis).multiplyScalar(radius);
  return { offset, up, aim, orientation: new Matrix4().lookAt(offset, aim, up) };
}
