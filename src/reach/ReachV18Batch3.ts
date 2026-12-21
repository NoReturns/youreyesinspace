import { Vector3 } from 'three';
import { ATLAS_CLOCK, ATLAS_DUST_GAIN, ATLAS_POLE, ATLAS_TO_EARTH, atlasAttitude } from '../render/comet/look';
import type { BodyData, LinearState } from '../data/types';
import type { BodyScene } from './ReachV18Batch2';

/**
 * V18 Batch 3 candidate: 3I/ATLAS, the third object known to have come from another star. It stands where it is today, on
 * its way out of the Solar System. It looks as Hubble saw it on 12 December 2025, six weeks after perihelion, turned about
 * the pole of its orbit so that sunlight falls as it does today. Sources: Screensaver development/v18-batch03/SCIENCE.md.
 *
 * Scene axes as in Batch 2: y is the pole of the orbit and the Sun stands over +z.
 */
const ORIGIN = new Vector3(), RAD = Math.PI / 180, UNIT = 1.3;
/** Bearing and height, in degrees, from which Earth's telescopes saw it on the epoch. */
const EARTH = { bearing: Math.atan2(ATLAS_TO_EARTH.x, ATLAS_TO_EARTH.z) / RAD, height: Math.asin(ATLAS_TO_EARTH.y) / RAD };

/** Kilometres from the nucleus, in units of its effective radius. */
const km = (value: number) => value / UNIT;
/**
 * The inner views approach with the Sun behind the camera: the nucleus's surface and the jets' roots in full light (the
 * owner's accepted treatment A, "grains").
 */
const INNER = { coma: { bearing: [-30, -42], height: [24, 18] }, body: { bearing: [-74, -80], height: [12, 8] } };
const pair = (value: number[]) => value as unknown as [number, number];

const atlas3i: BodyScene = {
  data: {
    id: 'atlas3i', name: '3I/ATLAS', type: 'comet', parent: 'sun', small: 'atlas3i', radius: UNIT,
    // Not measured: a 1.3 km body of 500 kg/m3, a common comet density.
    mass: 4.6e12, albedo: .04, rotationPeriod: 16.2, pole: ATLAS_POLE,
    // JPL Horizons, heliocentric ecliptic J2000, 3 December 2026. Renewed from the ephemeris pack on the day the voyage starts.
    orbit: { kind: 'linear', epoch: 2461378.0, pos: [-4.132771775015208e8, 2.047063580989819e9, -1.154726321273065e8],
      vel: [-5.124786790822182, 58.72847394544100, -3.649960612253967] } satisfies LinearState,
    appearance: { kind: 'terrestrial', seed: 31, landLow: [.035, .032, .030], landMid: [.05, .046, .042], landHigh: [.07, .065, .06], craters: .2, roughness: 2, variation: .3 },
  } satisfies BodyData,
  unit: UNIT, leaves: 2_400_000, pole: ATLAS_POLE,
  members: seconds => [{ at: ORIGIN, turn: atlasAttitude(seconds * ATLAS_CLOCK / 3600) }],
  path: () => ({ frame: 1, arc: true, stations: [
    // As the telescopes saw it: the tail away from the Sun and the thin anti-tail toward it, the whole dust cloud in view.
    { from: 0, to: 16, anchor: 1, toward: 0, ref: 0, bearing: [EARTH.bearing, EARTH.bearing], height: [EARTH.height, EARTH.height],
      distance: [km(1.5e6), km(1.25e6)], yaw: [0, 0], pitch: [0, 0] },
    // Rising above the orbit plane, the anti-tail opens into a broad sheet of large grains left behind along the path.
    { from: 34, to: 58, anchor: 1, toward: 0, ref: 0, bearing: [EARTH.bearing + 48, EARTH.bearing + 62], height: [38, 50],
      distance: [km(7.0e5), km(5.4e5)], yaw: [0, 0], pitch: [0, 0] },
    // The inner coma: three jets wobbling around the sunlit side.
    { from: 84, to: 112, anchor: 1, toward: 0, bearing: pair(INNER.coma.bearing), height: pair(INNER.coma.height), distance: [km(1600), km(1100)], yaw: [0, 0], pitch: [0, 0] },
    // The nucleus itself, a dark body inside its own dust.
    { from: 138, to: 172, anchor: 1, toward: 0, bearing: pair(INNER.body.bearing), height: pair(INNER.body.height), distance: [km(34), km(26)], yaw: [0, 0], pitch: [0, 0] },
  ], round: { period: 600, sweep: true, keys: [
    { at: 0, bearing: -80, height: 8, distance: km(26), yaw: 0, pitch: 0 },
    { at: 90, bearing: -40, height: 22, distance: km(60), yaw: 0, pitch: 0 },
    { at: 190, bearing: 6, height: 30, distance: km(420), yaw: 0, pitch: 0 },
    { at: 290, bearing: -20, height: 12, distance: km(2600), yaw: 0, pitch: 0 },
    { at: 390, bearing: -96, height: 18, distance: km(180), yaw: 0, pitch: 0 },
    { at: 490, bearing: -110, height: 4, distance: km(40), yaw: 0, pitch: 0 },
  ] } }),
};

export const REACH_V18_BATCH3_SCENES = { atlas3i } as const;
export const REACH_V18_BATCH3_INFO = {
  atlas3i: {
    name: '3I/ATLAS', kind: 'Interstellar comet | Visible light, brightened',
    distance: 'Over a billion miles, and leaving',
    description: 'The third visitor known to come from another star, found in July 2025. It passed the Sun once at 42 miles a second and will never return. Its gas is mostly carbon dioxide. Here it is as Hubble saw it in December 2025, with three wobbling jets, a dust tail and a thin anti-tail toward the Sun.',
    observed: 'Nucleus size, jets and their wobble, tail and anti-tail directions',
    reconstructed: 'Dust paths, modelled from its 2025 activity; depth of the jets',
    artistic: 'Shape and surface of the nucleus, and where the jets rise',
    scale: `To scale. Dust brightened ${ATLAS_DUST_GAIN} times near the nucleus; faint outer dust more, as in processed telescope images`, hold: 172,
    motion: ['Motion shown', 'Modelled; a 7.2-hour wobble in one minute'] as [string, string],
  },
};
/** Iapetus, then the visitor, then Halley's Comet, as in the accepted distance plan. */
export const v18Batch3Placements = [{ before: 'iapetus', ids: ['atlas3i'], after: 'halley' }] as const;

/**
 * A straight path through today's position and velocity, from the ephemeris pack. At 14 au and more the Sun bends the
 * path about 110 km in a day, under a ten-millionth of a radian as seen from Earth, so the voyage renews it on the day it starts.
 */
export function renewAtlasPath(orbit: LinearState, at: (jd: number) => Vector3 | undefined, jd: number): void {
  const epoch = Math.floor(jd), half = 60 / 86400, r = at(epoch), before = at(epoch - half), after = at(epoch + half);
  if (!r || !before || !after) return;
  const v = after.sub(before).divideScalar(120);
  Object.assign(orbit, { epoch, pos: r.toArray(), vel: v.toArray() });
}
