import { Vector3 } from 'three';
import { DEG } from '../core/constants';
import type { LandmarkDef, LandmarkKind } from '../data/landmarks';
import { raDecToScene } from '../math/frames';
import type { ReachStop } from './ReachDestinations';
import { reachV12Axes } from './ReachV12Stage1';
import { reachV17ShotPose, type ReachV17Shot } from './ReachV17Stage1';

// Local axes follow the sky seen from Earth: x is west, y is north and z points back toward Earth, then rolled.
// The Radcliffe Wave uses its own axes: x along the wave toward Cygnus, y Galactic north and z across it, on the Sun's side.
const scenes = {
  radcliffe: {
    name: 'Radcliffe Wave', kind: 'Wave of star-forming clouds | Dust in false colour',
    distance: 'About 800 light-years at its nearest',
    description: 'The Orion, Perseus, Taurus, Cepheus and Cygnus clouds look unrelated from Earth. Measured distances put them in one chain, 9,000 light-years long. From above it is nearly straight. From the side it is a wave. The gold light is our Sun.',
    observed: 'Positions of 175 clouds, and the wave they follow',
    reconstructed: 'The motion to come, from today\'s measured speeds',
    artistic: 'Cloud sizes, texture, brightness and colours',
    scale: 'To scale; the height of the wave is not exaggerated',
    anchor: [0, 0, 0, 640], family: 'nebula', hold: 56, visibility: 16, roll: 0,
  },
  threec75: {
    name: '3C 75', kind: 'Two black holes, four jets | Radio in false colour',
    distance: 'About 318 million light-years',
    description: 'Two huge black holes share this double galaxy, NGC 1128, about 25,000 light-years apart. Each fires its own pair of jets. Both fall together through hot gas, which sweeps all four jets the same way. On one side two jets meet and seem to wind together.',
    observed: 'Both sources, all four jets, their bends and the meeting',
    reconstructed: 'Depth, and whether the meeting jets touch',
    artistic: 'Gas texture, and one colour for each black hole\'s jets',
    scale: 'Lengths and separation to scale, as seen on the sky',
    anchor: [44.4232, 6.0247, 97.5e6, 40e3], family: 'nebula', hold: 54, visibility: 16, roll: 0,
  },
  j1531: {
    name: 'SDSS J1531+3414', kind: 'Chain of young star clusters | Ultraviolet and visible light',
    distance: 'About 3.7 billion light-years',
    description: 'Nineteen knots of newborn stars are strung like beads on thin threads of gas, each about 3,000 light-years from the next. The string winds round two old giant galaxies as they merge. A past burst from a black hole may have gathered the gas.',
    observed: 'All 19 clusters, their threads and both galaxies',
    reconstructed: 'How far each bead lies in front or behind',
    artistic: 'Detail inside the clusters, and the galaxies dimmed',
    scale: 'Spacing and separations to scale, as seen on the sky',
    // The unit is 14 kpc, so the whole chain fits inside it.
    anchor: [232.7944, 34.2404, 1145e6, 14e3], family: 'nebula', hold: 52, visibility: 16, roll: 34,
  },
  africa: {
    name: 'Africa Nebula', kind: 'Circinus X-1 and its remnant | Radio in false colour',
    distance: 'About 31,000 light-years',
    description: 'A star blew up here a few thousand years ago and left a neutron star, Circinus X-1. Its early jets broke out through the shell and left a ring and a bubble on each side. Radio telescopes have since watched two wide shock fronts move out from the centre.',
    observed: 'Shell, rings, bubbles, and both fronts from 2001 to 2025',
    reconstructed: 'Depth, years between images, and jet direction before 2018',
    artistic: 'Gas texture, brightness and colours',
    scale: 'Nebula, shock fronts and their motion to scale',
    anchor: [230.1702, -57.1667, 9400, 10], family: 'nebula', hold: 58, visibility: 16, roll: 0,
  },
  slug: {
    name: 'Slug Nebula', kind: 'Gas between galaxies, lit by a quasar | Ultraviolet in false colour',
    distance: 'About 10.6 billion light-years',
    description: 'This is not a galaxy or a star cloud. It is a thread of the cosmic web: cold gas stretching about 1.5 million light-years across the sky, normally dark. The quasar UM 287 shines on it and makes its hydrogen glow.',
    observed: 'Glowing hydrogen, its shape on the sky, and some helium',
    reconstructed: 'Depth, which may run millions of light-years',
    artistic: 'Fine clumps, colours, and brightness raised many times',
    scale: 'Width to scale; the depth shown is one possibility',
    anchor: [13.0100, 1.0247, 3260e6, 160e3], family: 'nebula', hold: 54, visibility: 16, roll: 0,
  },
} satisfies Record<string, { name: string; kind: string; distance: string; description: string; observed: string;
  reconstructed: string; artistic: string; scale: string; anchor: [number, number, number, number];
  family: LandmarkKind; hold: number; visibility: number; roll: number }>;
export type ReachV17Stage4Encounter = keyof typeof scenes;
const ids = Object.keys(scenes) as ReachV17Stage4Encounter[];
export const REACH_V17_STAGE4_INFO = scenes;
export const isReachV17Stage4Encounter = (id: string): id is ReachV17Stage4Encounter => Object.hasOwn(scenes, id);

// ------------------------------------------------------------------------------------------------ Galactic frame
const galacticNorth = raDecToScene(192.85948, 27.12825).normalize(), galacticCentre = raDecToScene(266.40510, -28.93617);
galacticCentre.addScaledVector(galacticNorth, -galacticCentre.dot(galacticNorth)).normalize();
const galacticTurn = new Vector3().crossVectors(galacticNorth, galacticCentre);
/** Galactic x, y and z in the app's frame. */
export const galacticToScene = (x: number, y: number, z: number) =>
  new Vector3().addScaledVector(galacticCentre, x).addScaledVector(galacticTurn, y).addScaledVector(galacticNorth, z);
/** Middle and direction of the Radcliffe Wave in the Galactic plane, parsecs. */
export const RADCLIFFE_MIDDLE = [-310, 270] as const;
export const RADCLIFFE_ALONG = [1200 / Math.hypot(1200, 2260), 2260 / Math.hypot(1200, 2260)] as const;
{
  // The anchor is the middle of the wave, so its place on the sky follows from the Galactic frame.
  const middle = galacticToScene(...RADCLIFFE_MIDDLE, 0), distance = middle.length(), unit = middle.clone().normalize();
  const north = raDecToScene(0, 90), zero = raDecToScene(0, 0), ninety = raDecToScene(90, 0);
  scenes.radcliffe.anchor[0] = (Math.atan2(unit.dot(ninety), unit.dot(zero)) / DEG + 360) % 360;
  scenes.radcliffe.anchor[1] = Math.asin(unit.dot(north)) / DEG;
  scenes.radcliffe.anchor[2] = distance;
}

export const REACH_V17_STAGE4_STOPS: readonly ReachStop[] = ids.map(id => ({
  id: 'l-v17-' + id, label: scenes[id].name, profile: 'landmark',
  ref: { kind: 'landmark', landmarkId: 'l-v17-' + id }, developerEncounter: id,
}));
export const REACH_V17_STAGE4_LANDMARKS: readonly LandmarkDef[] = ids.map(id => {
  const { name, kind, family, description, anchor: [ra, dec, distancePc, radiusPc] } = scenes[id];
  return { id: 'l-v17-' + id, name, kind: family, galaxy: null, ra, dec, distancePc, radiusPc,
    absMag: 65, color: [0, 0, 0], summary: kind, description, facts: {} };
});

// ------------------------------------------------------------------------------------------------ Time shown
const ease = (a: number, b: number, p: number) => { const t = Math.max(0, Math.min(1, (p - a) / (b - a))); return t * t * t * (t * (6 * t - 15) + 10); };
/** Millions of years ahead of today. The published model is trusted for about 40. */
export const radcliffeMyr = (progress: number) => 40 * ease(.66, .97, progress);
/** The year shown in the Africa Nebula. The images run from 2001 to 2025, and nothing is shown beyond them. */
export const africaYear = (progress: number) => 2001 + 24 * ease(.40, .80, progress);
export const AFRICA_EPOCHS = [2001, 2011, 2018, 2023, 2025] as const;
export function reachV17Stage4Label(id: ReachV17Stage4Encounter, progress: number): [string, string] {
  if (id === 'radcliffe') {
    const ahead = Math.round(radcliffeMyr(progress));
    return ['Time shown', ahead ? `${ahead} million years from now (model)` : 'Today'];
  }
  if (id === 'africa') {
    const year = Math.round(africaYear(progress));
    return ['Year shown', year + (AFRICA_EPOCHS.some(epoch => epoch === year) ? ' (observed)' : ' (between images)')];
  }
  if (id === 'threec75') return ['Time shown', 'About 100,000 years, at an assumed jet speed'];
  return ['Time shown', 'One moment; nothing moves'];
}

// ------------------------------------------------------------------------------------------------ Camera
const shots: Record<ReachV17Stage4Encounter, readonly ReachV17Shot[]> = {
  // Begin among the clouds by Orion, climb until they fall into a line, then sink beside the line to see the wave.
  radcliffe: [[0, -1.55, .10, .62, -.75, -.10, .16], [.15, -1.02, .16, .74, -.35, -.08, .10], [.29, -.35, 1.55, 1.25, -.05, 0, .05],
    [.42, 0, 2.85, .85, 0, 0, 0], [.54, .02, 2.10, 2.15, 0, 0, 0], [.67, .02, .30, 3.05, 0, 0, 0], [.82, 0, .16, 3.1, 0, 0, 0], [1, .35, .5, 4.9, 0, 0, 0]],
  // Come down between the two jets on the far side, and look back along them at two separate sources.
  threec75: [[0, .2, .5, 4.7, 0, .3, 0], [.20, -.1, .5, 3.5, -.08, .36, 0], [.42, -1.0, .15, .95, -.15, 0, 0],
    [.58, -.25, .02, .72, .06, .03, 0], [.76, .55, .75, 1.35, .2, .5, 0], [.88, .35, .6, 2.6, 0, .3, 0], [1, .2, .5, 4.8, 0, .3, 0]],
  // Follow the string of clusters bead by bead, with the galaxies always behind it.
  j1531: [[0, .2, .1, 4.6, 0, 0, 0], [.22, .25, -.30, 2.35, -.02, -.02, .1], [.40, .40, -.36, 1.50, -.06, -.10, .15],
    [.60, .62, .10, 1.20, .08, .10, .15], [.78, .66, .46, 2.05, 0, .06, .1], [1, .6, .4, 4.6, 0, 0, 0]],
  // See the whole nebula, pass the ring where a jet broke out, then go inside to watch the two fronts move.
  africa: [[0, 0, -.10, 4.9, .05, -.25, 0], [.16, .1, .1, 4.0, -.02, -.1, 0], [.28, 1.05, 1.05, 1.25, .42, .45, 0],
    [.40, .28, .18, .78, .03, .01, 0], [.60, .10, .06, .70, 0, 0, 0], [.80, -.10, -.04, .74, 0, -.01, 0], [1, -.5, -.3, 4.9, .05, -.25, 0]],
  // Emerge from the dark end of the thread and travel up it toward the distant lamp.
  slug: [[0, -1.75, -.80, -1.10, -.90, -.60, -1.10], [.22, -1.60, -.55, -.35, -.55, -.30, -.65], [.45, -1.15, -.20, .45, -.32, -.22, -.30],
    [.66, -.55, .15, 1.45, -.22, -.16, -.2], [.84, .05, .25, 2.5, -.30, -.18, -.2], [1, .2, .3, 4.8, -.3, -.2, 0]],
};
export function reachV17Stage4Axes(id: ReachV17Stage4Encounter, center: Vector3) {
  if (id === 'radcliffe') {
    const right = galacticToScene(...RADCLIFFE_ALONG, 0), up = galacticNorth.clone();
    return { right, up, direction: new Vector3().crossVectors(right, up) };
  }
  const axes = reachV12Axes(center);
  axes.up.applyAxisAngle(axes.direction, scenes[id].roll * DEG);
  axes.right.applyAxisAngle(axes.direction, scenes[id].roll * DEG);
  return axes;
}
/** Every subject is lopsided, so the return visit keeps the same path. */
export const reachV17Stage4Pose = (id: ReachV17Stage4Encounter, center: Vector3, radius: number, fov: number, progress: number) =>
  reachV17ShotPose(shots[id], reachV17Stage4Axes(id, center), radius, fov, progress, false);
export const reachV17Stage4Shots = shots;
