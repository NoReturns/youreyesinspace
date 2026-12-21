import type { IrregularShapeId } from '../render/irregular/shapes';
import type { SmallBodyId } from '../render/smallbody/skins';

export type BodyType = 'star' | 'planet' | 'dwarf' | 'moon' | 'asteroid' | 'comet' | 'barycenter' | 'spacecraft' | 'blackhole' | 'pulsar';

/**
 * JPL "approximate elements" style: mean elements at J2000 + secular rates per Julian century.
 * Units: a in AU, angles in degrees. Frame: ecliptic J2000.
 */
export interface JplElements {
  kind: 'jpl';
  a: number; e: number; i: number; L: number; lonPeri: number; node: number;
  da: number; de: number; di: number; dL: number; dLonPeri: number; dNode: number;
}

/**
 * Classic Keplerian set at a given epoch with a fixed period.
 * Units: a in km, angles in degrees, epoch as Julian Date, period in days.
 * frame: which plane i/node are measured against.
 */
export interface SimpleElements {
  kind: 'simple';
  a: number; e: number; i: number; node: number; argPeri: number; M0: number;
  epoch: number; period: number;
  frame: 'ecliptic' | 'parentEquator' | 'laplace';
  /** Optional nodal precession (deg/day) for a bit of realism on inner moons */
  nodeRate?: number;
  /** Optional apsidal precession (deg/day) */
  periRate?: number;
}

/**
 * Straight-line (unbound) trajectory: heliocentric state vector at an epoch, ecliptic J2000
 * math frame (x → equinox, z → ecliptic north). Used for the interstellar probes, whose
 * motion is asymptotically linear far from the Sun.
 */
export interface LinearState {
  kind: 'linear';
  epoch: number;        // JD
  pos: [number, number, number]; // km
  vel: [number, number, number]; // km/s
}

/** Fixed to the parent's surface (rovers, landers). Longitude east-positive, degrees. */
export interface SurfaceFix {
  kind: 'surface';
  lat: number;
  lon: number;
  /** altitude above the mean radius, km */
  alt?: number;
}

/** Sun–parent Lagrange point (L1 toward the star, L2 away from it) */
export interface LagrangeFix {
  kind: 'lagrange';
  point: 'L1' | 'L2';
  /** distance from the parent, km */
  distance: number;
  /**
   * Real orbit around the point: position from the parent's centre, km, as a Fourier series in the rotating frame
   * (x away from the star, y along the parent's motion, z ecliptic north). Each row is [x, y, z], in the order
   * constant, cos, sin, cos 2, sin 2. Replaces `distance` as the position.
   */
  halo?: { epoch: number; period: number; terms: readonly (readonly [number, number, number])[] };
}

/**
 * Mission trajectory (planner-launched vehicles): the position is produced by an external
 * evaluator (piecewise conics, warp legs, parking orbits). `evaluate` writes the absolute position
 * (km, current system frame) and velocity (km/s) and returns false when the vehicle cannot be
 * represented in the current frame (it is in another star system).
 */
export interface TrajectoryOrbit {
  kind: 'trajectory';
  evaluate: (jd: number, outPos: Vector3Like, outVel: Vector3Like) => boolean;
}

/** minimal mutable vector (three.js Vector3 satisfies it) */
export interface Vector3Like { x: number; y: number; z: number; set(x: number, y: number, z: number): unknown }

export type OrbitElements = JplElements | SimpleElements | LinearState | SurfaceFix | LagrangeFix | TrajectoryOrbit;

export interface PoleRaDec { ra: number; dec: number }

export type Appearance =
  | {
      kind: 'terrestrial';
      seed: number;
      /** Base palettes as [r,g,b] 0..1 */
      ocean?: [number, number, number];
      landLow: [number, number, number];
      landHigh: [number, number, number];
      landMid?: [number, number, number];
      ice?: [number, number, number];
      /** 0..1, sea-level threshold in noise space. undefined => no ocean */
      seaLevel?: number;
      /** ice cap extent 0..1 (0 none) */
      iceCaps?: number;
      /** crater density 0..1 */
      craters?: number;
      /** overall roughness scale */
      roughness?: number;
      /** night-side emissive lights (cities) */
      cityLights?: boolean;
      /** volcanic glow (Io) */
      volcanic?: boolean;
      /** large-scale colour variation strength */
      variation?: number;
      /** One even tone (landMid) with no relief or generated detail: for bodies with no surface map at all */
      plain?: boolean;
    }
  | {
      kind: 'gas';
      seed: number;
      /** Locally packaged north-up cylindrical color map; procedural bands remain the fallback. */
      cylindricalMap?: string;
      bands: Array<[number, number, number]>;
      bandFreq: number;
      turbulence: number;
      /** Great-red-spot style storm: [lat deg, lon deg, size, r,g,b] */
      storm?: [number, number, number, number, number, number];
      hazeColor?: [number, number, number];
      /**
       * A hazy ice giant: faint bands in `bands` (dark, light), with a paler pole and thin bright clouds, each 0..1.
       * Colours are used as given, without the contrast applied to the other procedural gas planets.
       */
      iceGiant?: { pole: number; clouds: number };
    }
  | {
      kind: 'star';
      temperature: number; // K
      seed: number;
    }
  | {
      kind: 'spacecraft';
      /** glTF/GLB model URL (public domain NASA 3D Resources); scaled so its bounding radius = body.radius */
      model: string;
      seed: number;
      /** model is a stand-in for a different vehicle (no free model available) */
      representative?: boolean;
      /** built from primitives instead of a model file (fictional ships); `model` is ignored */
      procedural?: 'saucer' | 'freighter' | 'xwing' | 'corvette' | 'capsule' | 'rocket';
      /** engine glow tint for procedural ships (linear RGB) */
      glow?: [number, number, number];
    }
  | {
      /** Nothing drawn: an invisible marker body (centre of mass of a binary) */
      kind: 'none';
      seed: number;
    }
  | {
      /**
       * Black hole: `radius` of the body is the Schwarzschild radius. Rendered entirely by the
       * gravitational-lensing post-process (geodesic ray tracing + accretion disk); the disk
       * normal is the body's pole.
       */
      kind: 'blackhole';
      seed: number;
      /** accretion disk, radii in Schwarzschild radii (0 brightness = dormant, no disk) */
      disk: { inner: number; outer: number; temperature: number; brightness: number };
      /** absolute magnitude of the disk glow for the distant point sprite */
      diskAbsMag: number;
    }
  | {
      /**
       * Pulsar / neutron star: a ~10 km star with two radio/X-ray beams along a magnetic axis
       * that is tilted from the spin axis (`pole`); the body's `rotationPeriod` is the pulse period.
       */
      kind: 'pulsar';
      seed: number;
      /** angle between magnetic and spin axis (deg) */
      magneticTilt: number;
      /** half opening angle of each beam cone (deg) */
      beamHalfAngle: number;
      /** beam length in body radii */
      beamLength: number;
      /** beam tint (linear RGB) */
      beamColor: [number, number, number];
      /** no radio beams drawn (radio-quiet companion, magnetar in quiescence …) */
      quiet?: boolean;
    };

export interface Atmosphere {
  color: [number, number, number];
  /** Scale height as fraction of radius (visual) */
  height: number;
  /** 0..2 visual density multiplier */
  density: number;
  /** night-side glow (aurora-ish) */
  sunsetColor?: [number, number, number];
  /** The cloud deck hides the ground, so the drawn air starts at the cloud tops */
  aboveClouds?: boolean;
  /** Brightness of the drawn air, where it should differ from `density` (default 1); 0 draws no air beyond the disc */
  glow?: number;
  /** How quickly the air thins across the shell (default 3.5) */
  falloff?: number;
  /** Extra brightness when the Sun is behind the air (default 0.6) */
  forward?: number;
  /** A separate thin haze layer; altitude and half thickness are fractions of the shell */
  detached?: { altitude: number; thickness: number; color: [number, number, number] };
}

export interface Clouds {
  seed: number;
  color: [number, number, number];
  coverage: number; // 0..1
  /** altitude as fraction of radius */
  height: number;
  /** relative rotation speed vs planet (1 = locked) */
  speed: number;
  opacity: number;
  /** Brightening toward the sunlit edge (default 0.25) */
  limb?: number;
}

export interface Rings {
  inner: number; // km
  outer: number; // km
  color: [number, number, number];
  opacity: number;
  seed: number;
  /** Named gaps as [radiusKm, widthKm] */
  gaps?: Array<[number, number]>;
}

export interface BodyData {
  /** Authored solid geometry. Without it the body is drawn as a spheroid. */
  shape?: IrregularShapeId;
  /** Solid geometry prepared beforehand and read from a file on the way to the body. */
  small?: SmallBodyId;
  id: string;
  name: string;
  type: BodyType;
  parent?: string;
  radius: number; // km (mean)
  /** Equatorial flattening (Re-Rp)/Re */
  flattening?: number;
  mass: number; // kg
  albedo?: number;
  /** Sidereal rotation period in hours; negative = retrograde; 'sync' = tidally locked */
  rotationPeriod?: number | 'sync';
  /** Rotation phase at J2000 (deg) */
  primeMeridian?: number;
  /** North pole direction (ICRF RA/Dec, degrees). If undefined for moons => orbit normal */
  pole?: PoleRaDec;
  /** Alternative to pole: obliquity to own orbit (deg) */
  tilt?: number;
  orbit?: OrbitElements;
  appearance: Appearance;
  atmosphere?: Atmosphere;
  clouds?: Clouds;
  rings?: Rings;
  /** Surface temperature (K) if known; otherwise computed */
  temperature?: number;
  description?: string;
  discovered?: string;
  /** Extra "Space Engine style" facts */
  facts?: Record<string, string>;
}
