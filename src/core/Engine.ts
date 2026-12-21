import {
  ACESFilmicToneMapping, BufferAttribute, BufferGeometry, Color, Mesh, OrthographicCamera, PerspectiveCamera,
  SRGBColorSpace, Scene, Vector2, WebGLRenderer, type WebGLRenderTarget,
} from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { CAMERA_FAR_KM, CAMERA_NEAR_KM } from './constants';
import { BlackHolePass } from '../render/BlackHolePass';
import { applyPanoramaView, localPanoramaFovRad, type ReachPanoramaContract } from '../reach/ReachPanorama';
import { CylindricalRenderer, CylindricalRenderFailure } from '../reach/CylindricalRenderer';
import { projectCylindricalDirection, validateCylindricalDisplay } from '../reach/CylindricalGeometry';
import { renderReadiness } from '../render/RenderReadiness';
import type { Camera, Vector3, Quaternion } from 'three';

/**
 * Lensing program preparation. `idle`: not requested; `pending`: compiling in parallel;
 * `ready`: linked without a blocking query; `unsupported`: no parallel compilation (or a
 * projection without the composer), so first use keeps the previous synchronous behavior.
 */
export type LensingPreparationState = 'idle' | 'pending' | 'ready' | 'unsupported';

/** How long an eligible lensing pass may wait for its program before first use falls back to a synchronous link. */
export const LENSING_DEFER_LIMIT_MS = 1500;

const LENSING_CAMERA = new OrthographicCamera(-1, 1, 1, -1, 0, 1);

/** Renderer + camera + post-processing. Camera stays at the origin (floating origin). */
export class Engine {
  readonly renderer: WebGLRenderer;
  readonly scene = new Scene();
  readonly camera: PerspectiveCamera;
  readonly composer: EffectComposer | null;
  readonly bloom: UnrealBloomPass;
  /** gravitational lensing (enabled only while a black hole is resolvable) */
  readonly blackHole: BlackHolePass;
  width = 1;
  height = 1;
  pixelRatio = 1;
  useComposer = true;
  /** user render-resolution scale (1 = device pixels, capped) */
  renderScale = 1;
  private panorama: ReachPanoramaContract | null = null;
  private compositionShiftX = 0;
  private cylindrical: CylindricalRenderer | null = null;
  private cylindricalFailure: CylindricalRenderFailure | null = null;
  private readonly onWindowResize = (): void => {
    try { this.resize(); }
    catch (error) {
      if (this.projectionMode === 'rectilinear') throw error;
      console.error(error);
    }
  };
  private lensingState: LensingPreparationState = 'idle';
  private lensingSettled: Promise<boolean> | null = null;
  private lensingGeneration = 0;
  private lensingDeferredSince = 0;
  private lensingProbe: Mesh | null = null;
  private readonly onLensingContextChange = (): void => {
    // Programs die with the context; a restored context prepares again on the next request.
    this.lensingGeneration++;
    this.lensingState = 'idle';
    this.lensingDeferredSince = 0;
  };
  private readonly onContextLost = (event: Event): void => {
    event.preventDefault();
    this.cylindricalFailure = new CylindricalRenderFailure('WebGL context loss', 'developer restart required');
    this.cylindrical?.dispose();
    this.cylindrical = null;
  };
  readonly projectionMode: 'rectilinear' | 'cylindrical';
  /** coarse-pointer devices (phones/tablets): cheaper defaults */
  readonly mobile = window.matchMedia('(pointer: coarse)').matches;

  constructor(canvas: HTMLCanvasElement, developerCylinder?: ReachPanoramaContract,
    developerGuard?: number, developerBloomMips: 'native' | 'guard128' | 'grid' = 'native') {
    if (developerCylinder) validateCylindricalDisplay(developerCylinder);
    if (developerGuard !== undefined && (!developerCylinder
      || !(import.meta.env.DEV || import.meta.env.VITE_REACH_CYLINDRICAL_DEV === '1')
      || ![0, 64, 128, 256, 320, 384, 448, 512].includes(developerGuard)))
      throw new Error('Invalid developer cylindrical bloom guard');
    if (developerBloomMips !== 'native' && (!['guard128', 'grid'].includes(developerBloomMips)
      || (developerBloomMips === 'guard128' && developerGuard !== 512) || !developerCylinder
      || !(import.meta.env.DEV || import.meta.env.VITE_REACH_CYLINDRICAL_DEV === '1')))
      throw new Error('Invalid developer bloom mip diagnostic');
    this.projectionMode = developerCylinder ? 'cylindrical' : 'rectilinear';
    this.panorama = developerCylinder ?? null;
    this.renderer = new WebGLRenderer({
      canvas,
      antialias: true,
      logarithmicDepthBuffer: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.setClearColor(new Color(0x000000), 1);
    this.renderer.autoClear = true;

    this.camera = new PerspectiveCamera(50, 1, CAMERA_NEAR_KM, CAMERA_FAR_KM);
    this.camera.position.set(0, 0, 0);

    this.blackHole = new BlackHolePass();
    this.blackHole.quality = this.mobile ? 0.5 : 1;
    this.bloom = new UnrealBloomPass(new Vector2(1, 1), 0.35, 0.4, 0.92);
    if (developerCylinder) {
      this.composer = null;
    } else {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.composer.addPass(this.blackHole);
      this.composer.addPass(this.bloom);
      this.composer.addPass(new OutputPass());
    }

    this.resize();
    if (developerCylinder) {
      try {
        this.cylindrical = new CylindricalRenderer(this.renderer, this.scene, this.camera,
          developerCylinder, this.blackHole, this.bloom, developerGuard, developerBloomMips);
      } catch (error) {
        this.bloom.dispose();
        this.renderer.dispose();
        throw error;
      }
      canvas.addEventListener('webglcontextlost', this.onContextLost);
    }
    canvas.addEventListener('webglcontextlost', this.onLensingContextChange);
    canvas.addEventListener('webglcontextrestored', this.onLensingContextChange);
    window.addEventListener('resize', this.onWindowResize);
  }

  resize(): void {
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    // phones have DPR 3 and small GPUs: cap lower than on desktop, then apply the user's scale
    const cap = this.mobile ? 1.5 : 2;
    this.pixelRatio = Math.max(0.5, Math.min(window.devicePixelRatio || 1, cap) * this.renderScale);
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(this.width, this.height, false);
    if (this.composer) {
      this.composer.setPixelRatio(this.pixelRatio);
      this.composer.setSize(this.width, this.height);
    }
    if (this.cylindrical) {
      try { this.cylindrical.resize(); }
      catch (error) {
        this.cylindrical.dispose();
        this.cylindrical = null;
        this.cylindricalFailure = new CylindricalRenderFailure('resize', error);
        throw this.cylindricalFailure;
      }
    }
    this.camera.aspect = this.width / this.height;
    if (this.panorama) {
      const view = this.panorama;
      applyPanoramaView(this.camera, view, this.compositionShiftX);
    } else if (this.compositionShiftX !== 0) {
      this.camera.setViewOffset(this.width, this.height, -this.compositionShiftX, 0, this.width, this.height);
    } else this.camera.updateProjectionMatrix();
  }

  setPanorama(contract: ReachPanoramaContract): void {
    if (this.cylindrical) throw new Error('Developer cylindrical display is fixed at initialization');
    this.panorama = contract;
    this.resize();
  }

  setCompositionShift(shiftX: number): void {
    if (this.compositionShiftX === shiftX) return;
    this.compositionShiftX = shiftX;
    this.cylindrical?.setCompositionShift(shiftX);
    if (this.panorama) applyPanoramaView(this.camera, this.panorama, shiftX);
    else this.camera.setViewOffset(this.width, this.height, -shiftX, 0, this.width, this.height);
  }

  get localVerticalFovRad(): number {
    const full = this.camera.fov * Math.PI / 180;
    return this.panorama ? localPanoramaFovRad(this.camera.fov, this.panorama) : full;
  }

  setRenderScale(scale: number): void {
    if (scale === this.renderScale) return;
    this.renderScale = scale;
    this.resize();
  }

  setFov(deg: number): void {
    this.camera.fov = deg;
    this.camera.updateProjectionMatrix();
    this.cylindrical?.setVerticalFov(deg);
  }

  /**
   * Start compiling `probe`'s programs with KHR_parallel_shader_compile, keyed for `target`
   * (output color space and tone mapping depend on whether the draw goes to a render target).
   * Returns null where parallel compilation is unavailable, so callers keep their fallback.
   */
  private compileProgramsAsync(probe: Scene, camera: Camera, target: WebGLRenderTarget | null,
    targetScene: Scene | null): Promise<void> | null {
    const renderer = this.renderer;
    if (renderer.getContext().isContextLost() || !renderer.extensions.has('KHR_parallel_shader_compile')) return null;
    const previous = renderer.getRenderTarget();
    try {
      renderer.setRenderTarget(target);
      return renderer.compileAsync(probe, camera, targetScene).then(() => {});
    } finally {
      renderer.setRenderTarget(previous);
    }
  }

  prepareEncounterProgram(probe: Scene): Promise<void> | null {
    if (this.projectionMode !== 'rectilinear') return null;
    // RenderPass draws the scene into the composer's read buffer. The target
    // changes Three's output-color and tone-mapping program parameters.
    return this.compileProgramsAsync(probe, this.camera, this.useComposer ? this.composer!.readBuffer : null, this.scene);
  }

  /**
   * Compile every program the live scene already holds, before the first frame. A restored
   * journey otherwise links them synchronously inside its first frames. Null where parallel
   * compilation is unavailable.
   */
  prepareScenePrograms(): Promise<void> | null {
    if (this.projectionMode !== 'rectilinear') return null;
    return this.compileProgramsAsync(this.scene, this.camera, this.useComposer ? this.composer!.readBuffer : null, this.scene);
  }

  /**
   * Compile the shared lensing program ahead of first use. One program serves every black hole,
   * so equivalent requests collapse onto one job; `subject` only labels readiness diagnostics.
   * The ShaderPass draws a full-screen triangle into a composer buffer, so the probe uses the
   * pass's own material with the same target kind and an orthographic camera.
   */
  prepareLensing(subject: string): void {
    renderReadiness.mark(`lensing:${subject}`, 'requested');
    if (this.lensingState !== 'idle') return;
    if (this.projectionMode !== 'rectilinear' || !this.composer) { this.lensingState = 'unsupported'; return; }
    renderReadiness.mark('lensing-program', 'requested');
    if (!this.lensingProbe) {
      const geometry = new BufferGeometry();
      geometry.setAttribute('position', new BufferAttribute(new Float32Array([-1, 3, 0, -1, -1, 0, 3, -1, 0]), 3));
      geometry.setAttribute('uv', new BufferAttribute(new Float32Array([0, 2, 0, 0, 2, 0]), 2));
      this.lensingProbe = new Mesh(geometry, this.blackHole.material);
      this.lensingProbe.frustumCulled = false;
    }
    const probe = new Scene();
    probe.add(this.lensingProbe);
    const started = performance.now();
    let job: Promise<void> | null = null;
    try {
      job = this.compileProgramsAsync(probe, LENSING_CAMERA, this.composer.writeBuffer, null);
    } finally {
      probe.remove(this.lensingProbe);
    }
    renderReadiness.note('lensing-program', 'compileCallMs', performance.now() - started);
    if (!job) { this.lensingState = 'unsupported'; return; }
    this.lensingState = 'pending';
    const generation = this.lensingGeneration;
    this.lensingSettled = job.then(() => generation === this.lensingGeneration, () => false);
    job.then(() => {
      if (generation !== this.lensingGeneration) return;
      this.lensingState = 'ready';
      renderReadiness.mark('lensing-program', 'program-ready');
      renderReadiness.note('lensing-program', 'compileMs', performance.now() - started);
    }, () => {
      if (generation === this.lensingGeneration) this.lensingState = 'unsupported';
    });
  }

  get lensingPreparation(): LensingPreparationState { return this.lensingState; }
  /**
   * Settles true when a pending lensing program finishes compiling for the current generation, false when it
   * fails or is superseded; null when nothing is pending.
   */
  get lensingReady(): Promise<boolean> | null { return this.lensingState === 'pending' ? this.lensingSettled : null; }

  /**
   * Whether an eligible lensing pass may draw this frame. While its program is still compiling
   * the pass waits, at most LENSING_DEFER_LIMIT_MS; then first use links synchronously, exactly
   * as before preparation existed. Without parallel compilation nothing waits.
   */
  lensingUsable(now: number): boolean {
    if (this.lensingState === 'ready' || this.lensingState === 'unsupported') {
      this.lensingDeferredSince = 0;
      return true;
    }
    if (this.lensingState === 'idle') this.prepareLensing('first-use');
    if (this.lensingState !== 'pending') return true;
    if (!this.lensingDeferredSince) this.lensingDeferredSince = now;
    return now - this.lensingDeferredSince > LENSING_DEFER_LIMIT_MS;
  }

  render(): void {
    if (this.projectionMode === 'cylindrical') {
      if (this.cylindricalFailure) throw this.cylindricalFailure;
      if (!this.cylindrical) throw new CylindricalRenderFailure('frame', 'renderer unavailable');
      this.cylindrical.render();
    }
    else if (this.useComposer) this.composer!.render();
    else this.renderer.render(this.scene, this.camera);
  }

  projectDirection(direction: Vector3, orientation: Quaternion): { x: number; y: number; visible: boolean } | null {
    if (!this.cylindrical || !this.panorama) return null;
    const physical = projectCylindricalDirection(direction, orientation, this.panorama, this.compositionShiftX,
      this.cylindrical.focal);
    return { x: physical.x * this.width / this.panorama.viewportWidth,
      y: physical.y * this.height / this.panorama.viewportHeight, visible: physical.visible };
  }

  get cylindricalStatus(): object | null {
    return this.cylindricalFailure
      ? { mode: 'cylindrical', failed: true, code: this.cylindricalFailure.code }
      : this.cylindrical?.status ?? null;
  }
  get tileCameras(): readonly Camera[] | undefined { return this.cylindrical?.getSectorCameras(); }

  dispose(): void {
    window.removeEventListener('resize', this.onWindowResize);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onLensingContextChange);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onLensingContextChange);
    this.lensingProbe?.geometry.dispose();
    this.cylindrical?.dispose();
    this.composer?.dispose();
    this.bloom.dispose();
    this.renderer.dispose();
  }
}
