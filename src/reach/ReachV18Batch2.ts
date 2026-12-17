import { Matrix4, Quaternion, Vector3 } from 'three';
import { AU_KM, DAY_S } from '../core/constants';
import type { BodyData, SimpleElements } from '../data/types';
import { poleToScene, raDecToEclipticMath } from '../math/frames';
import type { SmallBodyState } from '../render/smallbody/SmallBody';
import type { ReachStop } from './ReachDestinations';
import { REACH_V18_BATCH2 } from './ReachV18Batch2Flag';
import { REACH_V18_BATCH3_INFO, REACH_V18_BATCH3_SCENES, renewAtlasPath, v18Batch3Placements } from './ReachV18Batch3';
import { REACH_V18_BATCH3 } from './ReachV18Batch3Flag';
import { orbitAt, systemPose, systemWorldPose, type Orbit, type SystemPath } from './ReachV18Systems';
import { Tumble } from './ReachV18Tumble';
import { REACH_V18_SATURN_INFO, REACH_V18_SATURN_PLACEMENTS, SATURN_RINGS_ENCOUNTER, SATURN_RINGS_LEAVES, saturnRingsPole,
  saturnRingsPose } from './ReachV18Saturn';
import { REACH_V18_INTEGRATION_SATURN } from './ReachV18SaturnFlag';

/**
 * V18 Batch 2: three small worlds of the Solar System, drawn at true size in their true places. Sources and
 * uncertainties are in the Screensaver repository, development/v18-batch02/SCIENCE.md.
 *
 * Each scene has fixed axes: y is the pole of its orbit or ring plane, and the Sun stands over +z. A bearing is
 * measured about y from the Sun. The scene clock drives rotation and mutual orbits only. Where the body is in the
 * Solar System always follows the date.
 */
const osculating = (a: number, e: number, i: number, node: number, argPeri: number, M0: number, period: number): SimpleElements =>
  ({ kind: 'simple', a, e, i, node, argPeri, M0, epoch: 2461378, period, frame: 'ecliptic' });
const ORIGIN = new Vector3(), Y = new Vector3(0, 1, 0), RAD = Math.PI / 180;

/** Chariklo's two confirmed rings, in km: centre, and full widths. C1R is wider in some places than in others. */
export const CHARIKLO_RINGS = { c1r: 385.9, c1rWidth: [4.8, 9.1], c2r: 399.8, c2rEquivalentWidth: .117, pole: { ra: 151.03, dec: 41.81 } } as const;

export interface BodyScene {
  readonly data: BodyData;
  /** Kilometres in one unit of the camera path, and where the departure ends. */
  readonly unit: number; readonly leaves: number;
  readonly pole: { readonly ra: number; readonly dec: number };
  /** Orientations and places at a clock time, in km along the scene axes. */
  readonly members: (seconds: number) => readonly { readonly at: Vector3; readonly turn: Quaternion }[];
  /** Dust from an impact, in km along the scene axes. */
  readonly dust?: (seconds: number) => { readonly at: Vector3; readonly turn: Quaternion; readonly seconds: number } | undefined;
  /** Other points the camera path can refer to, after the Sun and the body itself. */
  readonly points?: (seconds: number) => Vector3[];
  /** `behind` is the bearing from which the parent planet stands beyond the body; `lit` is the side of the sunlit pole. */
  readonly path: (behind: number, lit: number) => SystemPath;
}

const spin = (period: number, phase: number) => (seconds: number) => new Quaternion().setFromAxisAngle(Y, (phase + 360 * seconds / period) * RAD);

// Hyperion. Moments from Harbison et al. 2011 and the spin Cassini found on 25 September 2005, Goldberg & Batygin 2024:
// 4.255 times the orbital motion, almost about the long axis. One day passes in 30 seconds.
const HYPERION_DAY = 30;
const hyperionTumble = new Tumble({ moments: [.314, .542, .474], orbit: 21.2767 * HYPERION_DAY, e: .105, phase: 140,
  spin: [4.255 * .983, 4.255 * .157, 4.255 * .095], 
  // Chosen so that the giant basin turns toward the camera in slanting light soon after arrival.
  start: new Quaternion(.2307, -.0754, -.5004, -.8311).normalize() });

// Didymos. One orbit of 11.3675 hours in eight minutes. Scheirich et al. 2024 for the orbit after the impact.
const BINARY_ORBIT: Orbit = { a: 1.152, period: 1, e: .0274, pericentre: 0, inclination: 90, transit: 0 };
const BINARY_SECONDS = 480, BINARY_START = -48;
const dimorphosAt = (seconds: number) => orbitAt(BINARY_ORBIT, seconds / BINARY_SECONDS).applyAxisAngle(Y, BINARY_START * RAD);
// Hera found Dimorphos tumbling. Its axes and periods are not published, so this is one plausible tumble.
const dimorphosTumble = new Tumble({ moments: [.62, 1.12, .95], orbit: BINARY_SECONDS, e: .0274, phase: BINARY_START + 180,
  spin: [.55, 1.28, .30], 
  // Chosen so that the flattened face is in view while the camera stands beside Dimorphos.
  start: new Quaternion(-.5485, -.4734, .3157, .6126).normalize() });

// One boulder falls back on Dimorphos. DART threw out many, and slow ones can return. No such fall has been seen: the event
// is illustrative. It comes at 0.35 m/s, close to the natural speed here, which looks 85 times faster on this clock.
export const DIDYMOS_IMPACT = { at: 113, speed: .030, size: .0035, lasts: 40 } as const;
const impactSite = new Vector3(-.08238, .01847, .01763), impactUp = impactSite.clone().normalize();
/** Where it comes from, along the scene axes: out of the open sky beside Didymos. */
const impactFrom = new Vector3(-.328, .484, .834).normalize();
const boulderTumble = (seconds: number) => new Quaternion().setFromAxisAngle(new Vector3(.36, .80, -.48), .55 * (seconds - DIDYMOS_IMPACT.at));
/** Centre of the boulder at rest, a third of it sunk into the rubble, on the turning body. */
const boulderRest = impactSite.clone().addScaledVector(impactUp, DIDYMOS_IMPACT.size * .35);
const boulderAt = (seconds: number) => {
  const T = DIDYMOS_IMPACT.at, turn = dimorphosTumble.at(Math.max(seconds, T)), at = dimorphosAt(seconds).add(boulderRest.clone().applyQuaternion(turn));
  if (seconds >= T) return { at, turn };
  return { at: at.addScaledVector(impactFrom, DIDYMOS_IMPACT.speed * (T - seconds)), turn: boulderTumble(seconds).multiply(turn) };
};
const impactDust = (seconds: number) => {
  const since = seconds - DIDYMOS_IMPACT.at;
  if (since <= 0 || since >= DIDYMOS_IMPACT.lasts) return undefined;
  const ground = dimorphosTumble.at(DIDYMOS_IMPACT.at), up = impactUp.clone().applyQuaternion(ground);
  const ahead = impactFrom.clone().negate(); ahead.addScaledVector(up, -ahead.dot(up)).normalize();
  return { at: dimorphosAt(seconds).add(impactSite.clone().applyQuaternion(ground)), seconds: since,
    turn: new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(ahead, up, new Vector3().crossVectors(ahead, up))) };
};

const CHARIKLO_TURN = 160;

const batch2Scenes: Record<'didymos' | 'hyperion' | 'chariklo', BodyScene> = {
  didymos: {
    data: {
      id: 'didymos', name: 'Didymos', type: 'asteroid', parent: 'sun', small: 'didymos', radius: .39, mass: 5.3e11,
      albedo: .17, rotationPeriod: 2.26, pole: { ra: 65.01, dec: -73.11 },
      orbit: osculating(1.64271602 * AU_KM, .38308868, 3.41377229, 72.98463616, 319.5778394, 343.9536804, 769.02802),
      appearance: { kind: 'terrestrial', seed: 658, landLow: [.16, .15, .14], landMid: [.26, .25, .23], landHigh: [.38, .37, .34], craters: .2, roughness: 1, variation: .3 },
    },
    unit: .39, leaves: 1100, pole: { ra: 65.01, dec: -73.11 },
    members: seconds => [
      { at: ORIGIN, turn: spin(2.26 / 11.3675 * BINARY_SECONDS, 20)(seconds) },
      { at: dimorphosAt(seconds), turn: dimorphosTumble.at(seconds) },
      boulderAt(seconds),
    ],
    dust: impactDust,
    points: seconds => [dimorphosAt(seconds).divideScalar(.39)],
    path: () => ({ frame: 1, stations: [
      // Both worlds, small and far apart.
      { from: 0, to: 12, anchor: 1, toward: 0, ref: 0, bearing: [-58, -56], height: [24, 22], distance: [17, 13], yaw: [0, 0], pitch: [0, 0] },
      // Dimorphos passes in front and draws its shadow across Didymos.
      { from: 36, to: 80, anchor: 1, toward: 0, bearing: [-38, -26], height: [13, 9], distance: [6.0, 5.5], yaw: [-7, -7], pitch: [0, 0] },
      // Beside Dimorphos, with Didymos beyond it. The boulder comes in from the upper left.
      { from: 103, to: 138, anchor: 2, toward: 0, bearing: [52, 46], height: [9, 5], distance: [1.02, 1.0], yaw: [0, 0], pitch: [0, 0] },
      { from: 162, to: 172, anchor: 1, toward: 0, bearing: [30, 26], height: [18, 20], distance: [8, 7.4], yaw: [0, 0], pitch: [0, 0] },
    ], round: { period: 480, sweep: true, keys: [
      { at: 0, bearing: 26, height: 20, distance: 7.4, yaw: 0, pitch: 0 },
      { at: 70, bearing: 6, height: 34, distance: 6.9, yaw: 0, pitch: 0 },
      { at: 150, bearing: -30, height: 8, distance: 6.1, yaw: 0, pitch: 0 },
      { at: 230, bearing: -62, height: 14, distance: 6.7, yaw: 0, pitch: 0 },
      { at: 310, bearing: -48, height: 30, distance: 7.4, yaw: 0, pitch: 0 },
      { at: 400, bearing: 2, height: 36, distance: 6.8, yaw: 0, pitch: 0 },
    ] } }),
  },
  hyperion: {
    data: {
      id: 'hyperion', name: 'Hyperion', type: 'moon', parent: 'saturn', small: 'hyperion', radius: 135, mass: 5.62e18,
      albedo: .30, rotationPeriod: 120, pole: { ra: 40.59, dec: 83.54 },
      orbit: osculating(1486511.38, .0939488, 27.058342, 169.559039, 64.222362, 232.147660, 21.4003145),
      appearance: { kind: 'terrestrial', seed: 607, landLow: [.16, .13, .11], landMid: [.34, .30, .26], landHigh: [.55, .50, .45], craters: 1, roughness: 2, variation: .4 },
    },
    unit: 135, leaves: 380_000, pole: { ra: 40.59, dec: 83.54 },
    members: seconds => [{ at: ORIGIN, turn: hyperionTumble.at(seconds) }],
    path: behind => {
      // Saturn stands beside the moon at first when the season of its orbit lets a lit side show at the same time.
      const first = Math.max(-82, Math.min(82, behind)) + 5;
      return { frame: 1, arc: true, stations: [
        { from: 0, to: 12, anchor: 1, toward: 0, ref: 0, bearing: [first, first], height: [2, 2], distance: [24, 17], yaw: [0, 0], pitch: [0, 0] },
        { from: 46, to: 68, anchor: 1, toward: 0, bearing: [48, 40], height: [8, 12], distance: [4.3, 3.9], yaw: [0, 0], pitch: [0, 0] },
        // Low light along the rims, close enough to look into the pits.
        { from: 88, to: 114, anchor: 1, toward: 0, bearing: [66, 76], height: [14, 8], distance: [3.3, 3.2], yaw: [0, 0], pitch: [0, 0] },
        { from: 134, to: 146, anchor: 1, toward: 0, bearing: [40, 34], height: [10, 12], distance: [4.4, 4.3], yaw: [0, 0], pitch: [0, 0] },
      ], round: { period: 460, sweep: true, keys: [
        { at: 0, bearing: 34, height: 12, distance: 4.3, yaw: 0, pitch: 0 },
        { at: 80, bearing: 0, height: 42, distance: 4.3, yaw: 0, pitch: 0 },
        { at: 160, bearing: -52, height: 16, distance: 4.1, yaw: 0, pitch: 0 },
        { at: 225, bearing: -70, height: 6, distance: 3.5, yaw: 0, pitch: 0 },
        { at: 290, bearing: -44, height: -2, distance: 4.0, yaw: 0, pitch: 0 },
        { at: 380, bearing: 12, height: 34, distance: 4.4, yaw: 0, pitch: 0 },
      ] } };
    },
  },
  chariklo: {
    data: {
      id: 'chariklo', name: 'Chariklo', type: 'asteroid', parent: 'sun', small: 'chariklo', radius: 125, mass: 6.5e18,
      albedo: .037, rotationPeriod: 7.004, pole: { ra: 151.03, dec: 41.81 },
      orbit: osculating(15.7313617 * AU_KM, .17120548, 23.43135096, 300.4762559, 241.2250884, 132.8375124, 22790.1876),
      appearance: { kind: 'terrestrial', seed: 1019, landLow: [.05, .045, .04], landMid: [.09, .08, .07], landHigh: [.14, .13, .12], craters: .4, roughness: 1, variation: .3 },
    },
    unit: 125, leaves: 700_000, pole: CHARIKLO_RINGS.pole,
    // The rings turn three times for every turn and a bit of the body, close to the 1:3 resonance where they were found.
    members: seconds => [{ at: ORIGIN, turn: spin(CHARIKLO_TURN, 40)(seconds) }, { at: ORIGIN, turn: spin(CHARIKLO_TURN * 3, 0)(seconds) }],
    points: () => [new Vector3(Math.sin(-58 * RAD), 0, Math.cos(-58 * RAD)).multiplyScalar(390 / 125)],
    path: (_, lit) => {
      const h = (a: number, b = a): [number, number] => [a * lit, b * lit];
      return { frame: 1, stations: [
        // High over the system, both rings whole.
        { from: 0, to: 18, anchor: 1, toward: 0, ref: 0, bearing: [-34, -30], height: h(56, 46), distance: [14, 10], yaw: [0, 0], pitch: [0, 0] },
        { from: 42, to: 58, anchor: 1, toward: 0, bearing: [-40, -46], height: h(20, 15), distance: [8, 7.4], yaw: [0, 0], pitch: [0, 0] },
        // Over the near edge of the rings. High enough to see stars through the thin parts.
        { from: 82, to: 112, anchor: 2, toward: 0, bearing: [-74, -66], height: h(27, 22), distance: [1.0, .78], yaw: [0, 0], pitch: [3 * lit, 3 * lit] },
        // Almost level with the ring plane, where the rings close to a line.
        { from: 136, to: 154, anchor: 1, toward: 0, bearing: [-30, -18], height: h(5, 3.2), distance: [7.4, 7.2], yaw: [0, 0], pitch: [0, 0] },
      ], round: { period: 480, sweep: true, keys: [
        { at: 0, bearing: -18, height: 3.2 * lit, distance: 7.2, yaw: 0, pitch: 0 },
        { at: 60, bearing: 4, height: 13 * lit, distance: 7.6, yaw: 0, pitch: 0 },
        { at: 140, bearing: 44, height: 26 * lit, distance: 8.0, yaw: 0, pitch: 0 },
        { at: 220, bearing: 66, height: 13 * lit, distance: 6.6, yaw: 0, pitch: 0 },
        { at: 300, bearing: 30, height: 34 * lit, distance: 8.6, yaw: 0, pitch: 0 },
        { at: 390, bearing: -28, height: 18 * lit, distance: 7.4, yaw: 0, pitch: 0 },
      ] } };
    },
  },
};

const batch2Info = {
  didymos: {
    name: 'Didymos and Dimorphos', kind: 'Double asteroid | Visible light, brightened',
    distance: 'About 90 million miles',
    description: 'In 2022 the DART spacecraft struck the small moon Dimorphos and shortened its orbit by half an hour, the first time people changed the path of a world. Hera arrived in late 2026 and found that whole face flattened into a crater. Here a loose boulder falls back and raises dust, which could happen but has never been seen.',
    observed: 'Sizes, separation, orbit, ridge, boulders and the flattened face',
    reconstructed: 'Both shapes, from DART models and Hera images of late 2026',
    artistic: 'The falling boulder and its dust; crater depth and exact tumble',
    scale: 'Both bodies and their distance to scale', hold: 172,
    motion: ['Motion shown', 'An 11.4-hour orbit in eight minutes'],
  },
  hyperion: {
    name: 'Hyperion', kind: 'Moon of Saturn | Visible light',
    distance: 'About 900 million miles',
    description: 'A battered, icy moon so full of holes that it looks like a sponge. More than 40 percent of it is empty space, so impacts punch deep pits and throw little back. It tumbles chaotically, and its days never repeat.',
    observed: 'Size, outline, giant basin, deep pits with dark floors, tumbling',
    reconstructed: 'Shape sculpted to match Cassini images; tumble run on from 2005',
    artistic: 'The place of every single pit, and the side seen least',
    scale: 'To scale, and Saturn stands where it is today', hold: 146,
    motion: ['Motion shown', 'One day passes in 30 seconds'],
  },
  chariklo: {
    name: 'Chariklo', kind: 'Centaur with two rings | Visible light, brightened',
    distance: 'About 1.6 billion miles',
    description: 'The first small world found to have rings, in 2013, when it passed in front of a star. The two narrow rings of dusty ice are about twice as bright as the body, which is as dark as charcoal. What keeps them so narrow is still unknown.',
    observed: 'Size, spin, and the radius, width and tilt of both rings',
    reconstructed: 'Grain and soft edges of the rings, spread of the faint outer one',
    artistic: 'The whole surface. No telescope has seen it as more than a dot',
    scale: 'Body, rings and gap to scale', hold: 154,
    motion: ['Motion shown', 'A seven-hour day in under three minutes'],
  },
} satisfies Record<keyof typeof batch2Scenes, { name: string; kind: string; distance: string; description: string; observed: string;
  reconstructed: string; artistic: string; scale: string; hold: number; motion: [string, string] }>;

// The isolated Batch 3 build adds 3I/ATLAS to the same body scenes. Every other build holds the three Batch 2 scenes only.
// The Stage 03D integration build adds Saturn's A-ring traversal, whose subject is Saturn itself (no scene of its own).
const info = { ...batch2Info, ...(REACH_V18_BATCH3 ? REACH_V18_BATCH3_INFO : {}), ...(REACH_V18_INTEGRATION_SATURN ? REACH_V18_SATURN_INFO : {}) } as
  typeof batch2Info & typeof REACH_V18_BATCH3_INFO & typeof REACH_V18_SATURN_INFO;
const isSaturnRings = (id: string): id is typeof SATURN_RINGS_ENCOUNTER => REACH_V18_INTEGRATION_SATURN && id === SATURN_RINGS_ENCOUNTER;
const scenes = (REACH_V18_BATCH3 ? { ...batch2Scenes, ...REACH_V18_BATCH3_SCENES } : batch2Scenes) as Record<keyof typeof info, BodyScene>;
export type ReachV18Batch2Encounter = keyof typeof info;
export const REACH_V18_BATCH2_INFO = info;
export const REACH_V18_BATCH2_IDS = Object.keys(info) as ReachV18Batch2Encounter[];
export const isReachV18Batch2Encounter = (id: string | undefined): id is ReachV18Batch2Encounter => id !== undefined && Object.hasOwn(info, id);
/** Tokens follow this order. */
/** Saturn's A ring is not listed here: its stop comes last of all V18 stops (ReachV18Registry), so earlier tokens keep their numbers. */
export const REACH_V18_BATCH2_STOPS: readonly ReachStop[] = REACH_V18_BATCH2_IDS.filter(id => !isSaturnRings(id)).map(id => ({
  id, label: info[id].name, profile: 'small', developerEncounter: id }));
/** Catalogue records, present only in the isolated build. Saturn's rings add none: their subject is Saturn. */
export const REACH_V18_BATCH2_BODIES: readonly BodyData[] = REACH_V18_BATCH2
  ? REACH_V18_BATCH2_IDS.filter(id => !isSaturnRings(id)).map(id => scenes[id].data) : [];
const GM_SUN = 132712440041.28, GM_SATURN = 37931206.23; // km3/s2, of JPL DE440 and NAIF sat441
/**
 * Fit the orbit of each body to the ephemeris for the day of `jd`. Titan keeps bending Hyperion's orbit, so one
 * fixed ellipse would put Saturn on the wrong side of the sky within months. Whole days keep all displays equal.
 */
export function renewV18Orbits(position: (id: string, centre: string, jd: number) => readonly number[] | undefined, jd: number): void {
  const epoch = Math.floor(jd), half = 60 / DAY_S;
  for (const { id, parent, orbit } of REACH_V18_BATCH2_BODIES) {
    const at = (t: number) => { const p = position(id, parent!, t); return p && ecliptic(p); };
    if (orbit?.kind === 'linear') { renewAtlasPath(orbit, at, jd); continue; } // an open path, not an ellipse
    const r = at(epoch), before = at(epoch - half), after = at(epoch + half);
    if (!r || !before || !after) continue; // outside the years of the ephemeris
    const v = after.sub(before).divideScalar(120), gm = parent === 'saturn' ? GM_SATURN : GM_SUN, distance = r.length();
    const h = r.clone().cross(v), a = 1 / (2 / distance - v.lengthSq() / gm);
    const toPeri = v.clone().cross(h).divideScalar(gm).addScaledVector(r, -1 / distance), e = toPeri.length();
    const node = new Vector3(-h.y, h.x, 0).normalize(), ahead = h.clone().normalize().cross(node);
    const E = Math.atan2(r.dot(v) / Math.sqrt(gm * a), 1 - distance / a);
    Object.assign(orbit as SimpleElements, { epoch, a, e, i: Math.acos(h.z / h.length()) / RAD, node: Math.atan2(node.y, node.x) / RAD,
      argPeri: Math.atan2(toPeri.dot(ahead), toPeri.dot(node)) / RAD, M0: (E - e * Math.sin(E)) / RAD,
      period: 2 * Math.PI * Math.sqrt(a ** 3 / gm) / DAY_S });
  }
}
const ecliptic = ([x, y, z]: readonly number[]) => {
  const r = Math.hypot(x, y, z);
  return raDecToEclipticMath(Math.atan2(y, x) / RAD, Math.asin(z / r) / RAD).multiplyScalar(r);
};
/** Places in the flown order, each between two stops that were neighbours. */
export const v18Batch2Placements: readonly { readonly before: string; readonly ids: readonly string[]; readonly after: string }[] = [
  { before: 'deimos', ids: ['didymos'], after: 'vesta' },
  { before: 'titan', ids: ['hyperion'], after: 'iapetus' },
  { before: 'halley', ids: ['chariklo'], after: 'uranus' },
  ...(REACH_V18_BATCH3 ? v18Batch3Placements : []),
  ...REACH_V18_SATURN_PLACEMENTS,
];

/** Scene axes: the pole, and the Sun's direction laid into the plane. */
export function v18BodyAxes(id: ReachV18Batch2Encounter, toSun: Vector3) {
  const up = isSaturnRings(id) ? saturnRingsPole(toSun) : poleToScene(scenes[id].pole);
  const direction = toSun.clone().addScaledVector(up, -toSun.dot(up)).normalize();
  return { up, direction, right: new Vector3().crossVectors(up, direction) };
}
/** Camera pose `seconds` after arrival, relative to the body. `toParent` matters only to a moon. */
export function v18BodyPose(id: ReachV18Batch2Encounter, toSun: Vector3, toParent: Vector3, seconds: number) {
  if (isSaturnRings(id)) return saturnRingsPose(toSun, seconds);
  const scene = scenes[id], axes = v18BodyAxes(id, toSun), sun = toSun.clone().normalize();
  const local = (v: Vector3) => new Vector3(v.dot(axes.right), v.dot(axes.up), v.dot(axes.direction));
  const light = local(sun).multiplyScalar(1e7), parent = local(toParent);
  const path = scene.path(Math.atan2(-parent.x, -parent.z) / RAD, light.y < 0 ? -1 : 1);
  const pose = systemPose(path, seconds, t => [light, ORIGIN, ...scene.points?.(t) ?? []]);
  return { ...systemWorldPose(pose, axes, scene.unit), eye: pose.eye };
}
export const V18_BODY_DEPARTURE_SECONDS = 24;
export const v18BodyLeaves = (id: ReachV18Batch2Encounter) => isSaturnRings(id) ? SATURN_RINGS_LEAVES : scenes[id].leaves;
/** Where the members of the scene are and how they are turned, in km and scene coordinates. */
export function v18BodyState(id: ReachV18Batch2Encounter, toSun: Vector3, seconds: number): SmallBodyState {
  if (isSaturnRings(id)) throw new Error('Saturn has no small-body members');
  const { right, up, direction } = v18BodyAxes(id, toSun);
  const basis = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(right, up, direction));
  const dust = scenes[id].dust?.(seconds);
  return { pole: up, seconds, frame: basis, dust: dust && { offset: dust.at.applyQuaternion(basis), rotation: basis.clone().multiply(dust.turn), seconds: dust.seconds }, members: scenes[id].members(seconds).map(({ at, turn }) => ({
    offset: at.clone().applyQuaternion(basis), rotation: basis.clone().multiply(turn) })) };
}
