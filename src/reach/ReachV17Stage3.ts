import { Matrix4, Vector3, type Quaternion } from 'three';
import { DEG } from '../core/constants';
import type { LandmarkDef, LandmarkKind } from '../data/landmarks';
import type { BodyData, PoleRaDec } from '../data/types';
import { SOLAR_SYSTEM } from '../data/solarSystem';
import { poleToScene } from '../math/frames';
import type { ReachStop } from './ReachDestinations';
import { reachV12Axes } from './ReachV12Stage1';
import { reachV17ShotPose, type ReachV17Shot } from './ReachV17Stage1';

// ------------------------------------------------------------------------------------------------ Solar System bodies
// The authoritative records are in the Solar System catalogue. Scenes read them from there.
function catalogueBody(id: string): BodyData & { pole: PoleRaDec } {
  const body = SOLAR_SYSTEM.find(candidate => candidate.id === id);
  if (!body?.pole || !body.shape) throw new Error(`Missing Solar System record ${id}`);
  return body as BodyData & { pole: PoleRaDec };
}

const bodies = {
  arrokoth: {
    name: 'Arrokoth', kind: 'Kuiper Belt object | Visible light, brightened',
    distance: 'About 4 billion miles',
    description: 'The most distant world ever visited, seen by New Horizons in 2019. Two separate bodies drifted together so gently that neither was crushed. The larger lobe is flattened, which shows only from the side.',
    observed: 'Outline, two lobes, bright neck, crater and slow rotation',
    reconstructed: 'Thickness, from a 2026 fit to the flyby images',
    artistic: 'Fine relief, and all of the side the spacecraft never saw',
    scale: 'Shape and orbit to scale; brightened several times', time: 'About eight hours during this visit', hold: 48,
    // Degrees turned during the visit. The spin phase in this decade is not known, so the first angle is chosen.
    turn: 8 / 15.4453 * 360, phase: -52,
    data: catalogueBody('arrokoth'),
  },
  comet67p: {
    name: 'Comet 67P', kind: 'Comet nucleus | Visible light, brightened',
    distance: 'About 480 million miles',
    description: 'Rosetta followed this comet for two years. Its two lobes are layered like onions, and the layers tilt apart at the neck, so they formed as separate bodies. Cliffs half a mile high stand over the neck, where dust collects.',
    observed: 'Two layered lobes, cliffs, pits, dusty neck and dust jets',
    reconstructed: 'The nucleus, modelled by hand from published sizes',
    artistic: 'Exact terrain, boulders, and where the jets rise',
    scale: 'Nucleus and orbit to scale; jets as in 2014-15, brightened', time: 'About three and a half hours during the demonstration', hold: 52,
    turn: 3.5 / 12.4041 * 360, phase: 14,
    data: catalogueBody('comet-67p'),
  },
};
export type ReachV17Body = keyof typeof bodies;
export const isReachV17Body = (id: string | undefined): id is ReachV17Body => id !== undefined && Object.hasOwn(bodies, id);
const bodyIds = Object.keys(bodies) as ReachV17Body[];
const bodyOf = (stopId: string | undefined) => bodyIds.find(id => bodies[id].data.id === stopId);
/** The two catalogue records these encounters turn and light. */
export const REACH_V17_BODIES: readonly BodyData[] = bodyIds.map(id => bodies[id].data);

// ------------------------------------------------------------------------------------------------ Scenes
// Local axes follow the sky seen from Earth: x is west, y is north and z points back toward Earth, then rolled.
const AU = 4.84813681e-6; // parsecs
const scenes = {
  hh211: {
    name: 'HH 211', kind: 'Jets from an unseen newborn star | Infrared light in false colour',
    distance: 'About 1,050 light-years',
    description: 'A star only tens of thousands of years old hides in this dark core. Even Webb cannot see it. Twin jets of molecules shoot out both ways, broken into knots, and plough into the cloud as curved shocks.',
    observed: 'Both jets, their knots and wiggle, and the bow shocks',
    reconstructed: 'Depth, and the jets inside the dark core',
    artistic: 'Gas texture, brightness and colours',
    scale: 'Jet length and spacing to scale; the jet is widened', time: 'About 100 years during this visit',
    // 15,000 au, about the reach of one jet.
    anchor: [55.98657, 32.01339, 321, 15000 * AU], family: 'nebula', hold: 52, visibility: 16, roll: 26.6,
  },
  ss433: {
    name: 'SS 433 and W50', kind: 'Swinging jets inside a remnant | X-ray and radio in false colour',
    distance: 'About 18,000 light-years',
    description: 'A black hole or neutron star feeds on its partner here and fires twin jets at a quarter of the speed of light. Each jet swings round every 162 days and winds into a corkscrew. Far out they light up again and stretch the old remnant.',
    observed: 'Corkscrew jets, their distant shocks and the stretched shell',
    reconstructed: 'Depth, and the dark gap between corkscrew and shocks',
    artistic: 'Gas texture, brightness and colours',
    scale: 'Each part to scale; the view widens about 1,700 times', time: 'About 16 months during this visit',
    anchor: [287.9565, 4.982731, 5500, .07], family: 'nebula', hold: 56, visibility: 16, roll: 8.2,
  },
  epsaur: {
    name: 'Epsilon Aurigae', kind: 'Star hidden by a dark disc | Visible and infrared light',
    distance: 'About 3,000 light-years (uncertain by a third or more)',
    description: 'Every 27 years this bright star dims for almost two years. The cause is a huge, thin disc of dust that crosses in front of it, seen edge on. A hot star is hidden inside the disc. The last eclipse ended in 2011.',
    observed: 'The eclipse, and images of the dark disc crossing the star',
    reconstructed: 'Disc tilt, thickness and its hidden hot star',
    artistic: 'Dust texture, and the gap at the centre',
    scale: 'Star, disc and distance between them to scale', time: 'About four years during this visit',
    // 10 au. The angles come from interferometry, so the proportions hold at any distance.
    anchor: [75.492228, 43.823309, 1000, 10 * AU], family: 'star', hold: 52, visibility: 17, roll: 27,
  },
} satisfies Record<string, { name: string; kind: string; distance: string; description: string; observed: string;
  reconstructed: string; artistic: string; scale: string; time: string; anchor: [number, number, number, number];
  family: LandmarkKind; hold: number; visibility: number; roll: number }>;
export type ReachV17Stage3Scene = keyof typeof scenes;
export type ReachV17Stage3Encounter = ReachV17Stage3Scene | ReachV17Body;
const ids = Object.keys(scenes) as ReachV17Stage3Scene[];
export const REACH_V17_STAGE3_INFO = { ...bodies, ...scenes };
export const isReachV17Stage3Encounter = (id: string): id is ReachV17Stage3Encounter => isReachV17Body(id) || Object.hasOwn(scenes, id);

export const REACH_V17_STAGE3_STOPS: readonly ReachStop[] = [
  ...bodyIds.map((id): ReachStop => ({ id: bodies[id].data.id, label: bodies[id].name, profile: 'small', developerEncounter: id })),
  ...ids.map((id): ReachStop => ({ id: 'l-v17-' + id, label: scenes[id].name, profile: 'landmark',
    ref: { kind: 'landmark', landmarkId: 'l-v17-' + id }, developerEncounter: id })),
];
export const REACH_V17_STAGE3_LANDMARKS: readonly LandmarkDef[] = ids.map(id => {
  const { name, kind, family, description, anchor: [ra, dec, distancePc, radiusPc] } = scenes[id];
  return { id: 'l-v17-' + id, name, kind: family, galaxy: null, ra, dec, distancePc, radiusPc,
    absMag: 65, color: [0, 0, 0], summary: kind, description, facts: {} };
});

// ------------------------------------------------------------------------------------------------ Motion and camera
/** Share of a visit's turn completed. Starts and stops gently, like the camera. */
function turned(progress: number): number {
  const p = Math.max(0, Math.min(1, progress)), e = .14;
  if (p < e) return p * p / (2 * e * (1 - e));
  if (p > 1 - e) return 1 - (1 - p) ** 2 / (2 * e * (1 - e));
  return (p - e / 2) / (1 - e);
}
/** Axes of a body during its visit: x along the long axis, y the pole. The Sun's direction sets the starting angle. */
function bodyAxes(id: ReachV17Body, center: Vector3, progress: number) {
  const pole = poleToScene(bodies[id].data.pole, new Vector3()).normalize();
  const noon = center.clone().negate().normalize();
  noon.addScaledVector(pole, -noon.dot(pole)).normalize();
  const long = noon.clone().applyAxisAngle(pole, (bodies[id].phase + bodies[id].turn * turned(progress)) * DEG);
  return { pole, noon, long, across: new Vector3().crossVectors(long, pole) };
}
const matrix = new Matrix4();
/**
 * Show a compressed turn of the visited body. The turn depends only on progress, so every display and every restart
 * agree. Before arrival it is zero, and after leaving it is complete.
 */
export function turnReachV17Body(stopId: string, targetId: string | undefined, progress: number, sunToBody: Vector3, out: Quaternion,
  observationTurnDeg = 0, observationTurnBodyId?: string): void {
  const id = bodyOf(stopId);
  if (!id) return;
  const { pole, long, across } = bodyAxes(id, sunToBody, stopId === targetId ? progress : 1);
  // An approved observation dwell may keep the body turning past the demonstration (recipe revision 2), and a
  // departed body may hold its final constant-rate angle (revision 3) until it is invisible. Presentation only.
  if (stopId === (observationTurnBodyId ?? targetId) && observationTurnDeg !== 0) {
    long.applyAxisAngle(pole, observationTurnDeg * DEG);
    across.crossVectors(long, pole);
  }
  out.setFromRotationMatrix(matrix.makeBasis(long, pole, across));
}

const shots: Record<ReachV17Stage3Encounter, readonly ReachV17Shot[]> = {
  // Look down on the spacecraft's side, then sink to the equator to see how thick each lobe is.
  arrokoth: [[0, 3.6, 4.4, 1.4, -.2, -.3, 0], [.24, 2.2, 3.7, 1.1, -.25, -.5, 0], [.50, 2.0, 2.75, 3.1, -.35, -.2, 0],
    [.78, .2, .27, 4.3, -.4, 0, 0], [1, -2.0, 1.7, 5.8, 0, 0, 0]],
  // Meet the two lobes side on, close on the neck between the cliffs, then round the smaller lobe to the far side.
  comet67p: [[0, .8, 2.7, 5.0, 0, 0, 0], [.22, -.05, 1.35, 2.9, -.10, .05, 0], [.42, -.50, 1.0, 1.85, -.36, .18, 0],
    [.62, -2.35, 1.10, .95, -.40, .10, 0], [.80, -2.30, 1.35, -1.65, -.15, .05, 0], [1, -2.4, 2.4, -4.4, 0, 0, 0]],
  // Start at the shock where the near jet ends, fly up the jet and stop beside the dark core.
  hh211: [[0, -.5, .25, 4.6, 0, 0, 0], [.20, -1.25, .04, 1.45, -.80, 0, .12], [.40, -.64, .24, 1.12, -.42, 0, .08],
    [.60, -.18, .26, .95, -.06, 0, .02], [.80, .25, .30, 1.75, -.15, 0, 0], [1, .5, .5, 4.6, 0, 0, 0]],
  ss433: [[0, -.3, .5, 4.6, 0, 0, 0], [.22, -.5, .5, 2.0, 0, 0, 0], [.40, -.2, .42, 2.1, 0, 0, 0],
    [.62, .25, .32, 2.3, 0, 0, 0], [.82, .55, .25, 2.5, 0, 0, 0], [1, .8, .5, 4.8, 0, 0, 0]],
  // Watch from Earth's direction as the disc slides over the star, then climb to see the disc from above.
  epsaur: [[0, 0, .16, 4.8, 0, 0, 0], [.14, 0, .050, 1.9, 0, 0, -.4], [.29, 0, .030, 1.5, 0, 0, -.4], [.42, 0, .018, 1.45, 0, 0, -.4], [.53, 0, .038, 1.45, .06, 0, -.4], [.60, -.03, .22, 1.5, .14, 0, -.43],
    [.72, -.12, .80, 1.6, .32, -.28, -.45], [.85, -.02, 1.30, 1.45, .58, -.40, -.5], [1, -1.2, 1.9, 5.0, .5, 0, 0]],
};

export function reachV17Stage3Axes(id: ReachV17Stage3Scene, center: Vector3) {
  const axes = reachV12Axes(center);
  axes.up.applyAxisAngle(axes.direction, scenes[id].roll * DEG);
  axes.right.applyAxisAngle(axes.direction, scenes[id].roll * DEG);
  return axes;
}
/** The subject of each scene lies off centre or needs one route, so the return visit keeps the same path. */
export function reachV17Stage3Pose(id: ReachV17Stage3Encounter, center: Vector3, radius: number, fov: number, progress: number, inbound: boolean) {
  if (!isReachV17Body(id)) return reachV17ShotPose(shots[id], reachV17Stage3Axes(id, center), radius, fov, progress, inbound && id === 'ss433');
  const { pole, noon, long, across } = bodyAxes(id, center, progress);
  // The comet is flown in its own turning frame. Arrokoth turns below the camera, with the side that was seen on top.
  if (id === 'comet67p') return reachV17ShotPose(shots[id], { right: long, up: pole, direction: across }, radius, fov, progress, false);
  const up = pole.negate();
  return reachV17ShotPose(shots[id], { right: new Vector3().crossVectors(up, noon), up, direction: noon }, radius, fov, progress, false);
}
export const reachV17Stage3Shots = shots;
