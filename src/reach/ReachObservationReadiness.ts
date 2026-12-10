import type { ReadinessMilestone } from '../render/RenderReadiness';

/**
 * Observation readiness milestones (Remediation 04 Stage 04A). Development instrumentation only:
 * it reads the existing resource subjects (`irregular:`, `layer:`, `lensing:`, program subjects),
 * never requests, schedules or waits for anything, and never moves voyage time.
 *
 * The Stage 03 `recognizable` and `stable` marks on `observation:<recipe@revision>` were geometric
 * framing and the dwell midpoint. They are replaced on that subject by explicitly named milestones:
 * - `eligible`            the observation dwell has started;
 * - `resource-requested`  every resource the subject draws with has been requested;
 * - `resource-ready`      those resources exist on the CPU and their programs are linked;
 * - `resource-attached`   they are in the live scene and submitted, so they can render;
 * - `framed`              screen geometry alone: subject within 30 deg of the view axis, extent >= 12 px;
 * - `visible`             a resource subject reported actual renderer visibility (lit, drawn, >= 1 px),
 *                         and the subject is framed;
 * - `midpoint`            elapsed dwell time has reached one half. It is not a stability measure.
 * Milestones that cannot be established from renderer state for a subject are never marked; the
 * subject's `notes.unestablished` lists them. Stage 02 resource subjects are unchanged.
 */
export type ObservationMilestone = Extract<ReadinessMilestone,
  'eligible' | 'resource-requested' | 'resource-ready' | 'resource-attached' | 'framed' | 'visible' | 'midpoint'>;

/** One resource the observed subject draws with. `anyOf` lists equivalent subject names. */
export interface ObservationResource {
  readonly anyOf: readonly string[];
  readonly ready: readonly ReadinessMilestone[];
  readonly attached: ReadinessMilestone | null;
  readonly visible: ReadinessMilestone | null;
}

export interface ObservationSubject {
  readonly kind: 'spatial' | 'alpha-binary' | 'sagittarius';
  readonly destinationId: string;
  /** Irregular shape id of the observed body, when it has one. */
  readonly irregularShape?: string;
  /** Authored layer encounter id, when the encounter draws an authored layer. */
  readonly layerEncounter?: string;
}

/** Resource subjects that must be drawn before the observed subject can be. */
export function observationResources(subject: ObservationSubject): readonly ObservationResource[] {
  if (subject.kind === 'sagittarius') return [
    { anyOf: ['lensing-program'], ready: ['program-ready'], attached: null, visible: null },
    { anyOf: [`lensing:${subject.destinationId}`], ready: [], attached: 'first-submit', visible: 'first-visible' },
  ];
  // A restore inside the system links the star programs at startup; otherwise they are prepared in cruise.
  if (subject.kind === 'alpha-binary') return [
    { anyOf: ['stellar-programs', 'startup-programs'], ready: ['program-ready'], attached: null, visible: null },
  ];
  const out: ObservationResource[] = [];
  if (subject.irregularShape) out.push({ anyOf: [`irregular:${subject.irregularShape}`],
    ready: ['cpu-ready', 'program-ready'], attached: 'attached', visible: 'first-visible' });
  if (subject.layerEncounter) out.push({ anyOf: [`layer:${subject.layerEncounter}`],
    ready: ['program-ready'], attached: 'attached', visible: 'first-visible' });
  return out;
}

type Has = (subject: string, milestone: ReadinessMilestone) => boolean;

/** The subject name that satisfies a resource: the first alternative that was requested. */
function resolve(resource: ObservationResource, has: Has): string | null {
  return resource.anyOf.find((name) => has(name, 'requested')) ?? null;
}

/**
 * Milestones established now for an observation, from the resource subjects' own records, the
 * framing test and the dwell clock. Pure: the caller marks them (first marks only are kept).
 */
export function observationMilestones(resources: readonly ObservationResource[], has: Has,
  framed: boolean, elapsedFraction: number): { reached: ObservationMilestone[]; unestablished: ObservationMilestone[] } {
  const reached: ObservationMilestone[] = ['eligible'];
  const unestablished: ObservationMilestone[] = [];
  const names = resources.map((resource) => resolve(resource, has));
  const all = (test: (resource: ObservationResource, name: string) => boolean) =>
    resources.length > 0 && resources.every((resource, i) => names[i] !== null && test(resource, names[i]!));
  if (resources.length === 0) unestablished.push('resource-requested', 'resource-ready', 'resource-attached', 'visible');
  else {
    if (all(() => true)) reached.push('resource-requested');
    const ready = all((r, name) => r.ready.every((m) => has(name, m)));
    if (ready) reached.push('resource-ready');
    // Attachment and visibility are established only where some resource reports them.
    const attachable = resources.filter((r) => r.attached);
    if (!attachable.length) unestablished.push('resource-attached');
    else if (ready && resources.every((r, i) => !r.attached || (names[i] !== null && has(names[i]!, r.attached))))
      reached.push('resource-attached');
    const visible = resources.filter((r) => r.visible);
    if (!visible.length) unestablished.push('visible');
    else if (framed && reached.includes('resource-attached')
      && resources.every((r, i) => !r.visible || (names[i] !== null && has(names[i]!, r.visible))))
      reached.push('visible');
  }
  if (framed) reached.push('framed');
  if (elapsedFraction >= 0.5) reached.push('midpoint');
  return { reached, unestablished };
}
