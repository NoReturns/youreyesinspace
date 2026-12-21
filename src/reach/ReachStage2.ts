import { Matrix4, Vector3 } from 'three';
import type { ReachStop } from './ReachDestinations';
import type { LandmarkDef } from '../data/landmarks';
import { GAL_NORTH, milkyWayCenterPc } from '../galaxy/frames';
import { reachImageAxes } from './ReachEncounterImages';

export type ReachStage2Encounter = 'sagittarius-stream' | 'ngc4650a-polar-ring';

export const REACH_STAGE2_LANDMARKS: readonly LandmarkDef[] = [
  { id: 'l-sgr-stream', name: 'Sagittarius Dwarf and Tidal Stream', kind: 'cluster', galaxy: null,
    ra: 283.76, dec: -30.48, distancePc: 26_300, radiusPc: 18_000, absMag: 65, color: [0, 0, 0],
    summary: 'A disrupting satellite of the Milky Way.',
    description: 'An illustrative pass alongside stars pulled from the Sagittarius dwarf.',
    facts: { 'Core distance': 'About 86,000 light-years' } },
  { id: 'l-ngc4650a', name: 'NGC 4650A', kind: 'cluster', galaxy: null,
    ra: 191.2062, dec: -40.7162, distancePc: 39_900_000, radiusPc: 15_500, absMag: 65, color: [0, 0, 0],
    summary: 'A galaxy with an inclined polar structure around its central stellar disc.',
    description: 'An original spatial model with an independently oriented host and polar structure.',
    facts: { 'Distance': 'About 130 million light-years' } },
];

export const REACH_STAGE2_STOPS: readonly ReachStop[] = [
  { id: 'l-sgr-stream', label: 'Sagittarius Dwarf and Tidal Stream', profile: 'landmark',
    ref: { kind: 'landmark', landmarkId: 'l-sgr-stream' }, developerEncounter: 'sagittarius-stream' },
  { id: 'l-ngc4650a', label: 'NGC 4650A Polar-ring Galaxy', profile: 'landmark',
    ref: { kind: 'landmark', landmarkId: 'l-ngc4650a' }, developerEncounter: 'ngc4650a-polar-ring' },
];

export const REACH_STAGE2_INFO = {
  'sagittarius-stream': {
    kind: 'Disrupting dwarf galaxy', name: 'Sagittarius Dwarf and Tidal Stream',
    distance: 'About 86,000 light-years',
    description: 'The distance is to the dwarf galaxy core. Stars stripped from the dwarf trace an arc around the Milky Way. The stream is brighter and denser here so its path can be followed.',
  },
  'ngc4650a-polar-ring': {
    kind: 'Polar-ring galaxy', name: 'NGC 4650A', distance: 'About 130 million light-years',
    description: 'The warmer central host and the blue polar structure lie in different planes. The changing view reveals both inclinations.',
  },
} satisfies Record<ReachStage2Encounter, { kind: string; name: string; distance: string; description: string }>;

export function reachStage2Axes(encounter: ReachStage2Encounter, center: Vector3) {
  if (encounter === 'sagittarius-stream') {
    const right = milkyWayCenterPc().sub(center).normalize();
    const up = GAL_NORTH.clone().addScaledVector(right, -GAL_NORTH.dot(right)).normalize();
    return { right, up, direction: new Vector3().crossVectors(right, up).normalize() };
  }
  const { direction, up } = reachImageAxes(center);
  return { direction, up, right: new Vector3().crossVectors(up, direction).normalize() };
}

/** A representative arc around the Galactic centre, in dwarf-relative presentation radii. */
export function reachStreamTrack(angle: number, out = new Vector3()): Vector3 {
  return out.set(1.05 * (1 - Math.cos(angle)), 0.98 * Math.sin(angle), 0.27 * Math.sin(1.7 * angle));
}

const ease = (value: number): number => {
  const t = Math.min(1, Math.max(0, value));
  return t * t * (3 - 2 * t);
};

export function reachStage2Pose(encounter: ReachStage2Encounter, center: Vector3,
  radius: number, fov: number, progress: number, inbound: boolean) {
  const { right, up, direction } = reachStage2Axes(encounter, center);
  const rotate = new Matrix4().makeBasis(right, up, direction);
  const side = inbound ? -1 : 1;
  const offset = new Vector3();
  const aim = new Vector3();
  if (encounter === 'sagittarius-stream') {
    const track = side * 0.88 * ease(progress / 0.61);
    const retreat = ease((progress - 0.53) / 0.47);
    reachStreamTrack(track, offset).add(new Vector3(-0.16, side * -0.12, 0.31));
    reachStreamTrack(track + side * 0.38 * ease(progress / 0.23), aim);
    offset.lerp(new Vector3(0.81, -0.08, 3.4), retreat);
    aim.lerp(new Vector3(0.88, 0.18, 0), retreat);
  } else {
    const t = ease(progress);
    const azimuth = side * (-0.57 + 1.19 * t);
    const latitude = 0.14 + 0.42 * t;
    const distance = 1.32 / Math.tan(fov / 2);
    offset.set(Math.sin(azimuth) * Math.cos(latitude), Math.sin(latitude),
      Math.cos(azimuth) * Math.cos(latitude)).multiplyScalar(distance);
    aim.set(0, 0.19 * ease(progress / 0.24), 0);
  }
  offset.applyMatrix4(rotate).multiplyScalar(radius);
  aim.applyMatrix4(rotate).multiplyScalar(radius);
  return { offset, up, orientation: new Matrix4().lookAt(offset, aim, up) };
}
