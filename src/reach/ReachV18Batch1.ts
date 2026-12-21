import { Vector3 } from 'three';
import type { LandmarkDef, LandmarkKind } from '../data/landmarks';
import type { ReachStop } from './ReachDestinations';
import { reachV12Axes } from './ReachV12Stage1';
import { AU_KM, EARTH_KM, JUPITER_KM, SUN_KM, orbitAt, systemPose, systemWorldPose, type Orbit, type SystemPath } from './ReachV18Systems';

/**
 * V18 Batch 1: three systems drawn at true relative size and distance around a planet at the scene centre.
 * One scene unit is that planet's radius. Sources and uncertainties are in the Screensaver repository,
 * development/v18-batch01/SCIENCE.md.
 */
const PC_KM = 3.0856775814913673e13;

export interface SystemBody { readonly name: string; readonly radius: number; readonly star?: boolean }
export interface StellarSystem {
  readonly unit: number; readonly home: number; readonly bodies: readonly SystemBody[];
  /** Days that pass in one second of the visit, and the date shown when the visit starts. */
  readonly rate: number; readonly start: number;
  /** Positions in km about the barycentre. A trailing entry beyond `bodies` is the barycentre itself. */
  readonly at: (bjd: number) => Vector3[];
  readonly path: SystemPath;
  /** Light trails along the orbits of the first bodies: whole until the first moment, gone by the second. */
  readonly arcs?: { readonly orbits: readonly Orbit[]; readonly until: readonly [number, number] };
}

// WD 1856+534. White dwarf model and planet size from Limbach et al. 2025; inclination from Vanderburg et al. 2020.
const WD_ORBIT: Orbit = { a: .02085 * AU_KM, period: 1.407939217, e: 0, pericentre: 0, inclination: 88.778, transit: 2459038.4358981 };

// TRAPPIST-1. Agol et al. 2021, tables 2, 5 and 6. Transit times are BJD - 2450000.
export const TRAPPIST1: readonly (readonly [name: string, period: number, transit: number, ecosw: number, esinw: number,
  au: number, earths: number, inclination: number])[] = [
  ['b', 1.510826, 7257.55044, -.00215, .00217, .01154, 1.116, 89.728],
  ['c', 2.421937, 7258.58728, .00055, .00001, .01580, 1.097, 89.778],
  ['d', 4.049219, 7257.06768, -.00496, .00267, .02227, .788, 89.896],
  ['e', 6.101013, 7257.82771, .00433, -.00461, .02925, .920, 89.793],
  ['f', 9.207540, 7257.07426, -.00840, -.00051, .03849, 1.045, 89.740],
  ['g', 12.352446, 7257.71462, .00380, .00128, .04683, 1.129, 89.742],
  ['h', 18.772866, 7249.60676, -.00365, -.00002, .06189, .755, 89.805],
];
const trappistOrbits: readonly Orbit[] = TRAPPIST1.map(([, period, transit, x, y, au, , inclination]) => ({
  a: au * AU_KM, period, e: Math.hypot(x, y), pericentre: Math.atan2(y, x) * 180 / Math.PI, inclination, transit: 2450000 + transit,
}));

// Kepler-16. Doyle et al. 2011, table 1. The binary's pericentre is quoted for star A, so star B's lies opposite.
const K16 = { massA: .6897, massB: .20255 };
const BINARY: Orbit = { a: .22431 * AU_KM, period: 41.07758, e: .15944, pericentre: 263.464 - 180, inclination: 90.3401, transit: 2454965.657623 };
// The planet crosses star A, not the barycentre, at its published transit time. This shift makes both agree.
const K16_PLANET: Orbit = { a: .7048 * AU_KM, period: 228.776, e: .0069, pericentre: 318, inclination: 90.0322, transit: 2455212.12316 };
const k16Planet: Orbit = (() => {
  const b = K16.massB / (K16.massA + K16.massB);
  let transit = K16_PLANET.transit;
  for (let i = 0; i < 6; i++) {
    const star = orbitAt(BINARY, K16_PLANET.transit).multiplyScalar(-b);
    const planet = orbitAt({ ...K16_PLANET, transit }, K16_PLANET.transit);
    transit += (planet.x - star.x) / (K16_PLANET.a * Math.PI * 2 / K16_PLANET.period);
  }
  return { ...K16_PLANET, transit };
})();

export const V18_SYSTEMS = {
  wd1856: {
    unit: .946 * JUPITER_KM, home: 1,
    bodies: [{ name: 'WD 1856+534', radius: .0121 * SUN_KM, star: true }, { name: 'b', radius: .946 * JUPITER_KM }],
    // One orbit in eight minutes.
    rate: WD_ORBIT.period / 480, start: 2459038.4358981 - .02,
    at: bjd => [new Vector3(), orbitAt(WD_ORBIT, bjd)],
    path: { frame: 1, stations: [
      // Behind the white dwarf, with the planet beyond it. The star grows until its small disc hides the planet.
      { from: 0, to: 18, anchor: 0, toward: 1, ref: 14, bearing: [-172, -180], height: [5, 0], distance: [80, 7], yaw: [4, 4], pitch: [0, 0] },
      // Then the planet comes out from behind its own star.
      { from: 30, to: 38, anchor: 0, toward: 1, bearing: [-166, -150], height: [4, 8], distance: [6.5, 10], yaw: [0, -6], pitch: [0, 0] },
      // From the side, at like distances: the star in one corner, the much larger planet in the other.
      { from: 66, to: 76, anchor: 1, toward: 0, bearing: [94, 102], height: [34, 32], distance: [38, 31], yaw: [30, 30], pitch: [9, 9] },
      // Far beyond the planet, magnified, so that the edge of the planet visibly cuts across the star.
      { from: 85, to: 85.5, anchor: 1, toward: 0, bearing: [142, 142], height: [17, 17], distance: [60, 60], yaw: [15, 15], pitch: [9, 9] },
      { from: 95, to: 121, anchor: 1, toward: 0, bearing: [178.8, 181.2], height: [1.111, 1.513], distance: [150, 150], yaw: [0, 0], pitch: [10, 10] },
      { from: 133, to: 133.5, anchor: 1, toward: 0, bearing: [135, 135], height: [20, 20], distance: [30, 30], yaw: [20, 20], pitch: [9, 9] },
      { from: 143, to: 155, anchor: 1, toward: 0, bearing: [108, 113], height: [27, 26], distance: [7, 5.3], yaw: [27, 28], pitch: [9, 9] },
      // Round by the day side first.
    ], lens: { from: [78, 95], to: [121, 133], size: 300 }, round: { period: 480, keys: [
      { at: 0, bearing: 113, height: 26, distance: 5.3, yaw: 28, pitch: 9 },
      { at: 35, bearing: 107, height: 26, distance: 5.1, yaw: 26, pitch: 9 },
      { at: 95, bearing: 50, height: 26, distance: 4.8, yaw: 12, pitch: 4 },
      { at: 140, bearing: 2, height: 30, distance: 4.8, yaw: 4, pitch: 0 },
      { at: 185, bearing: -48, height: 26, distance: 4.8, yaw: -4, pitch: 1 },
      { at: 230, bearing: -100, height: 18, distance: 5, yaw: -13, pitch: 5 },
      { at: 275, bearing: -130, height: 14, distance: 5.2, yaw: -17, pitch: 6 },
      { at: 320, bearing: -180, height: 6, distance: 5.6, yaw: 3, pitch: 2 },
      { at: 370, bearing: -224, height: 18, distance: 5.4, yaw: 22, pitch: 6 },
      { at: 415, bearing: -238, height: 23, distance: 5.3, yaw: 27, pitch: 8 },
    ] } },
  },
  trappist1: {
    unit: .788 * EARTH_KM, home: 3,
    bodies: [{ name: 'TRAPPIST-1', radius: .1192 * SUN_KM, star: true }, ...TRAPPIST1.map(p => ({ name: p[0], radius: p[6] * EARTH_KM }))],
    // One day in 72 seconds.
    rate: 1 / 72, start: 2457264.67 - 30 / 72,
    at: bjd => [new Vector3(), ...trappistOrbits.map(o => orbitAt(o, bjd))],
    path: { frame: 0, stations: [
      { from: 0, to: 14, anchor: 3, toward: 0, ref: 10, bearing: [-151, -155], height: [36, 28], distance: [3000, 2300], yaw: [4, 4], pitch: [0, 0], aim: 0 },
      { from: 36, to: 37, anchor: 5, toward: 0, ref: 50, bearing: [-120, -119], height: [10, 10], distance: [34, 31], yaw: [-8, -8], pitch: [0, 0] },
      { from: 48, to: 62, anchor: 5, toward: 0, ref: 56, bearing: [-74, -104], height: [10, 10], distance: [5.2, 5], yaw: [-3, -6], pitch: [0, 0] },
      // Draw back before each journey, so the planet shrinks instead of rushing past.
      { from: 74, to: 75, anchor: 5, toward: 0, bearing: [-150, -150], height: [20, 20], distance: [170, 190], yaw: [-10, -10], pitch: [0, 0] },
      { from: 90, to: 91, anchor: 2, toward: 0, ref: 90, bearing: [-120, -119], height: [8, 8], distance: [34, 31], yaw: [-8, -8], pitch: [0, 0] },
      { from: 106, to: 118, anchor: 2, toward: 0, ref: 107, bearing: [-78, -106], height: [8, 8], distance: [5, 4.8], yaw: [-3, -6], pitch: [0, 0] },
      { from: 130, to: 131, anchor: 2, toward: 0, bearing: [-150, -150], height: [20, 20], distance: [170, 190], yaw: [-10, -10], pitch: [0, 0] },
      { from: 145, to: 146, anchor: 3, toward: 0, bearing: [-150, -149], height: [20, 20], distance: [190, 170], yaw: [-12, -12], pitch: [0, 0] },
      { from: 157, to: 178, anchor: 3, toward: 0, bearing: [-112, -132], height: [15, 9], distance: [17, 4.2], yaw: [-12, -14], pitch: [0, 0] },
      // Against the orbit, and a little faster than it, so the sky also turns the opposite way. Two rounds last
      // as long as planet c takes to return to the star.
    ], round: { period: 217, keys: [
      { at: 0, bearing: -132, height: 9, distance: 4.2, yaw: -14, pitch: 0 },
      { at: 24, bearing: -180, height: 17, distance: 4.8, yaw: 2, pitch: 0 },
      { at: 48, bearing: -228, height: 14, distance: 4.7, yaw: 12, pitch: 0 },
      { at: 80, bearing: -278, height: 20, distance: 4.5, yaw: 10, pitch: 0 },
      { at: 115, bearing: -333, height: 31, distance: 4.5, yaw: 4, pitch: 0 },
      { at: 150, bearing: -388, height: 31, distance: 4.5, yaw: -2, pitch: 0 },
      { at: 185, bearing: -442, height: 19, distance: 4.4, yaw: -9, pitch: 0 },
    ] } },
  },
  kepler16: {
    unit: .7538 * JUPITER_KM, home: 2,
    bodies: [{ name: 'A', radius: .6489 * SUN_KM, star: true }, { name: 'B', radius: .22623 * SUN_KM, star: true }, { name: 'b', radius: .7538 * JUPITER_KM }],
    // One turn of the two stars in two minutes.
    rate: BINARY.period / 120, start: 2455212.12316,
    at: bjd => {
      const apart = orbitAt(BINARY, bjd), total = K16.massA + K16.massB;
      return [apart.clone().multiplyScalar(-K16.massB / total), apart.multiplyScalar(K16.massA / total), orbitAt(k16Planet, bjd), new Vector3()];
    },
    arcs: { orbits: [{ ...BINARY, a: BINARY.a * K16.massB / (K16.massA + K16.massB), pericentre: BINARY.pericentre + 180 },
      { ...BINARY, a: BINARY.a * K16.massA / (K16.massA + K16.massB) }, k16Planet], until: [22, 34] },
    path: { frame: 2, stations: [
      // High over the system, with both stars and the planet's path around them.
      { from: 0, to: 20, anchor: 2, toward: 3, ref: 10, bearing: [-116, -112], height: [58, 50], distance: [3900, 3500], yaw: [10, 10], pitch: [-4, -4], aim: 3 },
      { from: 41, to: 42, anchor: 2, toward: 3, bearing: [-105, -105], height: [45, 45], distance: [33, 31], yaw: [-4, -4], pitch: [0, 0] },
      { from: 62, to: 76, anchor: 2, toward: 3, bearing: [-70, -84], height: [16, 12], distance: [7, 5.2], yaw: [-3, -6], pitch: [0, 0] },
      // Three times the interval at which the two stars line up, as seen from the planet. In every round the
      // camera passes behind the planet when the stars stand farthest apart, one on each side of it.
    ], round: { period: 438, keys: [
      { at: 0, bearing: -84, height: 12, distance: 5.2, yaw: -6, pitch: 0 },
      { at: 40, bearing: -125, height: 9, distance: 6.6, yaw: -12, pitch: 0 },
      { at: 82, bearing: -183, height: 2.5, distance: 9.5, yaw: 0, pitch: 0 },
      { at: 106, bearing: -189, height: 2.5, distance: 9.5, yaw: 0, pitch: 0 },
      { at: 150, bearing: -236, height: 8, distance: 6.4, yaw: 12, pitch: 0 },
      { at: 200, bearing: -275, height: 14, distance: 5, yaw: 9, pitch: 0 },
      { at: 280, bearing: -330, height: 24, distance: 4.8, yaw: 3, pitch: 0 },
      { at: 360, bearing: -388, height: 22, distance: 4.9, yaw: -1, pitch: 0 },
      { at: 410, bearing: -424, height: 15, distance: 5, yaw: -4, pitch: 0 },
    ] } },
  },
} satisfies Record<string, StellarSystem>;

const scenes = {
  wd1856: {
    name: 'WD 1856+534 b', kind: 'Giant planet of a dead star | Visible light',
    distance: '80.7 light-years',
    description: 'A planet almost as wide as Jupiter circles the burnt-out core of a star that is barely larger than Earth. The planet is about eight times wider than its sun. It is also among the coldest planets whose own heat has been detected.',
    observed: 'Transits that hide over half of the star, and heat from the planet near \u221287\u00a0°C',
    reconstructed: 'The transit as seen from here, and one fixed side facing the star',
    artistic: 'Cloud bands, haze and all colours of the planet',
    scale: 'To scale. The transit is magnified',
    anchor: [284.414, 53.509, 24.757], source: 'https://arxiv.org/abs/2504.16982', family: 'star', hold: 155, visibility: 4000,
    motion: ['Motion shown', 'A 34-hour orbit in eight minutes'],
  },
  trappist1: {
    name: 'TRAPPIST-1', kind: 'Seven rocky worlds of a small red star | Visible light',
    distance: '40.7 light-years',
    description: 'Seven planets close to the size of Earth crowd around a star barely wider than Jupiter. Their orbits keep time with one another, so the same line-ups return again and again. From planet d, the neighbouring worlds cross the face of their sun.',
    observed: 'Sizes, masses and orbits of all seven planets',
    reconstructed: 'Positions on a date in 2015, and one fixed side facing the star',
    artistic: 'Every surface. No landscape, air or water has been seen',
    scale: 'Star, planets and orbits to scale',
    anchor: [346.622, -5.041, 12.467], source: 'https://arxiv.org/abs/2010.01074', family: 'star', hold: 178, visibility: 24000,
    motion: ['Motion shown', 'One day passes in 72 seconds'],
  },
  kepler16: {
    name: 'Kepler-16 b', kind: 'Planet of two suns | Visible light',
    distance: '245 light-years',
    description: 'This cold world, about as wide as Saturn, circles two stars at once. The orange star gives nearly all of the light. The small red one swings around it every 41 days, and from here each passes in front of the other.',
    observed: 'Both stars, the planet and their eclipses of one another',
    reconstructed: 'The motion between eclipses, from the 2011 orbits',
    artistic: 'Cloud bands, spin, all colours of the planet and the faint orbit trails',
    scale: 'Planet, stars and orbits to scale',
    anchor: [289.0758, 51.7572, 75.3], source: 'https://doi.org/10.1126/science.1210923', family: 'star', hold: 76, visibility: 24000,
    motion: ['Motion shown', 'The stars circle in two minutes instead of 41 days'],
  },
} satisfies Record<keyof typeof V18_SYSTEMS, { name: string; kind: string; distance: string; description: string; observed: string;
  reconstructed: string; artistic: string; scale: string; anchor: [number, number, number]; family: LandmarkKind; hold: number;
  visibility: number; motion: [string, string]; source: string }>;

export type ReachV18Batch1Encounter = keyof typeof scenes;
export const REACH_V18_BATCH1_INFO = scenes;
export const isReachV18Batch1Encounter = (id: string): id is ReachV18Batch1Encounter => Object.hasOwn(scenes, id);
export const REACH_V18_BATCH1_IDS = Object.keys(scenes) as ReachV18Batch1Encounter[];
export const REACH_V18_BATCH1_STOPS: readonly ReachStop[] = REACH_V18_BATCH1_IDS.map(id => ({
  id: 'l-v18-' + id, label: scenes[id].name, profile: 'landmark',
  ref: { kind: 'landmark', landmarkId: 'l-v18-' + id }, developerEncounter: id,
}));
export const REACH_V18_BATCH1_LANDMARKS: readonly LandmarkDef[] = REACH_V18_BATCH1_IDS.map(id => {
  const { name, kind, family, description, anchor: [ra, dec, distancePc] } = scenes[id];
  return { id: 'l-v18-' + id, name, kind: family, galaxy: null, ra, dec, distancePc, radiusPc: V18_SYSTEMS[id].unit / PC_KM,
    absMag: 65, color: [0, 0, 0], summary: kind, description, facts: {} };
});

/** Every body in scene units, with the home planet at the origin, `seconds` after arrival. */
export function v18Positions(id: ReachV18Batch1Encounter, seconds: number): Vector3[] {
  const system: StellarSystem = V18_SYSTEMS[id];
  const all = system.at(system.start + system.rate * seconds), home = all[system.home].clone();
  return all.map(p => p.sub(home).divideScalar(system.unit));
}
export const reachV18Batch1Axes = reachV12Axes;
export const reachV18Batch1Label = (id: ReachV18Batch1Encounter): [string, string] => [...scenes[id].motion];
export const v18Pose = (id: ReachV18Batch1Encounter, seconds: number) =>
  systemPose(V18_SYSTEMS[id].path, seconds, t => v18Positions(id, t));
/** The camera `seconds` after arrival, through the demonstration and any length of observation. */
export const v18WorldPose = (id: ReachV18Batch1Encounter, center: Vector3, radius: number, seconds: number) =>
  systemWorldPose(v18Pose(id, seconds), reachV12Axes(center), radius);
export const reachV18Batch1Pose = (id: ReachV18Batch1Encounter, center: Vector3, radius: number, progress: number) =>
  v18WorldPose(id, center, radius, Math.max(0, Math.min(1, progress)) * scenes[id].hold);

/**
 * The system clock the director hands to every display. It counts from this many seconds before arrival, so
 * the orbits already turn during the approach and the value is never negative.
 */
export const V18_CLOCK_LEAD = 600;
export const V18_DEPARTURE_SECONDS = 16;
export interface V18SystemMotion {
  readonly id: string; readonly encounter: ReachV18Batch1Encounter; readonly demonstrationSeconds: number;
  readonly system: true; readonly card: readonly [string, string]; readonly camera?: undefined; readonly reframe?: undefined;
}
export const V18_SYSTEM_MOTIONS: readonly V18SystemMotion[] = Object.freeze(REACH_V18_BATCH1_IDS.map(id => Object.freeze({
  id: 'v18-system:' + id, encounter: id, demonstrationSeconds: scenes[id].hold, system: true as const, card: scenes[id].motion })));
const motions = new Map(V18_SYSTEM_MOTIONS.map(m => [m.id, m]));
export const v18SystemMotion = (id: string | undefined): V18SystemMotion | undefined => id === undefined ? undefined : motions.get(id);
/** How fast the camera turns about the orbital pole, in radians per second, so a departure can ease it out. */
export function v18TurnRate(id: ReachV18Batch1Encounter, seconds: number): number {
  const a = v18Pose(id, seconds).eye, b = v18Pose(id, seconds + .05).eye;
  return Math.atan2(b.x * a.z - b.z * a.x, b.x * a.x + b.z * a.z) / .05;
}

/** Proposed places in the outbound voyage, by distance from Earth between two stops that are already neighbours. */
export const v18Placements: readonly { readonly before: string; readonly ids: readonly string[]; readonly after: string }[] = [
  { before: 'star:c83130', ids: ['l-v18-trappist1', 'l-v18-wd1856'], after: 'l-v17-hr8799' },
  { before: 'star:c10818', ids: ['l-v18-kepler16'], after: 'l-m27' },
];
/** Parallax distances in the form the astronomical route reads. */
export const V18_SIGHTLINES: readonly { readonly id: string; readonly subject: string; readonly raDeg: number; readonly decDeg: number;
  readonly distancePc: number; readonly errorPc: number; readonly source: string }[] = REACH_V18_BATCH1_IDS.map(id => ({
  id: 'l-v18-' + id, subject: { wd1856: 'WD 1856+534', trappist1: 'TRAPPIST-1', kepler16: 'Kepler-16 AB' }[id],
  raDeg: scenes[id].anchor[0], decDeg: scenes[id].anchor[1], distancePc: scenes[id].anchor[2],
  errorPc: { wd1856: .03, trappist1: .011, kepler16: .2 }[id], source: scenes[id].source }));
