import { Matrix4, Vector3 } from 'three';
import type { LandmarkDef } from '../data/landmarks';
import type { ReachStop } from './ReachDestinations';
import { reachV12Axes } from './ReachV12Stage1';

export const REACH_V13_STAGE3_INFO = {
  's26-cocoon': { kind: 'Jet-inflated microquasar bubble', name: 'S26', distance: 'About 12 million light-years',
    description: 'A compact engine in NGC 7793 drives opposed jets into a cocoon roughly 300 parsecs long. The terminal shocks and the faint surrounding shell are shown at an enlarged scale relative to the engine.' },
  'ngc300-ulx-funnel': { kind: 'Ultraluminous accreting neutron star', name: 'NGC 300 ULX-1', distance: 'About 6.1 million light-years',
    description: 'Accreting gas feeds a thick, funnel-shaped flow around a neutron star. Slow brightness variations illustrate the measured X-ray pulsations and spin-up. The flow geometry and timing are schematic.' },
  'ngc4631-radio-halo': { kind: 'Magnetized halo of an edge-on spiral', name: 'NGC 4631', distance: 'About 25 million light-years',
    description: 'A radio view traces polarized emission across the halo of the Whale Galaxy. Alternating colors show illustrative line-of-sight magnetic reversals. The field geometry is schematic.' },
  'm49-shells': { kind: 'Giant elliptical with tidal shells', name: 'M49', distance: 'About 54 million light-years',
    description: 'Faint interleaved stellar shells surround the giant elliptical NGC 4472. Their edges trace past accretion. The layered depth is an illustrative interpretation of the observed projected arcs.' },
  'ngc4522-stripping': { kind: 'Virgo spiral undergoing ram-pressure stripping', name: 'NGC 4522', distance: 'About 60 million light-years',
    description: 'Pressure from Virgo’s intracluster gas displaces material as the galaxy moves through it. One compressed edge gives way to a one-sided gas wake and knots of star formation.' },
};
export type ReachV13Stage3Encounter = keyof typeof REACH_V13_STAGE3_INFO;
export const isReachV13Stage3Encounter = (id: string): id is ReachV13Stage3Encounter =>
  Object.hasOwn(REACH_V13_STAGE3_INFO, id);

// ICRS centres and rounded host distances. Radius sets the authored framing scale.
const definitions = [
  ['l-v13-ngc300ulx1', 'ngc300-ulx-funnel', 13.77025, -37.69547, 1_880_000, 0.0000019, 36, 'galaxy:g16', 'cluster'],
  ['l-v13-s26', 's26-cocoon', 359.49958, -32.55581, 3_700_000, 155, 36, 'l-v12-ngc404', 'nebula'],
  ['l-v13-ngc4631', 'ngc4631-radio-halo', 190.53337, 32.54151, 7_600_000, 9_500, 37, 'galaxy:g36', 'cluster'],
  ['l-v13-ngc4522', 'ngc4522-stripping', 188.41524, 9.17487, 18_400_000, 6_400, 36, 'l-v12-ngc4532', 'cluster'],
  ['l-v13-m49', 'm49-shells', 187.445, 8.00028, 16_500_000, 22_000, 38, 'l-markarian-chain', 'cluster'],
] as const;

export const REACH_V13_STAGE3_LANDMARKS: readonly LandmarkDef[] = definitions.map(
  ([id, encounter, ra, dec, distancePc, radiusPc, , , kind]) => ({
    id, name: REACH_V13_STAGE3_INFO[encounter].name, kind, galaxy: null, ra, dec, distancePc, radiusPc,
    absMag: 65, color: [0, 0, 0], summary: REACH_V13_STAGE3_INFO[encounter].kind,
    description: REACH_V13_STAGE3_INFO[encounter].description, facts: {},
  }));
export const REACH_V13_STAGE3_STOPS: readonly ReachStop[] = definitions.map(
  ([id, encounter]) => ({ id, profile: 'landmark', ref: { kind: 'landmark', landmarkId: id },
    developerEncounter: encounter, label: REACH_V13_STAGE3_INFO[encounter].name }));
export function reachV13Stage3Following(anchorId: string): readonly ReachStop[] {
  return REACH_V13_STAGE3_STOPS.filter((_, index) => definitions[index][7] === anchorId);
}
const holds = Object.fromEntries(definitions.map(definition => [definition[1], definition[6]]));
export const reachV13Stage3ObserveSeconds = (encounter: ReachV13Stage3Encounter) => holds[encounter];

type Shot = readonly [progress: number, x: number, y: number, z: number, aimX: number, aimY: number];
const shots: Record<ReachV13Stage3Encounter, readonly Shot[]> = {
  's26-cocoon': [[0,-.66,.13,3.95,.03,.20],[.34,-.46,.15,2.62,.07,.20],
    [.70,.34,.28,2.78,.03,.22],[1,.63,.32,3.99,.06,.17]],
  'ngc300-ulx-funnel': [[0,-.53,.29,3.63,0,.25],[.22,-.37,.32,3.19,.01,.29],
    [.60,.33,.43,2.85,.02,.29],[1,.61,.35,3.80,.06,.26]],
  'ngc4631-radio-halo': [[0,-.42,.08,4.10,0,.28],[.35,-.29,.17,3.55,.04,.34],
    [.68,.45,.24,3.56,.12,.37],[1,.56,.30,4.20,.15,.33]],
  'm49-shells': [[0,-.55,.12,4.15,.04,.20],[.31,-.42,.21,3.42,.04,.25],
    [.71,.56,.30,3.67,.09,.29],[1,.70,.30,4.31,.11,.26]],
  'ngc4522-stripping': [[0,-.54,.13,3.95,.02,.30],[.26,-.37,.16,3.06,.10,.31],
    [.71,.37,.26,3.13,.26,.35],[1,.62,.47,4.04,.29,.31]],
};

export function reachV13Stage3Pose(encounter: ReachV13Stage3Encounter, center: Vector3,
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
