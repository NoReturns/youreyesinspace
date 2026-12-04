import { Matrix4, Vector3 } from 'three';
import type { LandmarkDef, LandmarkKind } from '../data/landmarks';
import type { ReachStop } from './ReachDestinations';
import { reachImageAxes } from './ReachEncounterImages';
import { reachV12Axes } from './ReachV12Stage1';
import { reachV14ShotPose, type ReachV14Shot } from './ReachV14Stage1';

const scenes = {
  zigzag: {
    name: 'Einstein Zigzag', kind: 'Two-plane gravitational lens | Optical / near-infrared reconstruction',
    distance: 'Foreground lens about 2.3 billion light-years (light-travel distance)',
    description: 'Six apparent images belong to one quasar behind two intervening galaxies. The nearer galaxy has a warm central glow. It also lenses the farther deflector into an arc and a fainter counter-image. This view preserves the observed alignment.',
    anchor: [260.454, 88.706, 694_000_000, 8000], family: 'cluster', hold: 30, visibility: 15,
  },
  'at2019qiz': {
    name: 'AT 2019qiz', kind: 'Stellar tidal disruption | Reconstructed visible light',
    distance: 'About 215 million light-years',
    description: 'The unresolved flare marks the nucleus of its host galaxy. As a star was torn apart, an outflow reprocessed light into the ultraviolet and visible bands. The compressed sequence shows the flare rising, briefly cooling and then fading.',
    anchor: [71.65783, -10.22637, 65_000_000, 5500], family: 'cluster', hold: 36, visibility: 16,
  },
  '3c279': {
    name: '3C 279', kind: 'Relativistic blazar | 43 GHz context and 230 GHz EHT reconstruction',
    distance: 'About 5.3 billion light-years (light-travel distance)',
    description: 'The view closes continuously on the radio-bright nucleus. In the false-colour April 11, 2017 EHT reconstruction, the inner emission extends across the direction toward the offset downstream emission. The radio images constrain projected structure.',
    anchor: [194.047, -5.789, 1_622_000_000, 25], family: 'cluster', hold: 42, visibility: 16,
  },
  'virgo-bridge': {
    name: 'Virgo H-alpha Bridge', kind: 'Intergalactic filaments | Optical and H-alpha + [N II] reconstruction',
    distance: 'About 55 million light-years (adopted Virgo distance)',
    description: 'Irregular strands span about 120 kiloparsecs in projection between the smooth elliptical M86 and the disturbed disc of NGC 4438. Warm red traces line emission. The true depth and separation of the gas and galaxies remain uncertain.',
    anchor: [186.744, 12.978, 17_000_000, 60_000], family: 'cluster', hold: 34, visibility: 16,
  },
  'ck-vul': {
    name: 'CK Vulpeculae', kind: 'Historical eruption remnant | Optical and false-colour molecular reconstruction',
    distance: 'About 10,400 light-years (model-dependent expansion estimate)',
    description: 'The 1670 eruption left a faint optical hourglass with fast tips. False-colour molecular emission shows a smaller, asymmetric outflow and a dusty waist. The progenitor and eruption mechanism remain uncertain.',
    anchor: [296.9086, 27.3125, 3200, .57], family: 'nebula', hold: 34, visibility: 17,
  },
  'double-pulsar': {
    name: 'Double Pulsar', kind: 'PSR J0737-3039A/B | False-colour radio visualization',
    distance: 'About 2,400 light-years (parallax estimate)',
    description: 'Two unresolved neutron stars orbit every 2.45 hours. At conjunction, B\'s magnetosphere briefly absorbs radio pulses from A. The near-edge-on observed geometry and a time-compressed radio dip are shown here. The compact glows represent radio signals.',
    anchor: [114.4635, -30.6613, 735, 2.849e-8], family: 'star', hold: 36, visibility: 17,
  },
} satisfies Record<string, { name: string; kind: string; distance: string; description: string;
  anchor: [number, number, number, number]; family: LandmarkKind; hold: number; visibility: number }>;

export type ReachV16Stage4Encounter = keyof typeof scenes;
export const REACH_V16_STAGE4_INFO = scenes;
export const isReachV16Stage4Encounter = (id: string): id is ReachV16Stage4Encounter => Object.hasOwn(scenes, id);
const ids = Object.keys(scenes) as ReachV16Stage4Encounter[];

export const REACH_V16_STAGE4_STOPS: readonly ReachStop[] = ids.map(id => ({
  id: 'l-v16-' + id, label: scenes[id].name, profile: 'landmark',
  ...(id === 'zigzag' ? { encounterImage: 'zigzag-lens' as const }
    : id === 'at2019qiz' ? { encounterImage: 'qiz-host' as const } : {}),
  ref: { kind: 'landmark', landmarkId: 'l-v16-' + id }, developerEncounter: id,
}));
export const REACH_V16_STAGE4_LANDMARKS: readonly LandmarkDef[] = ids.map(id => {
  const { name, kind, family, description, anchor: [ra, dec, distancePc, radiusPc] } = scenes[id];
  return { id: 'l-v16-' + id, name, kind: family, galaxy: null, ra, dec, distancePc, radiusPc,
    absMag: 65, color: [0, 0, 0], summary: kind, description, facts: {} };
});
export const reachV16Stage4Hold = (id: ReachV16Stage4Encounter) => scenes[id].hold;
export const reachV16Stage4Visibility = (id: ReachV16Stage4Encounter) => scenes[id].visibility;

const shots: Record<Exclude<ReachV16Stage4Encounter, '3c279' | 'zigzag'>, readonly ReachV14Shot[]> = {
  'at2019qiz': [[0,-.83,.33,5.4,.03,.52],[.26,-.47,.21,3.95,.04,.47],
    [.52,.04,.15,3.13,.01,.38],[.76,.45,.30,3.65,.01,.41],[1,.73,.45,5.3,.07,.52]],
  'virgo-bridge': [[0,-.77,.36,5.5,.16,.48],[.25,-.43,.30,4.3,.11,.44],
    [.50,.09,.18,3.8,.05,.42],[.75,.52,.28,4.25,-.04,.42],[1,.84,.38,5.5,.03,.50]],
  'ck-vul': [[0,-.72,.29,5.6,.06,.62],[.25,-.30,.21,4.65,.09,.67],
    [.50,.08,.16,4.48,.04,.70],[.75,.56,.23,4.70,.03,.67],[1,.82,.35,5.6,.03,.62]],
  'double-pulsar': [[0,0,0,3.80,0,.33],[.30,0,0,2.64,0,.32],
    [.70,0,0,2.64,0,.32],[1,0,0,3.80,0,.33]],
};

function smooth(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

export function reachV16Stage4Pose(id: ReachV16Stage4Encounter, center: Vector3,
  radius: number, fov: number, progress: number, inbound: boolean) {
  if (id === 'zigzag') {
    const { direction, up } = reachImageAxes(center, true);
    const right = new Vector3().crossVectors(up, direction).normalize();
    const close = smooth(progress / .35) * (1 - smooth((progress - .70) / .30));
    const scale = radius * Math.tan(25 * Math.PI / 180) / Math.tan(fov / 2);
    const offset = direction.multiplyScalar((5.4 - 1.8 * close) * scale);
    const aim = up.clone().multiplyScalar(.52 * radius).addScaledVector(right, .13 * radius);
    return { offset, aim, up, orientation: new Matrix4().lookAt(offset, aim, up) };
  }
  if (id !== '3c279') return reachV14ShotPose(shots[id], center, radius, fov, progress, inbound);
  const { right, up, direction } = reachV12Axes(center);
  // The fixed nucleus registers both bands during a continuous, reversible dolly.
  const reveal = smooth((progress - .12) / .36) * (1 - smooth((progress - .66) / .34));
  const outer = 5.25 - .35 * Math.sin(Math.PI * progress);
  const distance = outer * Math.exp(Math.log(.068 / outer) * reveal);
  const scale = radius * Math.tan(25 * Math.PI / 180) / Math.tan(fov / 2);
  const offset = direction.clone().addScaledVector(right, (inbound ? -1 : 1) * .035 * (1 - reveal))
    .multiplyScalar(distance * scale);
  const aim = up.clone().multiplyScalar((.095 - .165 * reveal) * distance * scale);
  return { offset, aim, up, orientation: new Matrix4().lookAt(offset, aim, up) };
}
