import type { Scene } from 'three';
import { ShaderMaterial, Vector3 } from 'three';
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

export class ReachSurveyEncounterView {
  private sprites: GalaxySprites | null = null;
  private rows: SurveyMemberRow[] | null = null;
  private positionsPc: Float32Array | null = null;
  private centerPc = new Vector3();
  private load: Promise<void> | null = null;
  private activeEncounter: SurveyEncounter | null = null;
  opacity = 0;

  constructor(private readonly scene: Scene, private readonly engine: Engine) {}

  prepareUpcoming(encounter: SurveyEncounter | null, enabled: boolean): void {
    if (!enabled || !encounter || (this.load && this.activeEncounter === encounter)) return;
    if (this.activeEncounter !== encounter) this.dispose();
    this.activeEncounter = encounter;
    const subject = SUBJECT[encounter];
    renderReadiness.mark(subject, 'requested');
    const loader = encounter === 'coma-inside-crowd' ? loadComaSurveyMembers() : loadBootesSurveyMembers();
    this.load = loader.then(({ rows }) => {
      this.rows = rows;
      renderReadiness.mark(subject, 'program-ready');
    }).catch(() => {
      this.load = null;
      this.activeEncounter = null;
    });
  }

  get preparation(): Promise<void> | null {
    return this.load;
  }

  update(encounter: SurveyEncounter, centerPc: Vector3, radiusPc: number, cameraPc: Vector3, pxPerRad: number,
    pixelRatio: number, phaseOpacity: number, choreographySeconds: number | undefined, viewportHeight: number): void {
    if (!this.rows || this.activeEncounter !== encounter) {
      this.opacity = 0;
      if (this.load) return;
      this.prepareUpcoming(encounter, true);
      return;
    }
    const subject = SUBJECT[encounter];
    const distance = centerPc.distanceTo(cameraPc) / radiusPc;
    const opacity = phaseOpacity * Math.min(1, Math.max(0, 1.2 - (distance - 4) / 4));
    if (opacity <= 0) {
      this.disposeSprites();
      this.opacity = 0;
      return;
    }
    if (!this.sprites) {
      const gl = this.engine.renderer.getContext();
      const maxPx = gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE)[1];
      const cylindrical = this.engine.projectionMode === 'cylindrical';
      this.sprites = createSurveyMemberSprites(this.scene, maxPx, this.rows, cylindrical);
      this.positionsPc = new Float32Array(this.rows.length * 3);
      renderReadiness.mark(subject, 'attached');
    }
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
  }

  private disposeSprites(): void {
    if (!this.sprites) return;
    this.scene.remove(this.sprites.points);
    this.sprites.points.geometry.dispose();
    (this.sprites.points.material as ShaderMaterial).dispose();
    this.sprites = null;
    this.positionsPc = null;
  }
}

export type ReachSurveyEncounter = Extract<ReachDeveloperEncounter, SurveyEncounter>;