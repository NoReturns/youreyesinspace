import type { SphereGeometry } from 'three';
import type { Engine } from '../../core/Engine';
import type { BodyView } from '../BodyRenderer';
import type { StellarPhotosphereBinding } from '../../reach/ReachStellarPhotosphereIntegration';
import { StellarPhotosphere } from './StellarPhotosphere';

/**
 * Owns one integrated `StellarPhotosphere` for the active star visit: measured-parameter overrides,
 * cruise-time program preparation, attach/update/dispose at encounter boundaries.
 */
export class StellarPhotosphereHost {
  private candidate: StellarPhotosphere | null = null;
  private binding: StellarPhotosphereBinding | null = null;
  private view: BodyView | null = null;
  private attached = false;
  private programsPrepared = false;
  private programsReady = false;
  private programError: string | null = null;
  private generation = 0;

  constructor(private readonly engine: Engine) {}

  get active(): boolean {
    return this.candidate !== null && this.attached;
  }

  /** True once the candidate's programs have been compiled off the frame path (or preparation is unavailable). */
  get ready(): boolean {
    return this.candidate !== null && this.programsReady;
  }

  /** Runtime state for integration diagnostics. */
  get status(): { destinationId: string | null; revision: number | null; attached: boolean; prepared: boolean;
    ready: boolean; error: string | null } {
    return { destinationId: this.binding?.destinationId ?? null, revision: this.binding?.revision ?? null,
      attached: this.attached, prepared: this.programsPrepared, ready: this.ready, error: this.programError };
  }

  dispose(): void {
    if (this.attached) {
      this.candidate?.dispose();
      this.attached = false;
    } else {
      this.candidate?.dispose();
    }
    this.candidate = null;
    this.binding = null;
    this.view = null;
    this.programsPrepared = false;
    this.programsReady = false;
    this.generation++;
  }

  /**
   * Build or rebuild the candidate for `binding` without attaching. Applies Barnard measured overrides when required.
   */
  adopt(binding: StellarPhotosphereBinding | null, view: BodyView | undefined, geometry: SphereGeometry | null): void {
    if (!binding || !view?.surface) {
      this.dispose();
      return;
    }
    // A candidate is built on one star view. A rebuilt or different view (another system) needs a new one.
    const same = this.binding?.destinationId === binding.destinationId && this.binding.revision === binding.revision
      && this.candidate !== null && this.view === view;
    if (same) return;
    this.dispose();
    this.binding = binding;
    this.view = view;
    if (binding.applyMeasured && binding.profile.measured && Number.isFinite(binding.profile.measured.rotationDays)) {
      const days = binding.profile.measured.rotationDays;
      view.body.rotationPeriodS = Math.sign(view.body.rotationPeriodS || 1) * days * 86400;
    }
    const appearance = view.body.data.appearance;
    const temperatureK = appearance.kind === 'star' ? appearance.temperature : binding.profile.physical.temperatureK;
    const geo = geometry ?? (view.surface.geometry as SphereGeometry);
    this.candidate = new StellarPhotosphere(view, binding.profile, geo, temperatureK);
    this.programsPrepared = false;
  }

  preparePrograms(): void {
    if (!this.candidate || this.programsPrepared) return;
    this.programsPrepared = true;
    const generation = this.generation;
    const job = this.engine.prepareEncounterProgram(this.candidate.probe());
    if (!job) { this.programsReady = true; return; }
    job.then(() => {
      if (generation === this.generation) this.programsReady = true;
    }).catch((error: unknown) => {
      // Reported, not hidden: the photosphere stays detached (legacy star) and the status names the failure.
      if (generation !== this.generation) return;
      this.programError = error instanceof Error ? error.message : String(error);
      console.error('Stellar photosphere program preparation failed.', error);
    });
  }

  attach(): void {
    if (!this.candidate || this.attached) return;
    this.candidate.attach();
    this.attached = true;
  }

  update(seconds: number): void {
    if (this.attached) this.candidate?.update(seconds);
  }
}