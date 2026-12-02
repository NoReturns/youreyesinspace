import { Matrix4, Vector3 } from 'three';
import type { LandmarkDef } from '../data/landmarks';
import { GAL_NORTH } from '../galaxy/frames';
import type { ReachStop } from './ReachDestinations';
import { reachV12Axes } from './ReachV12Stage1';

const info = {
  'frb-cluster': { kind: 'Repeating fast radio burst in an old globular cluster', name: 'FRB 20200120E',
    distance: 'About 11.7 million light-years',
    description: 'Very long baseline radio observations locate the repeater about two parsecs in projection from the centre of an old M81 globular cluster. The violet circles are slow radio localization cues.' },
  'circinus-masers': { kind: 'Doppler map of nuclear water masers', name: 'Circinus Water Masers',
    distance: 'About 14 million light-years',
    description: 'Microwave maser spots trace a warped disc and a wide-angle outflow within a parsec of the nucleus. Blue and red indicate schematic velocities toward and away from us.' },
  'boomerang-outflow': { kind: 'Preplanetary nebula with an ultracold outflow', name: 'Boomerang Nebula',
    distance: 'About 5,000 light-years',
    description: 'A narrow optical hourglass sits inside a wider molecular outflow. The broad blue structure interprets carbon monoxide observations of gas colder than the cosmic microwave background.' },
  'fermi-bubbles': { kind: 'Gamma-ray structures above and below the Milky Way', name: 'Fermi Bubbles',
    distance: 'About 27,000 light-years',
    description: 'The distance refers to the Galactic center between the lobes. Two lobes extend tens of thousands of light-years above and below the Milky Way. Violet marks an illustrative gamma-ray map. The cause of the bubbles remains under study.' },
  'ngc4550-counterrotation': { kind: 'Lenticular galaxy with counterrotating stellar discs', name: 'NGC 4550',
    distance: 'About 54 million light-years',
    description: 'Spectroscopy separates two stellar populations orbiting in opposite directions in one overlapping disc. Spectral colors and accelerated motion illustrate the measured kinematics.' },
};
export const REACH_V13_STAGE4_INFO = info;
export type ReachV13Stage4Encounter = keyof typeof info;
export const isReachV13Stage4Encounter = (id: string): id is ReachV13Stage4Encounter => Object.hasOwn(info, id);

// ICRS positions, rounded distances and authored scene radii in parsecs.
const entries = [
  ['l-v13-boomerang', 'boomerang-outflow', 191.19205, -54.52037, 1530, .36, 37, 'l-m57', 'nebula'],
  ['l-v13-fermi', 'fermi-bubbles', 266.4051, -28.936175, 8250, 8100, 39, 'sgra', 'nebula'],
  ['l-v13-frb20200120e', 'frb-cluster', 149.477914, 68.816904, 3_600_000, 7, 38, 'galaxy:g19', 'cluster'],
  ['l-v13-circinusmasers', 'circinus-masers', 213.291458, -65.339222, 4_200_000, .90, 39, 'l-v12-ngc5253', 'cluster'],
  ['l-v13-ngc4550', 'ngc4550-counterrotation', 188.877464, 12.220811, 16_500_000, 7000, 40, 'l-v12-m60ucd1', 'cluster'],
] as const;
export const REACH_V13_STAGE4_LANDMARKS: readonly LandmarkDef[] = entries.map(
  ([id, encounter, ra, dec, distancePc, radiusPc,,, kind]) => ({
    id, name: info[encounter].name, kind, galaxy: null, ra, dec, distancePc, radiusPc,
    absMag: 65, color: [0,0,0], summary: info[encounter].kind, description: info[encounter].description, facts: {},
  }));
export const REACH_V13_STAGE4_STOPS: readonly ReachStop[] = entries.map(([id, encounter]) => ({
  id, profile: 'landmark', ref: { kind: 'landmark', landmarkId: id },
  developerEncounter: encounter, label: info[encounter].name,
}));
export function reachV13Stage4Following(anchor: string) {
  return REACH_V13_STAGE4_STOPS.filter((_, index) => entries[index][7] === anchor);
}
const durations = Object.fromEntries(entries.map(entry => [entry[1], entry[6]]));
export const reachV13Stage4ObserveSeconds = (encounter: ReachV13Stage4Encounter) => durations[encounter];

export function reachV13Stage4Axes(encounter: ReachV13Stage4Encounter, center: Vector3) {
  if (encounter !== 'fermi-bubbles') return reachV12Axes(center);
  const direction = center.clone().negate().normalize();
  direction.addScaledVector(GAL_NORTH, .20-direction.dot(GAL_NORTH)).normalize();
  const up = GAL_NORTH.clone().addScaledVector(direction, -GAL_NORTH.dot(direction)).normalize();
  return { direction, up, right: new Vector3().crossVectors(up, direction).normalize() };
}

type Shot = readonly [number, number, number, number, number, number];
const shots: Record<ReachV13Stage4Encounter, readonly Shot[]> = {
  'frb-cluster': [[0,-.54,.23,3.40,.17,.18],[.30,-.36,.20,2.57,.14,.15],
    [.69,.32,.18,1.83,.07,.11],[1,.60,.28,3.38,.17,.18]],
  'circinus-masers': [[0,-.46,.15,3.43,.04,.13],[.29,-.28,.16,2.80,.04,.16],
    [.69,.31,.24,2.49,.04,.19],[1,.51,.24,3.51,.04,.15]],
  'boomerang-outflow': [[0,-.50,.18,3.77,.04,.27],[.34,-.35,.18,3.25,.04,.31],
    [.69,.35,.23,3.54,.07,.29],[1,.50,.24,4.00,.05,.25]],
  'fermi-bubbles': [[0,-.15,.18,4.32,0,.29],[.35,-.16,.16,3.89,0,.30],
    [.68,.30,.23,3.96,.06,.33],[1,.45,.32,4.32,.06,.28]],
  'ngc4550-counterrotation': [[0,-.46,.14,4.02,.04,.15],[.31,-.36,.32,3.38,.04,.17],
    [.70,.36,.38,3.46,.06,.17],[1,.55,.22,4.04,.08,.17]],
};

export function reachV13Stage4Pose(encounter: ReachV13Stage4Encounter, center: Vector3,
  radius: number, fov: number, progress: number, inbound: boolean) {
  const { right, up, direction } = reachV13Stage4Axes(encounter, center);
  const basis = new Matrix4().makeBasis(right, up, direction);
  const frames = shots[encounter];
  const segment = frames.findIndex(frame => frame[0] > progress);
  const index = segment < 1 ? frames.length-2 : segment-1;
  const [start, end] = [frames[index], frames[index+1]];
  const t = Math.min(1, Math.max(0,(progress-start[0])/(end[0]-start[0])));
  const blend = t*t*(3-2*t);
  const at = (i: number) => start[i]*(1-blend)+end[i]*blend;
  const offset = new Vector3(at(1)*(inbound?-1:1),at(2),
    at(3)*Math.tan(Math.PI*25/180)/Math.tan(fov/2)).applyMatrix4(basis).multiplyScalar(radius);
  const aim = new Vector3(at(4),at(5),0).applyMatrix4(basis).multiplyScalar(radius);
  return { offset, up, aim, orientation: new Matrix4().lookAt(offset, aim, up) };
}
