import {
  ACESFilmicToneMapping, Color, PerspectiveCamera, SRGBColorSpace, Scene, Vector2, WebGLRenderer,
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
import type { Camera, Vector3, Quaternion } from 'three';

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

  prepareEncounterProgram(probe: Scene): Promise<void> | null {
    const renderer = this.renderer;
    if (this.projectionMode !== 'rectilinear' || renderer.getContext().isContextLost()
      || !renderer.extensions.has('KHR_parallel_shader_compile')) return null;

    // RenderPass draws the scene into the composer's read buffer. The target
    // changes Three's output-color and tone-mapping program parameters.
    const previous = renderer.getRenderTarget();
    try {
      renderer.setRenderTarget(this.useComposer ? this.composer!.readBuffer : null);
      return renderer.compileAsync(probe, this.camera, this.scene).then(() => {});
    } finally {
      renderer.setRenderTarget(previous);
    }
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
    this.cylindrical?.dispose();
    this.composer?.dispose();
    this.bloom.dispose();
    this.renderer.dispose();
  }
}
