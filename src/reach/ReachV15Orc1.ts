import type { Vector3 } from 'three';
import type { LandmarkDef } from '../data/landmarks';
import type { ReachStop } from './ReachDestinations';
import { reachV14ShotPose, type ReachV14Shot } from './ReachV14Stage1';

export const ORC1_ENCOUNTER = 'orc1-radio';
export const ORC1_INFO = {
  name: 'ORC-1 (ORC J2103-6200)',
  kind: '1.284 GHz radio | False colour',
  distance: 'About 5.6 billion light-years (light-travel distance)',
  description: 'The central host has a photometric redshift of about 0.55. The rim and faint interior arcs map radio emission across a ring about 520 kpc wide. The small central elliptical is the optical host. The shell and camera perspective are a schematic reconstruction.',
};

export const ORC1_LANDMARK: LandmarkDef = {
  id: 'l-v15-orc1', name: ORC1_INFO.name, kind: 'cluster', galaxy: null,
  ra: 315.74292, dec: -62.00444, distancePc: 2_050_000_000, radiusPc: 260_000,
  absMag: 65, color: [0, 0, 0], summary: ORC1_INFO.kind,
  description: ORC1_INFO.description, facts: {},
};

export const ORC1_STOP: ReachStop = {
  id: ORC1_LANDMARK.id, label: ORC1_INFO.name, profile: 'landmark',
  ref: { kind: 'landmark', landmarkId: ORC1_LANDMARK.id }, developerEncounter: ORC1_ENCOUNTER,
};

export const ORC1_HOLD_SECONDS = 44;

// Revision 2 looks across the schematic radio map without moving its samples.
export const ORC1_OBSERVATION_CAMERA = Object.freeze({ axis: Object.freeze([0, 1, 0] as const),
  degreesPerSecond: 0.05, rampSeconds: 18, maxDegrees: 8 });

const shots: readonly ReachV14Shot[] = [
  [0, -0.45, 0.08, 4.65, -0.87, 0.68],
  [0.24, -0.35, 0.13, 3.78, -0.77, 0.54],
  [0.51, -0.02, 0.20, 3.56, -0.69, 0.51],
  [0.76, 0.29, 0.19, 3.73, -0.54, 0.52],
  [1, 0.62, 0.32, 4.52, -0.48, 0.65],
];

export function reachOrc1Pose(center: Vector3, radius: number, fov: number, progress: number, inbound: boolean) {
  return reachV14ShotPose(shots, center, radius, fov, progress, inbound);
}
