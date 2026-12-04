import { Matrix4, Vector3 } from 'three';
import type { LandmarkDef, LandmarkKind } from '../data/landmarks';
import type { ReachStop } from './ReachDestinations';
import { reachV12Axes } from './ReachV12Stage1';
import { reachV14ShotPose, type ReachV14Shot } from './ReachV14Stage1';

const scenes = {
  '3c236': {
    name: '3C 236', kind: 'Restarted radio galaxy | Radio in false colour',
    distance: 'About 1.31 billion light-years (light-travel distance)',
    description: 'The giant radio lobes span about 4.5 megaparsecs. The camera closes on the same host to reveal the roughly 2-kiloparsec inner double. Its different scale and shape record renewed activity. Depth is reconstructed.',
    anchor: [151.5073, 34.90289, 432_000_000, 2_250_000], family: 'cluster', hold: 58, visibility: 16,
  },
  'spaghetti': {
    name: 'Spaghetti Nebula', kind: 'Simeis 147 | Optical filament reconstruction',
    distance: 'About 4,800 light-years (associated pulsar estimate)',
    description: 'Thin strands trace radiative shocks in an old supernova remnant. The gaps and long loops follow its optical appearance. Their positions along the line of sight are reconstructed.',
    anchor: [85.05, 27.83, 1470, 38], family: 'remnant', hold: 43, visibility: 17,
  },
  'fleming1': {
    name: 'Fleming 1', kind: 'Planetary nebula | Optical emission reconstruction',
    distance: 'About 7,800 light-years (adopted study distance)',
    description: 'Curved strings of knots on opposite sides of the nebula preserve a record of changes in the outflow direction. The compact central light represents an unresolved binary and its nearby emission. A precessing accretion flow explains the pattern.',
    anchor: [172.1549, -52.932, 2400, 1.5], family: 'nebula', hold: 43, visibility: 18,
  },
  'ar-scorpii': {
    name: 'AR Scorpii', kind: 'Magnetic white dwarf and red dwarf | Reconstructed view',
    distance: 'About 380 light-years',
    description: 'The cool companion lies close to a rapidly spinning white dwarf. Local light around the companion varies gently here, a time-compressed cue for the observed 118-second beat. Stellar surface detail is illustrative.',
    anchor: [245.447, -22.888, 117, 4.3e-8], family: 'star', hold: 44, visibility: 20,
  },
  'sn1006': {
    name: 'SN 1006', kind: 'Type Ia remnant | Optical and X-ray in false colour',
    distance: 'About 7,100 light-years',
    description: 'Bright nonthermal arcs lie on opposing sides of a faint shock outline. Thin optical emission crosses a different part of the rim. Local asymmetry follows the observed bands, while the shell depth is reconstructed.',
    anchor: [225.711, -41.9236, 2180, 9.5], family: 'remnant', hold: 43, visibility: 17,
  },
  'ngc4622': {
    name: 'NGC 4622', kind: 'Ringed spiral galaxy | Optical reconstruction',
    distance: 'About 131 million light-years (kinematic study distance)',
    description: 'A single inner spiral winds the opposite way to the two bright outer arms. A near-circular inner ring marks the boundary. Dust and young stellar associations help trace the contrasting patterns.',
    anchor: [190.6568, -40.7442, 40_200_000, 13_000], family: 'cluster', hold: 45, visibility: 17,
  },
} satisfies Record<string, { name: string; kind: string; distance: string; description: string;
  anchor: [number, number, number, number]; family: LandmarkKind; hold: number; visibility: number }>;

export type ReachV16Stage3Encounter = keyof typeof scenes;
export const REACH_V16_STAGE3_INFO = scenes;
export const isReachV16Stage3Encounter = (id: string): id is ReachV16Stage3Encounter => Object.hasOwn(scenes, id);
const ids = Object.keys(scenes) as ReachV16Stage3Encounter[];
export const REACH_V16_STAGE3_STOPS: readonly ReachStop[] = ids.map(encounter => ({
  id: 'l-v16-' + encounter, label: scenes[encounter].name, profile: 'landmark',
  ref: { kind: 'landmark', landmarkId: 'l-v16-' + encounter }, developerEncounter: encounter,
}));
export const REACH_V16_STAGE3_LANDMARKS: readonly LandmarkDef[] = ids.map(encounter => {
  const { name, kind, family, description, anchor: [ra, dec, distancePc, radiusPc] } = scenes[encounter];
  return { id: 'l-v16-' + encounter, name, kind: family, galaxy: null, ra, dec, distancePc, radiusPc,
    absMag: 65, color: [0, 0, 0], summary: kind, description, facts: {} };
});
export const reachV16Stage3Hold = (id: ReachV16Stage3Encounter) => scenes[id].hold;
export const reachV16Stage3Visibility = (id: ReachV16Stage3Encounter) => scenes[id].visibility;

const shots: Record<Exclude<ReachV16Stage3Encounter, '3c236'>, readonly ReachV14Shot[]> = {
  spaghetti: [[0,-.94,.29,5.64,.01,.55],[.23,-.62,.32,4.69,-.04,.56],
    [.49,.12,.16,4.37,.06,.51],[.75,.73,.19,4.52,.08,.46],[1,.93,.32,5.71,.08,.55]],
  fleming1: [[0,-.9,.26,5.72,.00,.65],[.21,-.57,.21,4.85,.07,.62],
    [.49,.03,.20,4.42,.08,.57],[.76,.68,.24,4.64,.06,.58],[1,.81,.35,5.69,.02,.61]],
  'ar-scorpii': [[0,-.87,.26,5.01,.01,.45],[.22,-.54,.18,4.18,.08,.42],
    [.49,.05,.22,3.78,.04,.45],[.76,.61,.28,4.01,.04,.41],[1,.85,.40,5.16,.00,.45]],
  sn1006: [[0,-1.39,.41,5.79,-.13,.52],[.20,-.90,.26,4.78,-.11,.57],
    [.49,.14,.20,4.38,.01,.58],[.78,.76,.39,4.65,.10,.54],[1,.92,.49,5.77,.18,.59]],
  ngc4622: [[0,-1.42,.46,5.83,.05,.50],[.25,-.79,.35,4.94,.07,.60],
    [.50,.10,.27,4.37,.03,.56],[.77,.69,.31,4.53,.00,.52],[1,1.08,.42,5.71,.02,.58]],
};

function smooth(value: number): number {
  const t = Math.min(1, Math.max(0, value));
  return t * t * (3 - 2 * t);
}

export function reachV16Stage3Pose(id: ReachV16Stage3Encounter, center: Vector3,
  radius: number, fov: number, progress: number, inbound: boolean) {
  if (id !== '3c236') return reachV14ShotPose(shots[id], center, radius, fov, progress, inbound);
  const { right, up, direction } = reachV12Axes(center);
  // One continuous dolly through the galaxy's radio axis. The terminal distance
  // is about 5 kpc. The compact source uses its own physical coordinates.
  const scaleProgress = smooth((progress - .17) / .35) * (1 - smooth((progress - .66) / .34));
  const outer = 5.4 - .55 * Math.sin(Math.PI * progress);
  const distance = outer * Math.exp(Math.log(.0022 / outer) * scaleProgress);
  const scale = radius * Math.tan(25 * Math.PI / 180) / Math.tan(fov / 2);
  const lateral = (inbound ? -1 : 1) * (.15 - .34 * progress);
  const offset = direction.clone().addScaledVector(right, lateral)
    .addScaledVector(up, .045 + .08 * scaleProgress).multiplyScalar(distance * scale);
  const aim = up.clone().multiplyScalar(.125 * distance * scale);
  return { offset, aim, up, orientation: new Matrix4().lookAt(offset, aim, up) };
}
