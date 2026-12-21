import { Matrix3, Mesh, Scene, Vector3, type ShaderMaterial } from 'three';
import { CAMERA_NEAR_KM } from '../core/constants';
import type { Engine } from '../core/Engine';
import type { BodyView } from '../render/BodyRenderer';
import { RingTraversal } from '../render/saturn/near/RingTraversal';
import { patchGlobeShadow, RingTextures, SaturnRings } from '../render/saturn/SaturnRings';
import { SATURN_RINGS_TREATMENT, SATURN_SECTOR_AZIMUTH, saturnRingsFrame } from './ReachV18Saturn';

/** The accepted S1 options (development/v18-saturn-rings/README.md). */
const S1 = { swarms: 60_000, shearRate: 40, gain: 2.6 } as const;
/** Within this distance of the corridor anchor the corridor field draws the rings in place of the S1 sheet (km). */
const FIELD_KM = 50_000;
/** Within this height of the ring plane the near plane drops to the accepted fixture's (km). */
const NEAR_HEIGHT_KM = 25;
const TRAVERSE_NEAR_KM = 2e-7;

export interface SaturnRingsFrameInput {
  readonly camPos: Vector3;
  readonly sunPos: Vector3;
  readonly sunColor: Vector3;
  readonly rings: boolean;
  /** Simulation seconds: the S1 sector and its swarms (shared by every display). */
  readonly simSeconds: number;
  /** Seconds since arrival at the A-ring traversal, from its cruise through its departure; null otherwise. */
  readonly encounterSeconds: number | null;
}

/**
 * Stage 03D: Saturn's rings in the integration candidate. The S1 rings (radial optical-depth sheet, B-ring sector
 * swarms and the globe's ring shadow through the same tables) replace the production annulus on Saturn's view. During
 * the A-ring traversal encounter the S2 Treatment C corridor is prepared on the cruise and drawn near the anchor.
 *
 * Loading: every program is compiled off the frame path before it is shown. Until the S1 programs are ready the
 * production rings stay; until the corridor's are ready the S1 sheet stays. Nothing here keeps time of its own.
 */
export class ReachV18SaturnRingsView {
  private view: BodyView | null = null;
  private textures: RingTextures | null = null;
  private rings: SaturnRings | null = null;
  private globe: ShaderMaterial | null = null;
  private ringsReady = false;
  private corridor: RingTraversal | null = null;
  private corridorReady = false;
  private generation = 0;
  private nearLowered = false;
  private error: string | null = null;
  private fieldShown = false;
  private readonly basisT = new Matrix3();
  private readonly cameraRing = new Vector3();
  private readonly sunRel = new Vector3();
  private readonly toSun = new Vector3();

  constructor(private readonly engine: Engine) {}

  get status() {
    return { attached: this.ringsReady && !!this.view?.ringsReplaced, corridor: !!this.corridor, corridorReady: this.corridorReady,
      field: this.fieldShown, nearLowered: this.nearLowered, error: this.error,
      cameraLocal: this.corridor ? this.corridor.cameraLocal.toArray() : null,
      allocation: this.rings ? { ...this.rings.allocation(), ...(this.corridor?.allocation() ?? {}) } : null };
  }

  update(view: BodyView | undefined, input: SaturnRingsFrameInput): void {
    if ((view ?? null) !== this.view) this.bind(view ?? null);
    const rings = this.rings;
    if (!view || !rings || !this.ringsReady) { this.restoreNear(); return; }
    const body = view.body;
    const on = input.rings && view.meshVisible;
    rings.group.visible = on;
    this.sunRel.copy(input.sunPos).sub(input.camPos);
    rings.update(view.relPos, body.poleBasis, this.sunRel, input.simSeconds, SATURN_SECTOR_AZIMUTH);
    rings.setLight(input.sunColor.x, input.sunColor.y, input.sunColor.z);

    if (input.encounterSeconds === null) {
      if (this.corridor) this.dropCorridor();
      rings.sheet.visible = true;
      this.fieldShown = false;
      this.restoreNear();
      return;
    }
    if (!this.corridor) this.buildCorridor(rings);
    const corridor = this.corridor!;
    this.toSun.copy(input.sunPos).sub(body.position);
    const frame = saturnRingsFrame(this.toSun);
    // Camera relative to Saturn's centre in the ring frame, from the same doubles that place the globe.
    this.cameraRing.copy(view.relPos).negate().applyMatrix3(this.basisT.copy(body.poleBasis).transpose());
    corridor.update(this.cameraRing, body.poleBasis, this.sunRel, input.encounterSeconds, frame.anchorAzimuth0, rings.sectorAzimuth,
      true, frame.side);
    const field = on && this.corridorReady && corridor.cameraLocal.length() < FIELD_KM;
    this.fieldShown = field;
    corridor.group.visible = field;
    rings.sheet.visible = !field;
    if (field && Math.abs(corridor.cameraLocal.z) < NEAR_HEIGHT_KM) this.lowerNear(); else this.restoreNear();
  }

  dispose(): void { this.bind(null); }

  private bind(view: BodyView | null): void {
    this.dropCorridor();
    this.restoreNear();
    if (this.view && this.globe) {
      // Back to the view's own globe material and rings, if the view lives on.
      if (this.view.surface) this.view.surface.material = this.view.surfaceMat!;
      this.view.ringsReplaced = false;
      this.view.shellHidden = false;
    }
    this.rings?.dispose(false);
    this.textures?.dispose();
    this.globe?.dispose();
    this.rings = null; this.textures = null; this.globe = null;
    this.ringsReady = false;
    this.generation++;
    this.view = view;
    if (!view?.surface || !view.surfaceMat || !view.body.data.rings) return;
    try {
      const renderer = this.engine.renderer;
      this.textures = new RingTextures(renderer.capabilities.maxTextureSize);
      // A second globe material shares the view's uniforms, so every lighting update still reaches it.
      const globe = view.surfaceMat.clone();
      globe.uniforms = view.surfaceMat.uniforms;
      patchGlobeShadow(globe, this.textures);
      this.globe = globe;
      const rings = new SaturnRings(renderer, { ...S1 }, this.textures);
      rings.setGlobe(view.body.equatorialRadius, 1 - (view.body.data.flattening ?? 0));
      this.rings = rings;
      const probe = new Scene();
      probe.add(rings.group, new Mesh(view.surface.geometry, globe));
      this.prepare(probe, () => {
        if (this.view !== view) return;
        probe.remove(rings.group);
        this.engine.scene.add(rings.group);
        view.surface!.material = globe;
        view.ringsReplaced = true;
        // The spherical atmosphere shell around the oblate globe read as a second, detached halo (Stage 03D-R1).
        view.shellHidden = true;
        this.ringsReady = true;
      });
    } catch (error) {
      // Reported, not hidden: the production rings stay.
      this.error = error instanceof Error ? error.message : String(error);
      console.error('Saturn rings integration failed.', error);
      this.rings?.dispose(false); this.textures?.dispose(); this.globe?.dispose();
      this.rings = null; this.textures = null; this.globe = null;
    }
  }

  private buildCorridor(rings: SaturnRings): void {
    const corridor = new RingTraversal(rings, SATURN_RINGS_TREATMENT, S1.shearRate);
    this.corridor = corridor;
    this.corridorReady = false;
    corridor.group.visible = false;
    const probe = new Scene();
    probe.add(corridor.group);
    this.prepare(probe, () => {
      if (this.corridor !== corridor) return;
      probe.remove(corridor.group);
      this.engine.scene.add(corridor.group);
      this.corridorReady = true;
    });
  }

  private dropCorridor(): void {
    if (!this.corridor) return;
    this.corridor.dispose();
    this.corridor = null;
    this.corridorReady = false;
    this.fieldShown = false;
    if (this.rings) this.rings.sheet.visible = true;
  }

  /** Compile a probe's programs off the frame path, then run `done` (at once where parallel compilation is unavailable). */
  private prepare(probe: Scene, done: () => void): void {
    const generation = this.generation;
    const job = this.engine.prepareEncounterProgram(probe);
    if (!job) { done(); return; }
    job.then(() => { if (generation === this.generation) done(); }).catch((error: unknown) => {
      if (generation !== this.generation) return;
      this.error = error instanceof Error ? error.message : String(error);
      console.error('Saturn rings program preparation failed.', error);
    });
  }

  private lowerNear(): void {
    if (this.nearLowered) return;
    const camera = this.engine.camera;
    camera.near = TRAVERSE_NEAR_KM;
    camera.updateProjectionMatrix();
    this.nearLowered = true;
  }

  private restoreNear(): void {
    if (!this.nearLowered) return;
    const camera = this.engine.camera;
    camera.near = CAMERA_NEAR_KM;
    camera.updateProjectionMatrix();
    this.nearLowered = false;
  }
}
