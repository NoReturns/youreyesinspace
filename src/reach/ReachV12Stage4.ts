import { Matrix4, Vector3 } from 'three';
import { PARSEC_KM } from '../core/constants';
import type { LandmarkDef } from '../data/landmarks';
import { raDecToScene } from '../math/frames';
import type { ReachStop } from './ReachDestinations';
import { reachV12Axes } from './ReachV12Stage1';

export const REACH_V12_STAGE4_INFO = {
  'mirach-depth': { kind: 'Foreground sightline to a lenticular galaxy', name: "NGC 404 (Mirach's Ghost)",
    distance: 'About 11 million light-years',
    description: 'From near Earth the magnified sightline puts Mirach beside NGC 404. The red giant is about 200 light-years away. The voyage leaves it behind and resolves the much more distant galaxy.' },
  'fireworks-history': { kind: 'Spiral galaxy and historical supernovae', name: 'NGC 6946 (Fireworks Galaxy)',
    distance: 'About 25.2 million light-years',
    description: 'Compressed historical time. Four recorded supernovae brighten in discovery order at their observed positions. Their appearance and durations are illustrative.' },
  'ngc4449-starburst': { kind: 'Irregular starburst galaxy', name: 'NGC 4449',
    distance: 'About 12.5 million light-years',
    description: 'Young stars, warm dust and glowing gas form a connected network across the dwarf galaxy. The illustrative colors distinguish dusty filaments from exposed star-forming regions.' },
};

export type ReachV12Stage4Encounter = keyof typeof REACH_V12_STAGE4_INFO;

export function isReachV12Stage4Encounter(id: string): id is ReachV12Stage4Encounter {
  return Object.hasOwn(REACH_V12_STAGE4_INFO, id);
}

export const FIREWORKS_SECONDS = 50;
const observations: Record<ReachV12Stage4Encounter, number> = {
  'mirach-depth': 34, 'fireworks-history': FIREWORKS_SECONDS, 'ngc4449-starburst': 32,
};

export function reachV12Stage4ObserveSeconds(encounter: ReachV12Stage4Encounter): number {
  return observations[encounter];
}

export const MIRACH_PC = raDecToScene(17.43292, 35.62055).multiplyScalar(61.3);
const fireworksRa = (20 + 34 / 60 + 52.332 / 3600) * 15;
const fireworksDec = 60 + 9 / 60 + 13.24 / 3600;
const definitions = [
  ['l-v12-ngc404', 'mirach-depth', 17.36250, 35.71778, 3_370_000, 2_400],
  ['l-v12-ngc6946', 'fireworks-history', fireworksRa, fireworksDec, 7_720_000, 13_000],
  ['l-v12-ngc4449', 'ngc4449-starburst', 187.04635, 44.09367, 3_830_000, 3_200],
] as const;

export const REACH_V12_STAGE4_LANDMARKS: readonly LandmarkDef[] = definitions.map(
  ([id, encounter, ra, dec, distancePc, radiusPc]) => ({
    id, name: REACH_V12_STAGE4_INFO[encounter].name, kind: 'cluster', galaxy: null, ra, dec,
    distancePc, radiusPc, absMag: 65, color: [0, 0, 0],
    summary: REACH_V12_STAGE4_INFO[encounter].kind,
    description: REACH_V12_STAGE4_INFO[encounter].description, facts: {},
  }));

export const REACH_V12_STAGE4_STOPS: readonly ReachStop[] = definitions.map(
  ([id, encounter]) => ({ id, profile: 'landmark', ref: { kind: 'landmark', landmarkId: id },
    developerEncounter: encounter, label: REACH_V12_STAGE4_INFO[encounter].name }));

// Richards et al. (2020), Table 1. J2000 absolute coordinates projected against the host.
export const FIREWORKS_EVENTS = [
  { name: 'SN 1980K', start: 6, ra: [20, 35, 30.07], dec: [60, 6, 23.7] },
  { name: 'SN 2002hh', start: 16, ra: [20, 34, 44.29], dec: [60, 7, 19.0] },
  { name: 'SN 2004et', start: 26, ra: [20, 35, 25.33], dec: [60, 7, 17.7] },
  { name: 'SN 2017eaw', start: 37, ra: [20, 34, 44.238], dec: [60, 11, 36.0] },
] as const;

export const FIREWORKS_PULSE_SECONDS = 7;
const ease = (value: number) => {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
};

export function fireworksCue(progress: number) {
  const elapsed = progress * FIREWORKS_SECONDS;
  const index = FIREWORKS_EVENTS.findIndex(({ start }) => elapsed >= start && elapsed < start + FIREWORKS_PULSE_SECONDS);
  if (index < 0) return null;
  const event = FIREWORKS_EVENTS[index];
  const age = elapsed - event.start;
  return { index, name: event.name, gain: ease(age / 1.6) * ease((FIREWORKS_PULSE_SECONDS - age) / 4.8) };
}

export function fireworksPosition(event: typeof FIREWORKS_EVENTS[number]): readonly [number, number] {
  const degrees = ([a, b, c]: readonly number[]) => a + b / 60 + c / 3600;
  const target = raDecToScene(degrees(event.ra) * 15, degrees(event.dec));
  const center = raDecToScene(fireworksRa, fireworksDec);
  const { right, up } = reachV12Axes(center);
  const scale = (350 / 3600) * Math.PI / 180;
  return [target.dot(right) / scale, target.dot(up) / scale];
}

type Shot = [time: number, x: number, y: number, z: number, aimX: number, aimY: number];
const shots: Record<Exclude<ReachV12Stage4Encounter, 'mirach-depth'>, readonly Shot[]> = {
  'fireworks-history': [
    [0, -0.66, 0.24, 4.23, 0.12, 0.38], [0.19, -0.62, 0.05, 3.65, 0.14, 0.38],
    [0.68, 0.38, -0.14, 3.49, 0.12, 0.37], [1, 0.99, 0.25, 4.59, 0.10, 0.44],
  ],
  'ngc4449-starburst': [
    [0, -0.92, 0.30, 4.18, -0.07, 0.39], [0.28, -0.75, 0.08, 3.18, 0.03, 0.46],
    [0.70, 0.78, -0.18, 3.09, 0.11, 0.44], [1, 1.16, 0.30, 4.32, 0.05, 0.42],
  ],
};

export function reachV12Stage4Pose(encounter: ReachV12Stage4Encounter, center: Vector3,
  radius: number, fov: number, progress: number, inbound: boolean) {
  const { right, up, direction } = reachV12Axes(center);
  const basis = new Matrix4().makeBasis(right, up, direction);
  const side = inbound ? -1 : 1;
  const fovScale = Math.tan(25 * Math.PI / 180) / Math.tan(fov / 2);
  let observer: Vector3;
  let focus: Vector3;
  if (encounter === 'mirach-depth') {
    // The Earth-side shot begins 0.5 pc from the Solar origin, independent of display FOV.
    const opening = (center.length() - 0.5) * PARSEC_KM / radius;
    const flight = ease((progress - 0.23) / 0.40);
    const orbit = ease((progress - 0.58) / 0.42);
    const lateral = ease(progress / 0.22) * 0.065 * PARSEC_KM / radius;
    const z = Math.exp(Math.log(opening) * (1 - flight) + Math.log(3.44 * fovScale) * flight);
    observer = new Vector3((lateral + flight * (-0.42 + 1.24 * orbit)) * side,
      flight * (0.23 - 0.35 * Math.sin(Math.PI * orbit)), z + 0.76 * orbit * fovScale);
    focus = new Vector3(-0.025 * (1 - flight) * z, 0.012 * (1 - flight) * z + 0.40 * flight, 0);
  } else {
    const frames = shots[encounter];
    const next = frames.findIndex(frame => frame[0] > progress);
    const index = next < 0 ? frames.length - 2 : Math.max(0, next - 1);
    const [start, end] = [frames[index], frames[index + 1]];
    const blend = ease((progress - start[0]) / (end[0] - start[0]));
    const at = (i: number) => start[i] * (1 - blend) + end[i] * blend;
    observer = new Vector3(at(1) * side, at(2), at(3) * fovScale);
    focus = new Vector3(at(4), at(5), 0);
  }
  const offset = observer.applyMatrix4(basis).multiplyScalar(radius);
  const aim = focus.applyMatrix4(basis).multiplyScalar(radius);
  return { offset, up, aim, orientation: new Matrix4().lookAt(offset, aim, up) };
}
