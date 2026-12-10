/**
 * Development readiness milestones for renderer subjects (black-hole lensing, irregular bodies,
 * authored encounter layers). It records the first time each milestone is reached for a subject,
 * on whichever display (primary or follower) the page runs. It never drives timing, camera or
 * phase: it only observes.
 *
 * Disabled unless the page URL carries `reachReadiness=1`, so ordinary playback pays one boolean
 * test per call. When enabled, a milestone allocates only on its first mark, subjects are capped
 * and every subject keeps one record, so the store cannot grow during long playback.
 */
export type ReadinessMilestone =
  | 'requested' // preparation was requested
  | 'cpu-ready' // CPU-side resources (geometry, data) exist
  | 'gpu-uploaded' // buffers or textures are on the GPU
  | 'program-ready' // shader programs are linked without a blocking query
  | 'attached' // the subject is in the live scene graph
  | 'first-submit' // the first live frame that draws it was submitted
  | 'eligible' // geometric visibility rules first allow it
  | 'first-visible' // first frame with a geometrically visible subject (at least 1 px)
  | 'recognizable' // deterministic geometric framing threshold; not a visual judgment
  | 'stable' // Stage 02 lensing only: departure countdown reached with the subject recognizable (a phase mark)
  // Stage 04A observation subjects (`observation:<recipe@revision>`); see ReachObservationReadiness.
  | 'resource-requested' | 'resource-ready' | 'resource-attached' | 'framed' | 'visible' | 'midpoint';

const MAX_SUBJECTS = 64;

interface SubjectRecord {
  subject: string;
  episode: number;
  milestones: Partial<Record<ReadinessMilestone, number>>;
  notes: Record<string, string | number>;
  /** At most MAX_SAMPLES rows, at most one per second: [time ms, ...values]. */
  samples: number[][];
}

const MAX_SAMPLES = 240;

const enabled = typeof window !== 'undefined'
  && new URLSearchParams(window.location.search).get('reachReadiness') === '1';
const subjects = new Map<string, SubjectRecord>();
let episodes = 0;

function record(subject: string): SubjectRecord | null {
  let entry = subjects.get(subject);
  if (!entry) {
    if (subjects.size >= MAX_SUBJECTS) return null;
    entry = { subject, episode: ++episodes, milestones: {}, notes: {}, samples: [] };
    subjects.set(subject, entry);
  }
  return entry;
}

export const renderReadiness = {
  enabled,
  /** Record the first time `milestone` is reached for `subject`. Later marks are ignored. */
  mark(subject: string, milestone: ReadinessMilestone): void {
    if (!enabled) return;
    const entry = record(subject);
    if (entry && entry.milestones[milestone] === undefined) entry.milestones[milestone] = performance.now();
  },
  /** Attach a small diagnostic value (duration, count, reason). Overwrites the previous value. */
  note(subject: string, key: string, value: string | number): void {
    if (!enabled) return;
    const entry = record(subject);
    if (entry) entry.notes[key] = typeof value === 'number' ? Math.round(value * 1000) / 1000 : value;
  },
  /** Append a once-per-second geometry sample (e.g. off-axis angle, size, opacity). */
  sample(subject: string, a: number, b: number, c: number): void {
    if (!enabled) return;
    const entry = record(subject);
    if (!entry || entry.samples.length >= MAX_SAMPLES) return;
    const now = performance.now();
    const last = entry.samples[entry.samples.length - 1];
    if (last && now - last[0] < 1000) return;
    entry.samples.push([Math.round(now), Math.round(a * 100) / 100, Math.round(b * 100) / 100, Math.round(c * 1000) / 1000]);
  },
  /** Start a new episode for a subject that was released (e.g. revisited or re-prepared). */
  reset(subject: string): void {
    if (!enabled) return;
    subjects.delete(subject);
  },
  has(subject: string, milestone: ReadinessMilestone): boolean {
    return enabled && subjects.get(subject)?.milestones[milestone] !== undefined;
  },
  snapshot(): SubjectRecord[] {
    return [...subjects.values()].map((entry) => ({ ...entry, milestones: { ...entry.milestones },
      notes: { ...entry.notes }, samples: entry.samples.map((row) => [...row]) }));
  },
};

if (enabled) Object.defineProperty(window, '__reachReadiness', { value: Object.freeze({
  snapshot: () => renderReadiness.snapshot(),
}) });
