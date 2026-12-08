import { raDecToScene } from '../math/frames';
import { reachCosmologicalDistances } from './ReachCosmology';
import { convertReachDistance, type ReachDistance } from './ReachDistanceUnits';

type Provenance = Readonly<{
  reference: string;
  measuredFor: string;
  epoch?: string;
}>;

type MeasuredDistance = Readonly<{
  kind: 'measured-distance';
  method: 'parallax' | 'maser' | 'eclipsing-binary' | 'standard-candle' | 'ranging' | 'other';
  frame: 'geocentric' | 'heliocentric' | 'barycentric';
  association: 'direct' | 'proxy';
  distance: ReachDistance;
  measurementInterval?: Readonly<{ lower: ReachDistance; upper: ReachDistance }>;
  provenance: Provenance;
}>;

type ObservedRedshift = Readonly<{
  kind: 'observed-redshift';
  method: 'spectroscopic' | 'photometric' | 'survey-fit';
  frame: 'heliocentric' | 'cmb' | 'as-published';
  association: 'direct' | 'proxy';
  redshift: number;
  uncertainty?: number;
  /** Velocity scale for radial sensitivity, separate from formal spectroscopic error. */
  peculiarVelocityKmS?: number;
  provenance: Provenance;
}>;

export type ReachDistanceObservation = MeasuredDistance | ObservedRedshift;

type Component = Readonly<{
  subject: string;
  sightline: Readonly<{
    raDeg: number;
    decDeg: number;
    frame?: 'icrs';
    epoch?: 'J2000';
    kind?: 'foreground-centre' | 'representative-centre' | 'observed-image' | 'lens-model';
    reference?: string;
    properMotion?: Readonly<{
      raCosDecMasYr: number;
      decMasYr: number;
      sourceJulianYear: number;
      reference: string;
    }>;
  }>;
  observation: ReachDistanceObservation;
}>;

type StructureSize = Readonly<{
  subject: string;
  provenance: Provenance;
}> & (Readonly<{
  kind: 'physical-extent' | 'projected-separation';
  distance: ReachDistance;
}> | Readonly<{
  kind: 'radial-range';
  convention: 'measured-local' | 'present-epoch-comoving';
  near: ReachDistance;
  far: ReachDistance;
}>);

/** Presentation state belongs to the encounter renderer and is not part of this record. */
export type ReachAstronomicalDistance = Readonly<{ destinationId: string }> & (
  Readonly<{ kind: 'single'; target: Component }>
  | Readonly<{ kind: 'lensed'; lens: Component; source: Component; navigationPlane: 'lens' | 'source';
    additionalDeflectors?: readonly Component[]; placementNote?: string }>
  | Readonly<{ kind: 'extended'; waypoint: Component; dimensions: readonly StructureSize[];
    placementNote?: string; associatedObjects?: readonly string[] }>
);

export function resolveReachDistance(observation: ReachDistanceObservation) {
  if (observation.kind === 'observed-redshift') {
    if (observation.uncertainty !== undefined
      && (!Number.isFinite(observation.uncertainty) || observation.uncertainty < 0))
      throw new RangeError('Redshift uncertainty must be finite and nonnegative');
    const velocity = observation.peculiarVelocityKmS;
    if (velocity !== undefined && (!Number.isFinite(velocity) || velocity <= 0))
      throw new RangeError('Peculiar-velocity sensitivity must be finite and positive');
    const quantities = reachCosmologicalDistances(observation.redshift);
    return { observation, navigation: quantities.comoving, quantities } as const;
  }
  const distance = convertReachDistance(observation.distance, 'km');
  if (observation.measurementInterval) {
    const lower = convertReachDistance(observation.measurementInterval.lower, 'km').value;
    const upper = convertReachDistance(observation.measurementInterval.upper, 'km').value;
    if (lower > distance.value || upper < distance.value)
      throw new RangeError('Measurement interval must contain the measured distance');
  }
  return { observation, navigation: { ...distance, convention: 'measured-local' } } as const;
}

export function reachNavigationAnchor(record: ReachAstronomicalDistance) {
  const component = record.kind === 'lensed' ? record[record.navigationPlane]
    : record.kind === 'extended' ? record.waypoint : record.target;
  if (component.sightline.kind === 'observed-image')
    throw new RangeError('A lensed image sightline cannot be a physical navigation waypoint');
  const { raDeg, decDeg } = component.sightline;
  if (!Number.isFinite(raDeg) || raDeg < 0 || raDeg >= 360
    || !Number.isFinite(decDeg) || Math.abs(decDeg) > 90) throw new RangeError('Invalid ICRF sightline');
  const distance = resolveReachDistance(component.observation);
  const radiusKm = convertReachDistance(distance.navigation, 'km').value;
  const direction = raDecToScene(raDeg, decDeg);
  const motion = component.sightline.properMotion;
  if (motion) {
    const { raCosDecMasYr, decMasYr, sourceJulianYear } = motion;
    if (![raCosDecMasYr, decMasYr, sourceJulianYear].every(Number.isFinite))
      throw new RangeError('Invalid fixed sightline proper motion');
    // Resolve once at the accepted shadow-epoch JD. Playback never propagates this anchor.
    const frozenYear = 2000 + (2461378 - 2451545) / 365.25;
    const radiansPerMas = Math.PI / 648_000_000;
    const scale = (frozenYear - sourceJulianYear) * radiansPerMas;
    const east = raDecToScene((raDeg + 90) % 360, 0);
    const north = decDeg <= 0 ? raDecToScene(raDeg, decDeg + 90)
      : raDecToScene((raDeg + 180) % 360, 90 - decDeg);
    direction.addScaledVector(east, raCosDecMasYr * scale)
      .addScaledVector(north, decMasYr * scale).normalize();
  }
  return {
    destinationId: record.destinationId,
    subject: component.subject,
    distance,
    position: {
      // Same axis orientation as the scene, with the observational origin kept explicit.
      frame: 'icrf-to-j2000-ecliptic-y-up',
      origin: component.observation.kind === 'measured-distance' ? component.observation.frame : 'geocentric',
      unit: 'km',
      x: direction.x * radiusKm,
      y: direction.y * radiusKm,
      z: direction.z * radiusKm,
    },
  } as const;
}
