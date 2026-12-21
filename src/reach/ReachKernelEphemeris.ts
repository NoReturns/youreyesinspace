import { DAY_S, J2000_JD } from '../core/constants';
import type { ReachKmVector } from './ReachNavigation';
import { REACH_V18_BATCH2 } from './ReachV18Batch2Flag';
import { REACH_V18_BATCH3 } from './ReachV18Batch3Flag';

const bodies: Readonly<Record<string, number>> = {
  sun: 10, mercury: 199, venus: 299, earth: 399, moon: 301,
  mars: 499, phobos: 401, deimos: 402,
  jupiter: 599, io: 501, europa: 502, ganymede: 503, callisto: 504,
  saturn: 699, mimas: 601, enceladus: 602, tethys: 603, dione: 604, rhea: 605, titan: 606, iapetus: 608,
  uranus: 799, ariel: 701, umbriel: 702, titania: 703, oberon: 704, miranda: 705,
  neptune: 899, triton: 801, pluto: 999, charon: 901,
  vesta: 20000004, ceres: 20000001, halley: 1000036, 'comet-67p': 1000012,
  haumea: 20136108, makemake: 20136472, arrokoth: 20486958, eris: 20136199,
  ...(REACH_V18_BATCH2 ? { hyperion: 607, didymos: 20065803, chariklo: 20010199 } : {}),
  ...(REACH_V18_BATCH3 ? { atlas3i: 1004083 } : {}),
};

interface KernelTrack {
  centre: number;
  first: number;
  step: number;
  count: number;
  terms: number;
  offset: number;
  source: string;
}

interface KernelIndex {
  schema: number;
  start: number;
  end: number;
  bytes: number;
  sha256: string;
  tracks: Readonly<Record<string, KernelTrack>>;
}

/** Local, geometric J2000 position coefficients from NAIF SPK Type 2 or 3. */
export class ReachKernelEphemeris {
  private readonly data: DataView;
  readonly revision: string;

  private constructor(private readonly index: KernelIndex, bytes: ArrayBuffer, revision: string) {
    this.data = new DataView(bytes);
    this.revision = revision;
  }

  static async open(index: KernelIndex, bytes: ArrayBuffer): Promise<ReachKernelEphemeris> {
    if (index.schema !== 1 || index.bytes !== bytes.byteLength
      || !Number.isFinite(index.start) || !Number.isFinite(index.end)
      || index.start >= index.end || !/^[a-f0-9]{64}$/.test(index.sha256)) {
      throw new Error('Invalid Reach kernel index');
    }
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    const hash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
    if (hash !== index.sha256) throw new Error('Reach kernel integrity check failed');
    let nextOffset = 0;
    const tracks = Object.values(index.tracks).sort((a, b) => a.offset - b.offset);
    for (const track of tracks) {
      if (!Number.isSafeInteger(track.centre) || !Number.isFinite(track.first) || track.first > index.start
        || !Number.isFinite(track.step) || track.step <= 0 || !Number.isSafeInteger(track.count) || track.count < 1
        || track.first + track.step * track.count < index.end - 1e-6
        || !Number.isSafeInteger(track.terms) || track.terms < 1 || track.terms > 128
        || track.offset !== nextOffset) throw new Error('Invalid Reach kernel track');
      nextOffset += track.count * track.terms * 24;
    }
    if (nextOffset !== bytes.byteLength || Object.values(bodies).some(id => !index.tracks[id])) {
      throw new Error('Incomplete Reach kernel');
    }
    for (const target of Object.keys(index.tracks)) {
      const visited = new Set<number>();
      for (let id = Number(target); id !== 0; id = index.tracks[id].centre) {
        if (!Object.hasOwn(index.tracks, id) || visited.has(id)) throw new Error('Invalid Reach kernel centre chain');
        visited.add(id);
      }
    }
    // Include frame/coverage metadata in the persistent data identity.
    const metadata = new TextEncoder().encode(JSON.stringify(index));
    const encodedRevision = new Uint8Array(await crypto.subtle.digest('SHA-256', metadata));
    const revision = Array.from(encodedRevision, byte => byte.toString(16).padStart(2, '0')).join('');
    return new ReachKernelEphemeris(index, bytes, revision);
  }

  static async load(baseUrl: string): Promise<ReachKernelEphemeris> {
    const read = async (file: string) => {
      const response = await fetch(`${baseUrl}reach-kernel/${file}`);
      if (!response.ok) throw new Error(`Reach kernel ${file} HTTP ${response.status}`);
      return response;
    };
    const [index, bytes] = await Promise.all([
      read('index.json').then(response => response.json()),
      read('positions.bin').then(response => response.arrayBuffer()),
    ]);
    return ReachKernelEphemeris.open(index, bytes);
  }

  source(id: string): string | undefined {
    return this.index.tracks[bodies[id]]?.source;
  }

  /** Work in the target/centre shared ancestor frame to retain short-range precision. */
  position(id: string, centre: string | null, jd: number): ReachKmVector | undefined {
    const time = (jd - J2000_JD) * DAY_S;
    const target = bodies[id];
    const reference = centre === null ? 0 : bodies[centre];
    if (!target || reference === undefined || !Number.isFinite(time)
      || time < this.index.start || time > this.index.end) return;
    const deltas = new Map<number, ReachKmVector>();
    let position: ReachKmVector = [0, 0, 0];
    for (let next = target; ; next = this.index.tracks[next].centre) {
      deltas.set(next, position);
      if (next === 0) break;
      const local = this.evaluate(this.index.tracks[next], time);
      position = [position[0] + local[0], position[1] + local[1], position[2] + local[2]];
    }
    position = [0, 0, 0];
    for (let next = reference; ; next = this.index.tracks[next].centre) {
      const common = deltas.get(next);
      if (common) return [common[0] - position[0], common[1] - position[1], common[2] - position[2]];
      const local = this.evaluate(this.index.tracks[next], time);
      position = [position[0] + local[0], position[1] + local[1], position[2] + local[2]];
    }
  }

  private evaluate(track: KernelTrack, time: number): ReachKmVector {
    const record = Math.min(track.count - 1, Math.floor((time - track.first) / track.step));
    const x = 2 * ((time - track.first) / track.step - record) - 1;
    const at = track.offset + record * track.terms * 24;
    const component = (axis: number) => {
      const start = at + axis * track.terms * 8;
      let b1 = 0, b2 = 0;
      for (let n = track.terms - 1; n > 0; n--) {
        const b0 = this.data.getFloat64(start + n * 8, true) + 2 * x * b1 - b2;
        b2 = b1;
        b1 = b0;
      }
      return this.data.getFloat64(start, true) + x * b1 - b2;
    };
    return [component(0), component(1), component(2)];
  }
}
