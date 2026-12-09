import { AU_KM, DAY_S, J2000_JD, OBLIQUITY_J2000 } from '../core/constants';
import { recalibratedLegKm, type ReachKmVector, type ReachNavigationPoint } from './ReachNavigation';

export const REACH_SOLAR_REFERENCE_JD_TDB = 2461378;

export type ReachSolarClassification = 'calibrated' | 'provisional' | 'compatibility';
interface SolarTrack {
  readonly centre: string | null;
  readonly startJdTdb: number;
  readonly stepSeconds: number;
  readonly count: number;
  /** Interleaved ICRF x, y, z in km and vx, vy, vz in km/s, IEEE 754 little endian. */
  readonly states: string;
}

export interface ReachSolarData {
  readonly version: number;
  readonly targets: Readonly<Record<string, {
    readonly classification: ReachSolarClassification;
    readonly trajectory: string;
    readonly track: SolarTrack | null;
  }>>;
}

const zero: ReachKmVector = [0, 0, 0];
const cosObliquity = Math.cos(OBLIQUITY_J2000);
const sinObliquity = Math.sin(OBLIQUITY_J2000);

/** TAI-UTC is fixed by IERS Bulletin C 72 over the packaged interval. */
export function reachUtcMsToJdTdb(utcMs: number): number {
  const ttSecondsSinceJ2000 = utcMs / 1000 + (2440587.5 - J2000_JD) * DAY_S + 69.184;
  const meanAnomaly = 6.239996 + 1.99096871e-7 * ttSecondsSinceJ2000;
  const tdbMinusTt = 0.001657 * Math.sin(meanAnomaly + 0.01671 * Math.sin(meanAnomaly));
  return J2000_JD + (ttSecondsSinceJ2000 + tdbMinusTt) / DAY_S;
}

function reachFrame([x, y, z]: ReachKmVector): ReachKmVector {
  return [x, z * cosObliquity - y * sinObliquity, -(y * cosObliquity + z * sinObliquity)];
}

function subtract(a: ReachKmVector, b: ReachKmVector): ReachKmVector {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function evaluate(track: SolarTrack, values: DataView, jd: number): ReachKmVector {
  const u = Math.min(track.count - 1, (jd - track.startJdTdb) * DAY_S / track.stepSeconds);
  const index = Math.min(track.count - 2, Math.floor(u));
  const t = u - index;
  const t2 = t * t;
  const t3 = t2 * t;
  const positionWeight = 3 * t2 - 2 * t3;
  const v0Weight = (t3 - 2 * t2 + t) * track.stepSeconds;
  const v1Weight = (t3 - t2) * track.stepSeconds;
  const axis = (component: number) => {
    const p0 = (index * 6 + component) * 8;
    const p1 = p0 + 48;
    const atStart = values.getFloat64(p0, true);
    return atStart + positionWeight * (values.getFloat64(p1, true) - atStart)
      + v0Weight * values.getFloat64(p0 + 24, true) + v1Weight * values.getFloat64(p1 + 24, true);
  };
  return [axis(0), axis(1), axis(2)];
}

export class ReachSolarEphemeris {
  private readonly decoded = new Map<string, DataView>();

  constructor(readonly data: ReachSolarData) {}

  has(id: string): boolean {
    return Object.hasOwn(this.data.targets, id);
  }

  /** Positions are returned only over the intersection of child, parent and Sun coverage. */
  point(id: string, jd: number): ReachNavigationPoint | undefined {
    const track = this.data.targets[id]?.track;
    if (!track) return;
    const local = this.icrf(id, jd);
    const sun = this.icrf('sun', jd);
    if (!local || !sun) return;
    if (track.centre === null) return { originKm: zero, offsetKm: reachFrame(subtract(local, sun)) };
    const centre = this.icrf(track.centre, jd);
    if (!centre) return;
    return { originKm: reachFrame(subtract(centre, sun)), offsetKm: reachFrame(local) };
  }

  /** Original source coordinates, with the track's recorded centre. */
  icrf(id: string, jd: number): ReachKmVector | undefined {
    const track = this.data.targets[id]?.track;
    if (!track || !Number.isFinite(jd) || jd < track.startJdTdb
      || jd > track.startJdTdb + track.stepSeconds * (track.count - 1) / DAY_S) return;
    let values = this.decoded.get(id);
    if (!values) {
      const binary = atob(track.states);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < bytes.length; i++) bytes[i] = binary.charCodeAt(i);
      if (bytes.byteLength !== track.count * 48) throw new Error(`Invalid solar ephemeris track for ${id}`);
      values = new DataView(bytes.buffer);
      this.decoded.set(id, values);
    }
    return evaluate(track, values, jd);
  }

  cardRows(id: string, jd: number): readonly (readonly [string, string])[] | undefined {
    if (!this.has(id)) return;
    const { trajectory, classification } = this.data.targets[id];
    const historical: readonly (readonly [string, string])[] = id === 'halley'
      ? [['Historical Earth approach', '0.42 AU (1986 apparition)']] : [];
    const body = this.point(id, jd);
    const earth = this.point('earth', jd);
    const sun = this.point('sun', jd);
    if (!body || !earth || !sun) {
      const fallback = this.data.targets[id].track ? 'Frozen reference epoch' : 'Provisional legacy waypoint';
      return [['Scientific range', 'Unavailable at present date'], ['Route waypoint', fallback], ...historical];
    }
    const range = (other: ReachNavigationPoint) => {
      const km = recalibratedLegKm(body, other);
      return km < AU_KM / 100 ? `${Math.round(km).toLocaleString('en-US')} km`
        : `${(km / AU_KM).toFixed(4)} AU`;
    };
    return [['Earth range (same epoch)', range(earth)], ['Sun range (same epoch)', range(sun)],
      ['Ephemeris', classification === 'provisional' ? trajectory : 'JPL Horizons'], ...historical];
  }
}
