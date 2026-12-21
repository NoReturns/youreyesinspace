import { Quaternion, Vector3 } from 'three';
import epoch from '../../reach/ReachV18Batch3Ephemeris.json';

/**
 * The physical model of 3I/ATLAS on 12 December 2025 that the scene and both renderings share. Sources and the line
 * between measured, derived and reconstructed values: Screensaver development/v18-batch03/SCIENCE.md.
 *
 * Scene axes: y is the pole of the orbit, z points to the Sun as it stood on the epoch, laid into the orbit plane, and
 * x = y cross z. The scene turns these axes about the pole so that sunlight falls as it does today.
 */
export const ATLAS_CLOCK = 432;                  // real seconds in one scene second: the 7.2-hour wobble in a minute
export const ATLAS_RADIUS = 1.3;                 // km, effective radius for geometric albedo 0.04 (Hui et al. 2026)
export const ATLAS_SEMI_AXES = [1.96, 1.03, 1.12] as const;   // km, reconstructed, axis ratio 1.9, geometric mean 1.31
export const ATLAS_SPIN_HOURS = 16.2;            // pre-perihelion lightcurve period; not determined after perihelion
export const ATLAS_PRECESSION = { hours: 7.2, degrees: 20 } as const;   // Scarmato & Loeb 2026: wobble of the dominant jet

type Ecliptic = readonly number[];
const v3 = ([x, y, z]: Ecliptic) => new Vector3(x, y, z);
const pole = v3(epoch.epoch.orbitPole).normalize();
const sun = v3(epoch.epoch.toSun).addScaledVector(pole, -v3(epoch.epoch.toSun).dot(pole)).normalize();
const right = new Vector3().crossVectors(pole, sun);
/** An ecliptic direction in scene axes. */
export const atlasLocal = (d: Ecliptic) => { const v = v3(d); return new Vector3(v.dot(right), v.dot(pole), v.dot(sun)).normalize(); };
/** Direction from the comet to Earth on the epoch: the telescopes' point of view. */
export const ATLAS_TO_EARTH = atlasLocal(epoch.epoch.toEarth);
/** Direction of motion on the epoch. Large, old grains trail behind along -V. */
export const ATLAS_VELOCITY = atlasLocal(epoch.epoch.velocity);
/** The pole of the orbit in right ascension and declination, for the scene axes. */
export const ATLAS_POLE = (() => {
  const e = 23.43928 * Math.PI / 180, [x, y, z] = epoch.epoch.orbitPole;
  const q = new Vector3(x, y * Math.cos(e) - z * Math.sin(e), y * Math.sin(e) + z * Math.cos(e)).normalize();
  return { ra: (Math.atan2(q.y, q.x) * 180 / Math.PI + 360) % 360, dec: Math.asin(q.z) * 180 / Math.PI };
})();

/**
 * The three jets Hubble recorded from 30 November to 27 December 2025 (Scarmato & Loeb 2026): position angles 55, 290 and
 * 170 degrees, each wobbling about its mean direction. Only their directions across the sky are measured. Each is tilted
 * toward Earth, which on the epoch is also toward the Sun (phase angle 28 degrees), which leaves the position angle as
 * measured: 35 degrees, and 55 for jet 2, the least needed to keep its whole wobble at least 5 degrees on the sunlit side.
 * The weights, which say how much of the near-nucleus dust each carries, are reconstructed: jet 2 is the dominant one.
 */
const TILT: Record<string, number> = { jet1: 35, jet2: 55, jet3: 35 };
export interface AtlasJet { readonly mean: Vector3; readonly u: Vector3; readonly w: Vector3; readonly degrees: number; readonly hours: number;
  readonly phase: number; readonly weight: number; readonly width: number }
export const ATLAS_JETS: readonly AtlasJet[] = ([['jet1', 12.8, 2.911, .4, .22, 7], ['jet2', 20, 7.20, 2.1, .38, 9], ['jet3', 12.6, 4.299, 4.0, .22, 7]] as const)
  .map(([name, degrees, hours, phase, weight, width]) => {
    const sky = v3(epoch.epoch.jets[name]), toward = v3(epoch.epoch.toEarth);
    const tilt = TILT[name] * Math.PI / 180, mean = atlasLocal(sky.multiplyScalar(Math.cos(tilt)).addScaledVector(toward, Math.sin(tilt)).toArray());
    const u = new Vector3(0, 1, 0).cross(mean).normalize(), w = mean.clone().cross(u);
    return { mean, u, w, degrees, hours, phase, weight, width };
  });
/** Share of near-nucleus dust that leaves the whole sunlit side and not in a jet. Reconstructed. */
export const ATLAS_DIFFUSE = .18;

/** A jet's direction `hours` after the epoch. */
export function atlasJetAt(jet: AtlasJet, hours: number, out = new Vector3()): Vector3 {
  const a = jet.degrees * Math.PI / 180, t = 2 * Math.PI * hours / jet.hours + jet.phase;
  return out.copy(jet.mean).multiplyScalar(Math.cos(a)).addScaledVector(jet.u, Math.sin(a) * Math.cos(t)).addScaledVector(jet.w, Math.sin(a) * Math.sin(t));
}

/**
 * The nucleus turns once in 16.2 hours about its short axis, and that axis circles 20 degrees from the Sun line every
 * 7.2 hours. This reading of the wobble is the authors' interpretation; the nucleus spin after perihelion is not known.
 */
const Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1);
export function atlasAttitude(hours: number, out = new Quaternion()): Quaternion {
  const a = ATLAS_PRECESSION.degrees * Math.PI / 180, t = 2 * Math.PI * hours / ATLAS_PRECESSION.hours;
  const axis = new Vector3(Math.sin(a) * Math.cos(t), Math.sin(a) * Math.sin(t), Math.cos(a));
  const tilt = new Quaternion().setFromUnitVectors(Y, Z).premultiply(new Quaternion().setFromUnitVectors(Z, axis));
  return out.copy(tilt).multiply(new Quaternion().setFromAxisAngle(Y, 2 * Math.PI * hours / ATLAS_SPIN_HOURS + .8));
}

/** Dust leaving the nucleus now: kg/s, from 405 kg/s at perihelion falling as r^-2.5 outbound (Jewitt & Luu 2025; Hui et al. 2026). */
export const ATLAS_DUST_RATE = 405 * (epoch.epoch.sunAu / 1.352) ** -2.5;
/** Cross-section of grains released per second, km2/s, for an effective grain radius of 100 um and density 1000 kg/m3. */
export const ATLAS_AREA_RATE = ATLAS_DUST_RATE * 3 / (4 * 1000 * 100e-6) * 1e-6;
/**
 * Brightening of all dust and gas against the nucleus beside it, stated on the card. The camera keeps the Sun behind it,
 * where dust scatters least.
 */
export const ATLAS_DUST_GAIN = 24;
export const ATLAS_EPOCH = epoch.epoch;
