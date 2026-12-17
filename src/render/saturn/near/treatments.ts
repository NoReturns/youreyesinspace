/**
 * REACH-V18-SATURN-RINGS-S2: the ring-plane traversal corridor and its three presentation treatments.
 *
 * Units: km and seconds unless a name says otherwise. Everything here is computed on the CPU in double precision and
 * handed to the shaders as uniforms. Nothing in production imports this module.
 *
 * Provenance (see development/v18-saturn-rings/S2-SCIENCE.md):
 *  - corridor radius, its optical depth and Keplerian rate: derived from the S1 profile (profile.ts);
 *  - A-ring particle sizes 0.3-10 m, power-law index about 2.8-3: measured range (Cassini occultations, Voyager radio);
 *  - local vertical thickness 10-20 m: measured/derived range; self-gravity wake wavelength about 60 m: derived
 *    (4 pi^2 G Sigma / Omega^2 with Sigma about 40 g/cm^2);
 *  - treatments B and C enlarge thickness, particle sizes and wake scale for visibility: illustrative.
 */
import { keplerOmega, opticalDepth } from '../profile';

/** The traversal corridor: a point of the A ring between the Janus 4:3 and 5:4 density waves. */
export const CORRIDOR = {
  /** Radius of the corridor anchor (km). */
  r0: 128_500,
  /** The anchor co-orbits at the Keplerian rate of r0; its azimuth at t = 0 is chosen so the Sun lies 50 degrees prograde of
   *  the outward radial direction (Saturn ahead of the camera is gibbous, the particles show terminators). */
  sunOffset: 50 * Math.PI / 180,
} as const;
export const CORRIDOR_OMEGA = keplerOmega(CORRIDOR.r0);
export const CORRIDOR_TAU = opticalDepth(CORRIDOR.r0);

export type TreatmentId = 'a' | 'b' | 'c';
export interface Treatment {
  id: TreatmentId;
  name: string;
  /** Vertical thickness of the particle layer (km). */
  thickness: number;
  /** Smallest and largest particle radius drawn individually (km), the differential power-law index q (dN/da ~ a^-q), and the
   *  radius the distribution extends down to (km): the material below aMin always stays in the unresolved haze. */
  aMin: number; aMax: number; q: number; aFine: number;
  /** Self-gravity wake wavelength (km) and its density contrast (0-1). */
  wake: number; wakeContrast: number;
  /** Amplitude of the illustrative intermediate clumping octaves between the S1 swarm scale and the wakes. */
  clumping: number;
  /** Camera speed through the layer (km/s), glide angle to the ring plane (rad) and clearance radius from particle surfaces (km). */
  speed: number; glide: number; clearance: number;
  /** Acceleration of local orbital dynamics (shear, epicycles, vertical oscillation, wake renewal) over real time. */
  dynamics: number;
  /** Particle tumbling of the smallest drawn particles, in units of the (accelerated) orbital frequency. Larger particles tumble
   *  more slowly (rate ~ 1/a, near-equipartition), down to about the orbital rate for the largest (Stage 03D-R1). */
  spin: number;
  /** Short statement for the card. */
  disclosure: string;
}

export const TREATMENTS: Record<TreatmentId, Treatment> = {
  a: {
    id: 'a', name: 'A · restrained', thickness: 0.015, aMin: 0.0003, aMax: 0.0096, q: 2.9, aFine: 0.00001, wake: 0.06, wakeContrast: 0.75,
    clumping: 0.08, speed: 0.003, glide: 5 * Math.PI / 180, clearance: 0.0015, dynamics: 60, spin: 2,
    disclosure: 'Particles 0.3–10 m and a 15 m thick layer, as measured; local motion 60× faster.',
  },
  b: {
    id: 'b', name: 'B · enhanced', thickness: 0.05, aMin: 0.0005, aMax: 0.016, q: 2.8, aFine: 0.00005, wake: 0.2, wakeContrast: 0.7,
    clumping: 0.12, speed: 0.007, glide: 7 * Math.PI / 180, clearance: 0.003, dynamics: 60, spin: 3,
    disclosure: 'Particles enlarged 1.6× and the layer thickened 3.3× (50 m) for separation; local motion 60× faster.',
  },
  c: {
    id: 'c', name: 'C · immersive cinematic', thickness: 0.16, aMin: 0.0009, aMax: 0.0288, q: 2.6, aFine: 0.000003, wake: 0.64, wakeContrast: 0.65,
    clumping: 0.16, speed: 0.014, glide: 12 * Math.PI / 180, clearance: 0.006, dynamics: 60, spin: 4,
    disclosure: 'Fragments enlarged 3× (to 29 m), more large ones, and the layer thickened 11× (160 m); local motion 60× faster.',
  },
};

/** Level-of-detail reference: radians per pixel of a 1080-pixel-high view at 50 degrees (fixed, so LOD does not depend on window size). */
export const THETA_REF = 2 * Math.tan(25 * Math.PI / 180) / 1080;
/** A particle is drawn individually once it spans this many pixels (L2), and as a mesh once it spans this many (L3). */
export const RESOLVE_PX = 5;
export const MESH_PX = 44;
/** Expected particles per occupied cell and slots per cell. */
const PER_CELL = 8, SLOTS = 16;

export interface Bin {
  aLo: number; aHi: number;
  /** Share of the layer's optical depth carried by this bin. */
  share: number;
  /** Mean of a^2 within the bin (km^2). */
  meanA2: number;
  /** Number density at the reference optical depth (per km^3). */
  density: number;
  /** Horizontal cell edge (km), number of cell layers across the slab (1 = cells span the whole thickness) and their height. */
  cell: number; layers: number; cellHeight: number;
  /** Slot occupancy at the reference optical depth. */
  occupancy: number;
  /** Distance (km) within which the bin is drawn individually (L2) and as meshes (L3). */
  resolve: number; mesh: number;
}

/** Number of slots per cell (shared by the shaders). */
export const SLOTS_PER_CELL = SLOTS;

function powerMoment(lo: number, hi: number, q: number, k: number): number {
  // Integral of a^(k - q) da from lo to hi.
  const e = k - q + 1;
  return Math.abs(e) < 1e-9 ? Math.log(hi / lo) : (hi ** e - lo ** e) / e;
}

/** Share of the optical depth in material smaller than aMin (never drawn individually). */
export const fineShare = (t: Treatment) => powerMoment(t.aFine, t.aMin, t.q, 2) / powerMoment(t.aFine, t.aMax, t.q, 2);

/**
 * Mean projected area of the drawn particle shapes over the equal-volume sphere's (Stage 03D, SAT-04). By Cauchy's formula a
 * convex body's mean projected area over random orientations is a quarter of its surface area; for the triaxial shapes of
 * particleAt (axes 1 : U(0.68, 0.95) : U(0.46, 0.76), equal volume) the mean is 1.0415 (Monte Carlo, Thomsen's area formula).
 * Slots are filled that much less often and each particle is lit that much more, so transmission matches the unresolved layer
 * it replaces while radiance (area times brightness) is unchanged. The particle grid and identities are unchanged.
 */
export const SHAPE_AREA = 1.0415;

/** Size bins (factor 2 in radius) of a treatment, at optical depth tau. Deterministic in the treatment alone. */
export function binsFor(t: Treatment, tau = CORRIDOR_TAU): Bin[] {
  const bins: Bin[] = [];
  const total = powerMoment(t.aFine, t.aMax, t.q, 2);
  for (let lo = t.aMin; lo < t.aMax * 0.999; lo *= 2) {
    const hi = Math.min(lo * 2, t.aMax);
    const share = powerMoment(lo, hi, t.q, 2) / total;
    const meanA2 = powerMoment(lo, hi, t.q, 2) / powerMoment(lo, hi, t.q, 0);
    const density = tau * share / (t.thickness * Math.PI * meanA2);
    // Cells span the whole thickness unless that would make them much narrower than tall; then the slab is cut into layers.
    const cube = Math.cbrt(PER_CELL / density);
    const layers = cube < t.thickness / 2 ? Math.max(1, Math.round(t.thickness / cube)) : 1;
    const cellHeight = t.thickness / layers;
    const cell = Math.sqrt(PER_CELL / (density * cellHeight));
    const occupancy = Math.min(1, density * cell * cell * cellHeight / SLOTS / SHAPE_AREA);
    const mid = Math.sqrt(lo * hi);
    bins.push({ aLo: lo, aHi: hi, share, meanA2, density, cell, layers, cellHeight, occupancy,
      resolve: 2 * mid / (RESOLVE_PX * THETA_REF), mesh: 2 * mid / (MESH_PX * THETA_REF) });
  }
  return bins;
}

/** Cells to draw around the camera for one bin, given a draw distance: half-extents in cells (x, y) and layers drawn. */
export function blockFor(bin: Bin, distance: number): [number, number, number] {
  const r = Math.ceil(distance / bin.cell) + 1;
  const layers = bin.layers === 1 ? 1 : Math.min(bin.layers, 2 * Math.ceil(distance / bin.cellHeight) + 1);
  return [r, r, layers];
}
/** Instances of a block. */
export const blockInstances = (b: [number, number, number]) => (2 * b[0] + 1) * (2 * b[1] + 1) * b[2] * SLOTS;

/**
 * Particles follow the wake generations on this many renewal periods of the unresolved layer, with eased weights
 * (Stage 03D-R1, SAT-02): the same contrast, gathered and released at about the layer's random-velocity scale instead of
 * looping around each guiding centre every renewal.
 */
export const PULL_PERIODS = 3;

/** Wake renewal period (s): the pattern is advected by the (accelerated) shear until it has turned by 0.35 rad, then renewed. */
export function wakePeriod(t: Treatment): number { return 0.35 / (1.5 * CORRIDOR_OMEGA * t.dynamics); }
