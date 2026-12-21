import { Points, Scene, ShaderMaterial, Vector3 } from 'three';
import type { Engine } from '../../core/Engine';
import type { GalaxySprites } from '../../render/GalaxySprites';
import { applyBootesSurveyStyle, applyComaSurveyStyle, createSurveyMemberSprites } from '../../render/survey/SurveyMemberSprites';
import { renderReadiness } from '../../render/RenderReadiness';
import {
  bootesChoreographyPose, bootesSurveyMemberWeight, bootesSurveyMpcToScenePc,
} from './BootesVoidChoreography';
import {
  comaChoreographyPose, comaSurveyMemberWeight, comaSurveyMpcToScenePc,
} from './ComaClusterChoreography';
import type { ReachDeveloperEncounter } from '../ReachStage1';
import { loadBootesSurveyMembers, loadComaSurveyMembers, type SurveyMemberRow } from './SurveyPack';

type SurveyEncounter = 'bootes-void' | 'coma-inside-crowd';

const SUBJECT: Record<SurveyEncounter, string> = {
  'bootes-void': 'layer:bootes-void-survey',
  'coma-inside-crowd': 'layer:coma-cluster-survey',
};

const _scratch = new Vector3();
/**
 * Coma's landmark radius is a tiny marker size, not the cluster's extent, so the survey's
 * distance fade uses the 05B-3B path scale instead: full strength within ~2.4 Mpc of the core,
 * where the accepted path starts (about 2 Mpc out), and gone by ~4.4 Mpc on approach.
 */
const COMA_SURVEY_FADE_RADIUS_PC = 500_000;

export class ReachSurveyEncounterView {
  private sprites: GalaxySprites | null = null;
  private rows: SurveyMemberRow[] | null = null;
  private positionsPc: Float32Array | null = null;
  private centerPc = new Vector3();
  private load: Promise<void> | null = null;
  private activeEncounter: SurveyEncounter | null = null;
  private failure: string | null = null;
  private programReady = false;
  private updates = 0;
  opacity = 0;

  constructor(private readonly scene: Scene, private readonly engine: Engine) {}

  /** Runtime state for integration diagnostics: what is actually loaded, attached and drawn. */
  get status(): { encounter: SurveyEncounter | null; rows: number; attached: boolean; programReady: boolean;
    visible: boolean; opacity: number; fade: number; updates: number; error: string | null } {
    const material = this.sprites?.points.material as ShaderMaterial | undefined;
    return { encounter: this.activeEncounter, rows: this.rows?.length ?? 0, attached: !!this.sprites?.points.parent,
      programReady: this.programReady, visible: !!this.sprites?.points.visible, opacity: this.opacity,
      fade: material?.uniforms.uTierFade.value ?? 0, updates: this.updates, error: this.failure };
  }

  prepareUpcoming(encounter: SurveyEncounter | null, enabled: boolean): void {
    if (!enabled || !encounter || (this.load && this.activeEncounter === encounter)) return;
    if (this.activeEncounter !== encounter) this.dispose();
    if (this.failure) return;
    this.activeEncounter = encounter;
    const subject = SUBJECT[encounter];
    renderReadiness.mark(subject, 'requested');
    const loader = encounter === 'coma-inside-crowd' ? loadComaSurveyMembers() : loadBootesSurveyMembers();
    this.load = loader.then(async ({ rows }) => {
      if (this.activeEncounter !== encounter) return;
      this.rows = rows;
      // Build and compile the member layer during the cruise, so arrival never links a program or
      // discovers a shader failure on the frame path.
      this.build(subject);
      const sprites = this.sprites;
      if (!sprites) return;
      const probe = new Scene();
      const proxy = new Points(sprites.points.geometry, sprites.points.material);
      proxy.frustumCulled = false;
      probe.add(proxy);
      await this.engine.prepareEncounterProgram(probe);
      if (this.sprites === sprites) {
        this.programReady = true;
        renderReadiness.mark(subject, 'program-ready');
      }
    }).catch((error: unknown) => this.fail(subject, error));
  }

  private build(subject: string): void {
    if (this.sprites || !this.rows) return;
    try {
      const gl = this.engine.renderer.getContext();
      const maxPx = gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE)[1];
      const cylindrical = this.engine.projectionMode === 'cylindrical';
      this.sprites = createSurveyMemberSprites(this.scene, maxPx, this.rows, cylindrical);
      this.sprites.setFade(0);
      this.positionsPc = new Float32Array(this.rows.length * 3);
      renderReadiness.mark(subject, 'attached');
    } catch (error) {
      this.fail(subject, error);
    }
  }

  /** A survey layer failure is reported once and the encounter draws without it; it never stops the frame. */
  private fail(subject: string, error: unknown): void {
    this.failure = error instanceof Error ? error.message : String(error);
    console.error(`Survey encounter ${subject} failed: ${this.failure}`, error);
    renderReadiness.note(subject, 'failure', this.failure);
    this.disposeSprites();
  }

  get preparation(): Promise<void> | null {
    return this.load;
  }

  update(encounter: SurveyEncounter, centerPc: Vector3, radiusPc: number, cameraPc: Vector3, pxPerRad: number,
    pixelRatio: number, phaseOpacity: number, choreographySeconds: number | undefined, viewportHeight: number): void {
    if (this.failure && this.activeEncounter === encounter) { this.opacity = 0; return; }
    if (!this.rows || this.activeEncounter !== encounter) {
      this.opacity = 0;
      if (this.load) return;
      this.prepareUpcoming(encounter, true);
      return;
    }
    const subject = SUBJECT[encounter];
    const fadeRadius = encounter === 'coma-inside-crowd' ? COMA_SURVEY_FADE_RADIUS_PC : radiusPc;
    const distance = centerPc.distanceTo(cameraPc) / fadeRadius;
    const opacity = phaseOpacity * Math.min(1, Math.max(0, 1.2 - (distance - 4) / 4));
    if (opacity <= 0) {
      this.sprites?.setFade(0);
      this.opacity = 0;
      return;
    }
    if (!this.sprites) this.build(subject);
    if (!this.sprites) { this.opacity = 0; return; }
    this.updates++;
    this.centerPc.copy(centerPc);
    const isComa = encounter === 'coma-inside-crowd';
    const pose = choreographySeconds !== undefined
      ? (isComa ? comaChoreographyPose(choreographySeconds) : bootesChoreographyPose(choreographySeconds))
      : (isComa ? comaChoreographyPose(0) : bootesChoreographyPose(0));
    const mpcToPc = isComa ? comaSurveyMpcToScenePc : bootesSurveyMpcToScenePc;
    const memberWeight = isComa ? comaSurveyMemberWeight : bootesSurveyMemberWeight;
    const members = memberWeight(pose.eye, pose.look, viewportHeight);
    this.sprites.setFade(members * opacity);
    const pos = this.positionsPc!;
    for (let i = 0; i < this.rows.length; i++) {
      mpcToPc(centerPc, this.rows[i].p.toArray() as [number, number, number], _scratch)
        .add(centerPc)
        .toArray(pos, i * 3);
    }
    this.sprites.points.geometry.attributes.position.needsUpdate = true;
    const applyStyle = isComa ? applyComaSurveyStyle : applyBootesSurveyStyle;
    applyStyle(this.sprites.points.material as ShaderMaterial, viewportHeight);
    this.sprites.update(cameraPc, pxPerRad, pixelRatio, 0, -1);
    this.opacity = opacity;
    renderReadiness.mark(subject, 'eligible');
  }

  dispose(): void {
    this.disposeSprites();
    this.rows = null;
    this.load = null;
    this.activeEncounter = null;
    this.failure = null;
    this.updates = 0;
  }

  private disposeSprites(): void {
    if (!this.sprites) return;
    this.scene.remove(this.sprites.points);
    this.sprites.points.geometry.dispose();
    (this.sprites.points.material as ShaderMaterial).dispose();
    this.sprites = null;
    this.positionsPc = null;
    this.programReady = false;
  }
}

export type ReachSurveyEncounter = Extract<ReachDeveloperEncounter, SurveyEncounter>;