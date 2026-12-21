import { ReachExpeditionTiming, type TimingMode } from './ReachExpeditionTiming';
import type { RecipeChannel } from './ReachRecipeRevisions';

const CACHE = 'the-reach:timing:development:config:v1';

/** Only the isolated primary opens this file and owns accepted revisions. */
export class ReachTimingDevelopment {
  readonly timing: ReachExpeditionTiming;
  private seen: string | null = null;
  private failure: string | null = null;
  private pending?: Promise<void>;

  private constructor(mode: TimingMode, profile?: string, channel?: RecipeChannel) {
    this.timing = new ReachExpeditionTiming(mode, profile, channel);
    try {
      const cached = localStorage.getItem(CACHE);
      if (cached !== null) this.timing.replace(cached);
    } catch (error) {
      console.warn('Reach timing cache ignored', error);
    }
  }

  static async open(mode: TimingMode, profile?: string, channel?: RecipeChannel): Promise<ReachTimingDevelopment> {
    const development = new ReachTimingDevelopment(mode, profile, channel);
    await development.reload();
    development.timing.assertSelection();
    const timer = window.setInterval(() => { void development.reload(); }, 2000);
    window.addEventListener('pagehide', () => window.clearInterval(timer), { once: true });
    return development;
  }

  get status() {
    return { profileId: this.timing.profileId, revision: this.timing.revision, mode: this.timing.mode,
      recipeChannel: this.timing.recipeChannel, error: this.failure };
  }

  async reload() {
    this.pending ??= this.read().finally(() => { this.pending = undefined; });
    await this.pending;
    return this.status;
  }

  private async read(): Promise<void> {
    try {
      const response = await fetch('/__reach_timing/config.json', { cache: 'no-store' });
      if (response.status === 204) { this.seen = null; this.failure = null; return; }
      if (!response.ok) throw new Error('Timing configuration read failed (HTTP ' + response.status + ')');
      const raw = await response.text();
      if (raw === this.seen) return;
      this.seen = raw;
      this.timing.replace(raw);
      this.failure = null;
      console.info('Reach timing accepted', this.status);
      try { localStorage.setItem(CACHE, raw); }
      catch (error) { console.warn('Reach timing cache could not be saved', error); }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (message !== this.failure) console.error('Reach timing configuration rejected', message);
      this.failure = message;
    }
  }
}
