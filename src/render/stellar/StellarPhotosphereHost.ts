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
  private attached = false;
  private programsPrepared = false;

  constructor(private readonly engine: Engine) {}

  get active(): boolean {
    return this.candidate !== null && this.attached;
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
    this.programsPrepared = false;
  }

  /**
   * Build or rebuild the candidate for `binding` without attaching. Applies Barnard measured overrides when required.
   */
  adopt(binding: StellarPhotosphereBinding | null, view: BodyView | undefined, geometry: SphereGeometry | null): void {
    if (!binding || !view?.surface) {
      this.dispose();
      return;
    }
    const same = this.binding?.destinationId === binding.destinationId && this.binding.revision === binding.revision
      && this.candidate !== null;
    if (same) return;
    this.dispose();
    this.binding = binding;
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
    this.engine.prepareEncounterProgram(this.candidate.probe())?.catch((error: unknown) => {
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