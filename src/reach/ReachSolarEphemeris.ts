import { AU_KM, DAY_S, J2000_JD, OBLIQUITY_J2000 } from '../core/constants';
import { recalibratedLegKm, type ReachKmVector, type ReachNavigationPoint } from './ReachNavigation';
import type { ReachKernelEphemeris } from './ReachKernelEphemeris';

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

// Stage 4F used the December 2026 UTC offset for its reference experiment.
export const REACH_LAST_CONFIRMED_UTC_MS = Date.UTC(2027, 5, 28);
const leapOffsets = [
  [Date.UTC(1999, 0, 1), 32], [Date.UTC(2006, 0, 1), 33], [Date.UTC(2009, 0, 1), 34],
  [Date.UTC(2012, 6, 1), 35], [Date.UTC(2015, 6, 1), 36], [Date.UTC(2017, 0, 1), 37],
] as const;
export function reachUtcMsToJdTdb(utcMs: number, historicalOffsets = false): number {
  const taiMinusUtc = historicalOffsets ? (leapOffsets.findLast(([since]) => utcMs >= since)?.[1] ?? 32) : 37;
  const ttSecondsSinceJ2000 = utcMs / 1000 + (2440587.5 - J2000_JD) * DAY_S + 32.184 + taiMinusUtc;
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

  constructor(readonly data: ReachSolarData, readonly kernel?: ReachKernelEphemeris) {}

  has(id: string): boolean {
    return Object.hasOwn(this.data.targets, id);
  }

  /** Positions are returned only over the intersection of child, parent and Sun coverage. */
  point(id: string, jd: number): ReachNavigationPoint | undefined {
    if (this.kernel?.source(id)) {
      const centreId = this.data.targets[id].track?.centre;
      const origin = this.kernel.position(centreId ?? id, 'sun', jd);
      if (!origin) return;
      if (!centreId) return { originKm: zero, offsetKm: reachFrame(origin) };
      const local = this.kernel.position(id, centreId, jd);
      return local && { originKm: reachFrame(origin), offsetKm: reachFrame(local) };
    }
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

  cardRows(id: string, jd: number, utcMs?: number): readonly (readonly [string, string])[] | undefined {
    if (!this.has(id)) return;
    if (this.kernel) return this.longCoverageCardRows(id, jd, utcMs);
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

  private longCoverageCardRows(id: string, jd: number, utcMs?: number): readonly (readonly [string, string])[] {
    const { classification, trajectory, track } = this.data.targets[id];
    const earth = this.point('earth', jd);
    const body = this.point(id, jd);
    const sun = this.point('sun', jd);
    const historical: [string, string][] = id === 'halley' ? [['1986 Earth approach', '0.42 AU']] : [];
    if (id === 'parker') return [['Present-day range', 'Unavailable'],
      ['Earth range, 2026-09-24 TDB', '0.786 AU (reconstruction)'], ['Source', 'NASA SPDF'],
      ['Voyage', 'Compatibility waypoint']];
    if (!body || !earth || !sun) {
      if (!track) return [['Present-day range', 'Unavailable'], ['Voyage', 'Compatibility waypoint'], ...historical];
      if (classification === 'provisional' && jd > track.startJdTdb + track.stepSeconds * (track.count - 1) / DAY_S) {
        const last = track.startJdTdb + track.stepSeconds * (track.count - 1) / DAY_S;
        const date = new Date((last - 2440587.5) * DAY_S * 1000).toISOString().slice(0, 10);
        const lastBody = this.point(id, last);
        const lastEarth = this.point('earth', last);
        if (lastBody && lastEarth) return [['Present-day range', 'Unavailable'],
          [`Archived Earth range (${date} TDB)`, this.cardRange(lastBody, lastEarth, 2)],
          ['Trajectory', trajectory], ...historical];
      }
      return [['Present-day range', 'Unavailable for this date'], ...historical];
    }
    const precision = classification === 'provisional' ? 2 : 3;
    const epoch = utcMs === undefined || !Number.isFinite(utcMs)
      ? 'Selected epoch' : new Date(utcMs).toISOString().slice(0, 10) + ' UTC';
    const ranges: [string, string][] = [];
    if (id !== 'earth') ranges.push(['Earth range', this.cardRange(body, earth, precision)]);
    if (id !== 'sun') ranges.push(['Sun range', this.cardRange(body, sun, precision)]);
    return [...ranges,
      ['Epoch', epoch + (utcMs !== undefined && utcMs >= REACH_LAST_CONFIRMED_UTC_MS ? ' (leap offset estimated)' : '')],
      ['Source', this.kernel?.source(id) ?? (classification === 'provisional' ? trajectory : 'JPL Horizons')], ...historical];
  }

  private cardRange(body: ReachNavigationPoint, centre: ReachNavigationPoint, precision: number): string {
    const km = recalibratedLegKm(body, centre);
    const asAu = km >= AU_KM / 100;
    const value = asAu ? km / AU_KM : km;
    return `${value.toLocaleString('en-US', { maximumSignificantDigits: precision })} ${asAu ? 'AU' : 'km'}`;
  }
}
