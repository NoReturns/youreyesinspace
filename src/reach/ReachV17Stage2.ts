import type { Vector3 } from 'three';
import type { LandmarkDef, LandmarkKind } from '../data/landmarks';
import type { ReachStop } from './ReachDestinations';
import { reachV12Axes } from './ReachV12Stage1';
import { reachV17ShotPose, type ReachV17Shot } from './ReachV17Stage1';

// Local axes follow the sky seen from Earth: x is west, y is north and z points back toward Earth.
const AU = 4.84813681e-6; // parsecs
const scenes = {
  luhman16: {
    name: 'Luhman 16', kind: 'Two brown dwarfs | Infrared glow in false colour',
    distance: '6.50 light-years',
    description: 'These are the nearest known brown dwarfs. Each is about as wide as Jupiter but some 30 times heavier, and too light to burn hydrogen like a star. They glow with leftover heat, dimmed where clouds of hot minerals are thick.',
    observed: 'Changing brightness, rotation, and coarse maps of dark regions',
    reconstructed: 'Cloud bands, and the tilt of both worlds',
    artistic: 'All fine cloud detail and the colours',
    scale: 'Globes to scale; the gap between them is closed up about 1,700 times',
    // One globe radius is 0.62 scene units.
    anchor: [162.328814, -53.319466, 1.9938, 2.317e-9 / .62], family: 'star', hold: 44, visibility: 17, roll: 0,
  },
  hr8799: {
    name: 'HR 8799', kind: 'Four planets seen directly | Infrared, with orbits in fast motion',
    distance: '133 light-years',
    description: 'Telescopes have photographed these four young giants moving around their star. Each orbit takes about twice as long as the next one in, so the planets keep returning to similar line-ups. Dust belts lie inside and outside them.',
    observed: 'Four moving planets, and dust belts inside and outside them',
    reconstructed: 'Full orbits, fitted to part of each path',
    artistic: 'Planet colours, light trails and dust texture',
    scale: 'Orbits and belts to scale; star and planets greatly enlarged',
    // 160 au.
    anchor: [346.869649, 21.134253, 40.88, 160 * AU], family: 'star', hold: 48, visibility: 16, roll: 152,
  },
  wasp121: {
    name: 'WASP-121 b', kind: 'Planet losing its atmosphere | Helium gas in false colour',
    distance: 'About 858 light-years',
    description: 'This giant circles its star in 31 hours, so close that its air is boiling away. Webb saw helium dim the star for more than half of one orbit. The best fit is two streams, one running ahead and one trailing behind.',
    observed: 'Helium absorption before, during and after transit',
    reconstructed: 'Both streams, from a simple model that does not fit every detail',
    artistic: 'Glow and texture of the gas, and the star and planet surfaces',
    scale: 'Star, planet and orbit to scale',
    // The orbit is one unit: 0.02596 au.
    anchor: [107.600252, -39.097381, 263.2, .02596 * AU], family: 'star', hold: 48, visibility: 16, roll: 0,
  },
  pds70: {
    name: 'PDS 70', kind: 'Planets forming in a disc | Millimetre dust glow in false colour',
    distance: '367 light-years',
    description: 'Two young planets are still gathering gas in the gap they share. The outer one, PDS 70 c, sits in its own small cloud of dust. That dust is probably a disc, and moons could form in it.',
    observed: 'Dust ring, cleared gap, two planets and compact dust at planet c',
    reconstructed: 'Ring thickness, and the flat shape of the dust at planet c',
    artistic: 'Colour, fine dust texture and planet surfaces',
    scale: 'Dust to scale; star and planets enlarged',
    // 100 au.
    anchor: [212.042311, -41.397937, 112.4, 100 * AU], family: 'nebula', hold: 50, visibility: 16, roll: 70.4,
  },
  gworionis: {
    name: 'GW Orionis', kind: 'Torn disc around three stars | Starlight scattered by dust',
    distance: 'About 1,270 light-years (other values reach 1,330)',
    description: 'Three stars share this dusty disc, and its inner ring has broken away and tipped over. The tilted ring throws narrow shadows across the dust outside it. The stars may have torn the disc. An unseen planet may have helped.',
    observed: 'Three dust rings, the tilted inner ring and its shadows',
    reconstructed: 'Warped surface between the rings, fitted to the shadows',
    artistic: 'Dust texture, thickness and colour',
    scale: 'Rings and star orbits to scale; stars enlarged',
    // 400 au.
    anchor: [82.28497, 11.870185, 388, 400 * AU], family: 'nebula', hold: 50, visibility: 16, roll: 270,
  },
} satisfies Record<string, { name: string; kind: string; distance: string; description: string; observed: string;
  reconstructed: string; artistic: string; scale: string; anchor: [number, number, number, number];
  family: LandmarkKind; hold: number; visibility: number; roll: number }>;

export type ReachV17Stage2Encounter = keyof typeof scenes;
export const REACH_V17_STAGE2_INFO = scenes;
export const isReachV17Stage2Encounter = (id: string): id is ReachV17Stage2Encounter => Object.hasOwn(scenes, id);
const ids = Object.keys(scenes) as ReachV17Stage2Encounter[];

export const REACH_V17_STAGE2_STOPS: readonly ReachStop[] = ids.map(id => ({
  id: 'l-v17-' + id, label: scenes[id].name, profile: 'landmark',
  ref: { kind: 'landmark', landmarkId: 'l-v17-' + id }, developerEncounter: id,
}));
export const REACH_V17_STAGE2_LANDMARKS: readonly LandmarkDef[] = ids.map(id => {
  const { name, kind, family, description, anchor: [ra, dec, distancePc, radiusPc] } = scenes[id];
  return { id: 'l-v17-' + id, name, kind: family, galaxy: null, ra, dec, distancePc, radiusPc,
    absMag: 65, color: [0, 0, 0], summary: kind, description, facts: {} };
});

export function reachV17Stage2Label(id: ReachV17Stage2Encounter): [string, string] | null {
  if (id === 'luhman16') return ['Time shown', 'About nine hours during this visit'];
  if (id === 'hr8799') return ['Time shown', 'About 230 years during this visit'];
  if (id === 'wasp121') return ['Time shown', 'About seven hours during this visit'];
  if (id === 'gworionis') return ['Time shown', 'About four years during this visit'];
  return null;
}

const shots: Record<ReachV17Stage2Encounter, readonly ReachV17Shot[]> = {
  // The patchy B leads, then the camera crosses to the veiled A.
  luhman16: [[0, .3, .2, 5.6, 0, 0, 0], [.24, .75, .05, 4.7, .36, 0, 0], [.48, 1.55, -.25, 2.35, .75, -.04, .1],
    [.76, -1.15, .25, 2.2, -.80, .06, -.2], [1, -.9, .3, 5.4, 0, 0, 0]],
  // Look down on the orbits, sink beside them, then leave through the outer belt.
  hr8799: [[0, .3, .1, 5.0, 0, 0, 0], [.25, .25, -.35, 2.4, 0, 0, 0], [.42, -.18, -.52, 1.45, 0, 0, 0], [.54, -.40, -.56, 1.0, 0, 0, 0],
    [.67, .04, -.52, .85, 0, 0, 0], [.80, .42, -.42, .98, 0, 0, 0], [.89, .58, -.38, 1.75, 0, 0, 0], [1, 1.0, -.3, 4.8, 0, 0, 0]],
  // Watch the transit from Earth's direction, climb above both streams, then ride beside the planet.
  wasp121: [[0, -.1, .10, 4.6, 0, 0, 0], [.24, 0, .10, 2.7, 0, 0, 0], [.50, -.35, 1.15, 2.1, .05, 0, .38],
    [.74, .98, .25, 1.36, .48, -.02, .55], [1, .9, .9, 4.4, 0, 0, 0]],
  // Cross the near side of the ring, then settle beside planet c with the star and far wall behind it.
  pds70: [[0, 0.3, 0.1, 4.8, 0, 0, 0], [0.18, 0.25, -0.25, 2.4, 0, 0, 0], [0.36, 0.22, -0.5, 1.05, 0.03, -0.06, 0.06],
    [0.47, 0.3325, -0.1695, 0.556, 0.092, -0.1498, 0.2361], [0.55, 0.2075, -0.219, 0.3908, 0.115, -0.199, 0.2858], [0.63, 0.1624, -0.2292, 0.3505, 0.115, -0.2047, 0.2814],
    [0.71, 0.1348, -0.2351, 0.3435, 0.115, -0.2066, 0.2799], [0.79, 0.1131, -0.2363, 0.3396, 0.115, -0.2073, 0.2793], [0.835, 0.1028, -0.2381, 0.357, 0.115, -0.2051, 0.281],
    [0.88, 0.0635, -0.2429, 0.4849, 0.115, -0.1948, 0.2892], [0.93, -0.1, -0.17, 0.95, 0.07, -0.11, 0.15], [1, -0.5, 0.1, 4.6, 0, 0, 0]],
  // Come down to the near rim, then cross the middle ring to the tipped one.
  gworionis: [[0, .3, -.1, 4.9, 0, 0, 0], [.22, .35, -.3, 2.5, 0, 0, 0], [.38, .58, -.5, 1.35, 0, 0, 0], [.50, .62, -.54, .90, 0, 0, 0],
    [.63, .22, -.42, .66, 0, 0, 0], [.76, -.26, -.27, .52, 0, 0, 0], [.87, -.42, -.26, .95, 0, 0, 0], [1, -.9, -.2, 4.6, 0, 0, 0]],
};
/** These scenes have an off-centre subject, so a mirrored path would miss it. */
const oneSided: readonly ReachV17Stage2Encounter[] = ['luhman16', 'wasp121', 'pds70'];

/** Rolled so that the near edge of each disc lies at the bottom of the view. The roll is a position angle for up. */
export function reachV17Stage2Axes(id: ReachV17Stage2Encounter, center: Vector3) {
  const axes = reachV12Axes(center);
  const roll = scenes[id].roll * Math.PI / 180;
  axes.up.applyAxisAngle(axes.direction, roll);
  axes.right.applyAxisAngle(axes.direction, roll);
  return axes;
}
export const reachV17Stage2Pose = (id: ReachV17Stage2Encounter, center: Vector3, radius: number, fov: number,
  progress: number, inbound: boolean) => reachV17ShotPose(shots[id], reachV17Stage2Axes(id, center), radius, fov,
  progress, inbound && !oneSided.includes(id), id === 'pds70');
