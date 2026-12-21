import {
  CubeCamera, HalfFloatType, LinearFilter, LinearSRGBColorSpace, Matrix3, Matrix4,
  Mesh, NoToneMapping, OrthographicCamera, PerspectiveCamera, PlaneGeometry,
  Quaternion, RGBAFormat, Scene, ShaderMaterial, Vector2, Vector4, WebGLCubeRenderTarget,
  WebGLRenderTarget, type WebGLRenderer,
} from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { CAMERA_FAR_KM, CAMERA_NEAR_KM } from '../core/constants';
import { BlackHolePass } from '../render/BlackHolePass';
import type { ReachPanoramaContract } from './ReachPanorama';
import {
  CYLINDER_BLOOM_GUARD_PX, CYLINDER_HALF_SECTOR_RAD, CYLINDER_MAX_SECTORS,
  CYLINDER_SOURCE_FOV_DEG, alignedBloomRect, cylinderFocal, displaySectorCenters, paddedDisplayRect,
  sectorCenters, validateCylindricalDisplay,
} from './CylindricalGeometry';
import { createCylindricalLensMaterial } from './CylindricalLens';

export class CylindricalRenderFailure extends Error {
  readonly code = 'REACH_CYLINDRICAL_RENDER_FAILURE';
  constructor(stage: string, cause: unknown) {
    super(`Cylindrical renderer failed during ${stage}: ${String(cause)}`);
    this.name = 'CylindricalRenderFailure';
  }
}

const quadVertex = 'varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position,1.0);}';
const halfH = Math.tan(CYLINDER_HALF_SECTOR_RAD);
const halfV = Math.tan(CYLINDER_SOURCE_FOV_DEG * Math.PI / 360);
const warpFragment = `
uniform sampler2D uSources[8]; uniform float uCenters[8]; uniform int uCount;
uniform vec2 uDesktop; uniform float uShift; uniform float uFocal; uniform vec4 uDisplayRect;
uniform float uTanHalfH; uniform float uTanHalfV; varying vec2 vUv;
vec4 sampleSource(int i, vec2 uv) {
  if(i==0)return texture2D(uSources[0],uv); if(i==1)return texture2D(uSources[1],uv);
  if(i==2)return texture2D(uSources[2],uv); if(i==3)return texture2D(uSources[3],uv);
  if(i==4)return texture2D(uSources[4],uv); if(i==5)return texture2D(uSources[5],uv);
  if(i==6)return texture2D(uSources[6],uv); return texture2D(uSources[7],uv);
}
void main() {
  vec2 p=uDisplayRect.xy+vec2(vUv.x,1.0-vUv.y)*uDisplayRect.zw;
  float theta=(p.x-uDesktop.x*0.5-uShift)/uFocal;
  float vertical=(uDesktop.y*0.5-p.y)/uFocal;
  int chosen=0; float best=100.0;
  for(int i=0;i<8;i++)if(i<uCount){float d=abs(theta-uCenters[i]);if(d<best){best=d;chosen=i;}}
  float delta=theta-uCenters[chosen];
  vec2 uv=vec2(0.5+tan(delta)/(2.0*uTanHalfH),
               0.5+vertical/(cos(delta)*2.0*uTanHalfV));
  if(abs(delta)>0.6108652382||any(lessThan(uv,vec2(0.0)))||any(greaterThan(uv,vec2(1.0)))){
    gl_FragColor=vec4(1.0,0.0,1.0,1.0);return;
  }
  gl_FragColor=sampleSource(chosen,uv);
}`;

/** One physical-display renderer. It consumes Engine's scene and authoritative camera pose. */
export class CylindricalRenderer {
  private readonly sectorCamera = new PerspectiveCamera(CYLINDER_SOURCE_FOV_DEG, 1, CAMERA_NEAR_KM, CAMERA_FAR_KM);
  private readonly screenCamera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly screenGeometry = new PlaneGeometry(2, 2);
  private readonly screenScene = new Scene();
  private readonly cropScene = new Scene();
  private readonly lensMaterial: ShaderMaterial;
  private readonly warpMaterial: ShaderMaterial;
  private readonly cropMaterial: ShaderMaterial;
  private readonly lensPass: RenderPass;
  private readonly composer: EffectComposer;
  private readonly cube: WebGLCubeRenderTarget;
  private readonly cubeCamera: CubeCamera;
  private targets: WebGLRenderTarget[] = [];
  private tileCameras: PerspectiveCamera[] = [];
  private centers: number[] = [];
  private targetKey = '';
  private shift = 0;
  private disposed = false;
  private readonly sectorYaw = new Quaternion();
  focal: number;

  constructor(private readonly renderer: WebGLRenderer, private readonly scene: Scene,
    private readonly camera: PerspectiveCamera, private readonly view: ReachPanoramaContract,
    private readonly blackHole: BlackHolePass, private readonly bloom: UnrealBloomPass,
    private readonly guardPhysicalPixels = CYLINDER_BLOOM_GUARD_PX,
    private readonly bloomMipMode: 'native' | 'guard128' | 'grid' = 'native') {
    validateCylindricalDisplay(view);
    if (view.totalPanoramaWidth !== view.virtualDesktopBounds.width
      || view.totalPanoramaHeight !== view.virtualDesktopBounds.height)
      throw new Error('Cylindrical virtual-desktop dimensions disagree');
    const gl = renderer.getContext();
    if (!renderer.capabilities.isWebGL2 || !gl.getExtension('EXT_color_buffer_float'))
      throw new Error('Cylindrical HDR render targets require WebGL2 float color buffers');
    this.focal = cylinderFocal(view.totalPanoramaHeight);
    this.lensMaterial = createCylindricalLensMaterial(blackHole.uniforms);
    this.warpMaterial = new ShaderMaterial({
      uniforms: {
        uSources: { value: Array(8).fill(null) }, uCenters: { value: Array(8).fill(0) },
        uCount: { value: 0 }, uDesktop: { value: new Vector2() }, uShift: { value: 0 },
        uFocal: { value: 1 }, uDisplayRect: { value: new Vector4() },
        uTanHalfH: { value: halfH }, uTanHalfV: { value: halfV },
      },
      depthTest: false, depthWrite: false, vertexShader: quadVertex, fragmentShader: warpFragment,
    });
    this.cropMaterial = new ShaderMaterial({
      uniforms: { tDiffuse: { value: null }, uCrop: { value: new Vector4() } },
      depthTest: false, depthWrite: false, vertexShader: quadVertex,
      fragmentShader: `uniform sampler2D tDiffuse; uniform vec4 uCrop; varying vec2 vUv;
        void main(){gl_FragColor=texture2D(tDiffuse,uCrop.xy+vUv*uCrop.zw);}`,
    });
    this.screenScene.add(new Mesh(this.screenGeometry, this.warpMaterial));
    this.cropScene.add(new Mesh(this.screenGeometry, this.cropMaterial));
    this.lensPass = new RenderPass(this.screenScene, this.screenCamera);
    // The panorama stage is a full-screen color pass; no scene depth is read here.
    this.composer = new EffectComposer(renderer, new WebGLRenderTarget(1, 1, {
      type: HalfFloatType, depthBuffer: false,
    }));
    this.composer.renderToScreen = false;
    this.composer.addPass(this.lensPass);
    this.composer.addPass(bloom);
    this.composer.addPass(new OutputPass());
    this.cube = new WebGLCubeRenderTarget(512, {
      type: HalfFloatType, depthBuffer: true, generateMipmaps: false,
      minFilter: LinearFilter, magFilter: LinearFilter,
    });
    this.cube.texture.colorSpace = LinearSRGBColorSpace;
    this.cubeCamera = new CubeCamera(CAMERA_NEAR_KM, CAMERA_FAR_KM, this.cube);
    try { this.resize(); }
    catch (error) { this.dispose(); throw new CylindricalRenderFailure('initial allocation', error); }
  }

  setCompositionShift(shift: number): void { this.shift = shift; }

  private postRect() {
    return this.bloomMipMode === 'grid'
      ? alignedBloomRect(this.view, this.guardPhysicalPixels)
      : paddedDisplayRect(this.view, this.guardPhysicalPixels);
  }

  setVerticalFov(deg: number): void {
    if (!(deg >= 20 && deg <= 110)) throw new Error('Invalid cylindrical vertical FOV');
    this.focal = cylinderFocal(this.view.totalPanoramaHeight, deg);
    this.targetKey = '';
  }

  /** Allocation estimate covers color/depth sector targets, cube, and composer pair only. */
  get allocationEstimateBytes(): number {
    const sectors = this.targets.reduce((sum, t) => sum + t.width * t.height * 12, 0);
    const cube = 6 * this.cube.width * this.cube.height * 12;
    const pair = 2 * this.composer.readBuffer.width * this.composer.readBuffer.height * 8;
    return sectors + cube + pair;
  }

  get status(): object {
    return { mode: 'cylindrical', sectors: this.centers.length,
      sectorCentersDeg: this.centers.map(c => c * 180 / Math.PI),
      sectorTargets: this.targets.map(t => [t.width, t.height]),
      cubeFace: this.cube.width,
      postTarget: [this.composer.readBuffer.width, this.composer.readBuffer.height],
      postRect: this.postRect(),
      output: [this.renderer.domElement.width, this.renderer.domElement.height],
      guardPhysicalPixels: this.guardPhysicalPixels,
      bloomMipMode: this.bloomMipMode,
      bloomBrightTarget: [this.bloom.renderTargetBright.width, this.bloom.renderTargetBright.height],
      bloomMipTargets: this.bloom.renderTargetsHorizontal.map(t => [t.width, t.height]),
      calculatedPrincipalBytes: this.allocationEstimateBytes };
  }

  /** Frusta for tile LOD. These poses are derived from the one authoritative camera. */
  getSectorCameras(): readonly PerspectiveCamera[] {
    this.ensureSectors();
    while (this.tileCameras.length < this.centers.length)
      this.tileCameras.push(new PerspectiveCamera(CYLINDER_SOURCE_FOV_DEG, this.sectorCamera.aspect,
        CAMERA_NEAR_KM, CAMERA_FAR_KM));
    this.tileCameras.length = this.centers.length;
    for (let i = 0; i < this.centers.length; i++) {
      const c = this.tileCameras[i];
      c.fov = CYLINDER_SOURCE_FOV_DEG;
      c.aspect = this.sectorCamera.aspect;
      c.updateProjectionMatrix();
      c.position.copy(this.camera.position);
      c.quaternion.copy(this.camera.quaternion).multiply(
        this.sectorYaw.setFromAxisAngle(c.up.set(0, 1, 0), -this.centers[i]));
      c.updateMatrixWorld();
    }
    return this.tileCameras;
  }

  resize(): void {
    if (this.disposed) throw new Error('Cylindrical renderer is disposed');
    const scaleX = this.renderer.domElement.width / this.view.viewportWidth;
    const scaleY = this.renderer.domElement.height / this.view.viewportHeight;
    if (!(scaleX > 0) || Math.abs(scaleX - scaleY) > 0.002)
      throw new Error('Cylindrical output does not match the physical display aspect');
    if (this.bloomMipMode === 'grid' && Math.abs(scaleX - 1) > 0.002)
      throw new Error('Virtual bloom grid requires one output pixel per physical display pixel');
    const padded = this.postRect();
    const pw = Math.round(padded.width * scaleX);
    const ph = Math.round(padded.height * scaleY);
    if (Math.max(pw, ph) > this.renderer.capabilities.maxTextureSize)
      throw new Error('Cylindrical post target exceeds MAX_TEXTURE_SIZE');
    this.composer.setPixelRatio(1);
    this.composer.setSize(pw, ph);
    if (this.bloomMipMode === 'guard128') {
      const comparison = paddedDisplayRect(this.view, CYLINDER_BLOOM_GUARD_PX);
      this.bloom.setSize(Math.round(comparison.width * scaleX),
        Math.round(comparison.height * scaleY));
    }
    this.targetKey = '';
  }

  private ensureSectors(): void {
    const all = sectorCenters(this.view.totalPanoramaWidth, this.focal, this.shift);
    const padded = this.postRect();
    const scale = this.renderer.domElement.width / this.view.viewportWidth;
    const sourceH = Math.ceil(2 * this.focal * halfV * scale);
    const sourceW = Math.ceil(2 * this.focal * halfH * scale);
    const expanded = { ...this.view,
      viewportOffsetX: padded.x, viewportOffsetY: padded.y,
      viewportWidth: padded.width, viewportHeight: padded.height };
    const selected = displaySectorCenters(all, expanded, this.focal, this.shift);
    if (selected.length < 1 || selected.length > CYLINDER_MAX_SECTORS
      || Math.max(sourceW, sourceH) > this.renderer.capabilities.maxTextureSize)
      throw new Error('Cylindrical sector coverage exceeds renderer capacity');
    const key = `${selected.length}:${sourceW}:${sourceH}`;
    if (key !== this.targetKey) {
      const next: WebGLRenderTarget[] = [];
      try {
        for (let i = 0; i < selected.length; i++) {
          const t = new WebGLRenderTarget(sourceW, sourceH, {
            format: RGBAFormat, type: HalfFloatType, depthBuffer: true, stencilBuffer: false,
            samples: Math.min(4, this.renderer.capabilities.maxSamples),
          });
          t.texture.colorSpace = LinearSRGBColorSpace;
          next.push(t);
        }
      } catch (error) { next.forEach(t => t.dispose()); throw error; }
      this.targets.forEach(t => t.dispose());
      this.targets = next;
      this.targetKey = key;
    }
    this.centers = selected;
    this.sectorCamera.aspect = sourceW / sourceH;
    this.sectorCamera.updateProjectionMatrix();
  }

  render(): void {
    if (this.disposed) throw new Error('Cylindrical renderer is disposed');
    try { this.renderFrame(); }
    catch (error) { this.dispose(); throw new CylindricalRenderFailure('frame', error); }
  }

  private renderFrame(): void {
    this.ensureSectors();
    const oldTone = this.renderer.toneMapping;
    const oldTarget = this.renderer.getRenderTarget();
    const oldAutoClear = this.renderer.autoClear;
    const pose = this.camera.quaternion;
    try {
      this.renderer.toneMapping = NoToneMapping;
      this.renderer.autoClear = true;
      this.sectorCamera.position.copy(this.camera.position);
      for (let i = 0; i < this.centers.length; i++) {
        this.sectorCamera.quaternion.copy(pose).multiply(
          this.sectorYaw.setFromAxisAngle(this.sectorCamera.up.set(0, 1, 0), -this.centers[i]));
        this.sectorCamera.updateMatrixWorld();
        this.renderer.setRenderTarget(this.targets[i]);
        this.renderer.clear();
        this.renderer.render(this.scene, this.sectorCamera);
      }
      if (this.blackHole.enabled) this.cubeCamera.update(this.renderer, this.scene);
      this.renderer.toneMapping = oldTone;
      const textures = Array.from({ length: CYLINDER_MAX_SECTORS }, (_, i) =>
        this.targets[i]?.texture ?? this.targets[0].texture);
      const centers = Array.from({ length: CYLINDER_MAX_SECTORS }, (_, i) => this.centers[i] ?? 0);
      const padded = this.postRect();
      for (const material of [this.warpMaterial, this.lensMaterial]) {
        const u = material.uniforms;
        u.uSources.value = textures;
        u.uCenters.value = centers;
        u.uCount.value = this.centers.length;
        (u.uDesktop.value as Vector2).set(this.view.totalPanoramaWidth, this.view.totalPanoramaHeight);
        u.uShift.value = this.shift;
        u.uFocal.value = this.focal;
        (u.uDisplayRect.value as Vector4).set(padded.x, padded.y, padded.width, padded.height);
      }
      if (this.blackHole.enabled) {
        const u = this.lensMaterial.uniforms;
        u.uFallbackCube.value = this.cube.texture;
        (u.uCameraRotation.value as Matrix3).setFromMatrix4(new Matrix4().makeRotationFromQuaternion(pose));
        u.uBHEnabled.value = 1;
      }
      (this.screenScene.children[0] as Mesh).material = this.blackHole.enabled ? this.lensMaterial : this.warpMaterial;
      this.lensPass.scene = this.screenScene;
      this.renderer.setScissorTest(false);
      this.composer.render();
      const pw = padded.width, ph = padded.height;
      const u = this.cropMaterial.uniforms;
      u.tDiffuse.value = this.composer.readBuffer.texture;
      (u.uCrop.value as Vector4).set(
        (this.view.viewportOffsetX - padded.x) / pw,
        (padded.y + ph - this.view.viewportOffsetY - this.view.viewportHeight) / ph,
        this.view.viewportWidth / pw, this.view.viewportHeight / ph);
      this.renderer.setRenderTarget(null);
      this.renderer.render(this.cropScene, this.screenCamera);
    } finally {
      this.renderer.toneMapping = oldTone;
      this.renderer.autoClear = oldAutoClear;
      this.renderer.setRenderTarget(oldTarget);
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.targets.forEach(t => t.dispose());
    this.targets = [];
    this.cube.dispose();
    this.composer.dispose();
    this.screenGeometry.dispose();
    this.lensMaterial.dispose();
    this.warpMaterial.dispose();
    this.cropMaterial.dispose();
  }
}
