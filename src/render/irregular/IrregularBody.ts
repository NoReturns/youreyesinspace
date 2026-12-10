import {
  BufferAttribute, BufferGeometry, DepthTexture, LessCompare, LinearFilter, Matrix4, Mesh, OrthographicCamera, Quaternion, Scene,
  ShaderMaterial, UnsignedIntType, Vector3, WebGLRenderTarget, type IUniform, type WebGLRenderer,
} from 'three';
import { makeIrregularMaterial, type IrregularSkin } from './material';
import { makeDustJets } from './jets';
import { meshIrregularShape, type IrregularMeshData } from './mesh';
import { IRREGULAR_SHAPES, type IrregularShapeId } from './shapes';
import { renderReadiness } from '../RenderReadiness';

/** What a body view needs from the engine. */
export interface IrregularHost {
  renderer: WebGLRenderer;
  /** Compiles a scene's programs away from the frame. Null where that is unsupported. */
  prepareEncounterProgram(probe: Scene): Promise<void> | null;
}

const SHADOW_SIZE = 2560;
const toUnit = new Matrix4().makeScale(.5, .5, .5).premultiply(new Matrix4().makeTranslation(.5, .5, .5));

/**
 * An opaque body with its own authored geometry and shadows cast on itself. The spheroid renderer is untouched:
 * a view uses this only for a body whose data names a shape. All GPU resources belong to this object.
 */
export class IrregularBody {
  mesh: Mesh<BufferGeometry, ShaderMaterial> | null = null;
  private jets: ReturnType<typeof makeDustJets> | null = null;
  /** Milliseconds spent building geometry, for review. */
  buildMs = 0;
  private worker: Worker | null = null;
  private timer = 0;
  private readonly started = performance.now();
  private emerging = 0;
  private ready = false;
  private settleReady!: (drawable: boolean) => void;
  /**
   * Settles once the surface can be drawn (true), or with false when the body is disposed first, so a
   * waiter is released without mistaking an unavailable shape for a ready one (Stage 04A-R initial readiness).
   */
  readonly whenReady = new Promise<boolean>((resolve) => { this.settleReady = resolve; });
  private disposed = false;
  private readonly half: Vector3;
  private readonly shadowScene = new Scene();
  private readonly shadowCamera = new OrthographicCamera();
  private readonly shadowMaterial = new ShaderMaterial({
    vertexShader: 'void main() { gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'void main() { gl_FragColor = vec4(1.0); }', colorWrite: false,
  });
  private readonly target: WebGLRenderTarget;
  private readonly sun = new Vector3(0, 0, 0);
  private readonly light: Record<string, IUniform>;

  constructor(readonly id: IrregularShapeId, private readonly skin: IrregularSkin, private readonly lit: Record<string, IUniform>,
    private readonly host: IrregularHost) {
    this.half = new Vector3(...IRREGULAR_SHAPES[id].half);
    const depth = new DepthTexture(SHADOW_SIZE, SHADOW_SIZE, UnsignedIntType);
    depth.compareFunction = LessCompare;
    depth.minFilter = depth.magFilter = LinearFilter;
    this.target = new WebGLRenderTarget(SHADOW_SIZE, SHADOW_SIZE, { depthTexture: depth });
    this.light = { toLight: { value: new Matrix4() }, lightStep: { value: 0 }, sunLocal: { value: this.sun },
      shadowDepth: { value: depth }, shadowSize: { value: SHADOW_SIZE } };
    this.shadowCamera.matrixAutoUpdate = false;
    renderReadiness.reset(`irregular:${id}`);
    renderReadiness.mark(`irregular:${id}`, 'requested');
    try {
      this.worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
      this.worker.onmessage = ({ data }: MessageEvent<IrregularMeshData>) => this.adopt(data);
      this.worker.onerror = () => this.finish();
      this.worker.postMessage(id);
    } catch { this.finish(); }
  }

  /** The worker should have answered long ago. */
  get overdue(): boolean { return performance.now() - this.started > 20_000; }

  /** Bring the light up from now. Used when the shape was not ready before the body was close. */
  emerge(): void { this.emerging = performance.now(); }
  get light01(): number {
    const t = this.emerging ? Math.min(1, (performance.now() - this.emerging) / 1200) : 1;
    return t * t * (3 - 2 * t);
  }

  /** Build at once. A last resort, because it stops the picture: only where no worker runs or it never answers. */
  finish(): void {
    if (!this.mesh && !this.disposed) this.adopt(meshIrregularShape(IRREGULAR_SHAPES[this.id]));
    if (!this.ready && !this.disposed) {
      // The synchronous fallback is drawable now: record it like the other settle reasons, so observation
      // readiness (which needs program-ready) is not left unestablished on the missing-worker path.
      renderReadiness.mark(`irregular:${this.id}`, 'program-ready');
      renderReadiness.note(`irregular:${this.id}`, 'programReason', 'finish');
    }
    this.ready = true;
    this.settleReady(!this.disposed);
  }

  /** The surface is compiled and can be drawn. */
  get visible(): boolean { return this.ready; }

  private adopt(data: IrregularMeshData): void {
    this.worker?.terminate();
    this.worker = null;
    if (this.disposed || this.mesh) return;
    this.buildMs = performance.now() - this.started;
    renderReadiness.mark(`irregular:${this.id}`, 'cpu-ready');
    renderReadiness.note(`irregular:${this.id}`, 'buildMs', this.buildMs);
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(data.position, 3));
    geometry.setAttribute('shape', new BufferAttribute(data.normal, 4, true));
    geometry.setAttribute('paint', new BufferAttribute(data.paint, 4, true));
    geometry.setIndex(new BufferAttribute(data.index, 1));
    const mesh = new Mesh(geometry, makeIrregularMaterial(this.skin, this.lit, this.light));
    mesh.frustumCulled = false;
    this.mesh = mesh;
    const caster = new Mesh(geometry, this.shadowMaterial);
    caster.frustumCulled = false;
    this.shadowScene.add(caster);
    if (this.skin.jets) mesh.add(this.jets = makeDustJets(this.skin.jets, this.light, this.lit.uAlpha));
    const probe = new Scene();
    probe.add(mesh);
    const work = this.host.prepareEncounterProgram(probe);
    probe.remove(mesh);
    const adopted = performance.now();
    const settle = (reason: string): void => {
      if (this.ready || this.disposed) return;
      this.ready = true;
      this.settleReady(true);
      renderReadiness.mark(`irregular:${this.id}`, 'program-ready');
      renderReadiness.note(`irregular:${this.id}`, 'programMs', performance.now() - adopted);
      renderReadiness.note(`irregular:${this.id}`, 'programReason', reason);
    };
    if (!work) { settle('synchronous'); return; }
    this.timer = window.setTimeout(() => settle('timeout'), 4000);
    void work.catch(() => {}).then(() => { window.clearTimeout(this.timer); settle('compiled'); });
  }

  /** Draw the shadow map for the Sun's direction in world axes. Call before the main pass. */
  castShadows(sunWorld: Vector3, rotation: Quaternion): void {
    if (!this.mesh) return;
    const sun = sunWorld.clone().applyQuaternion(rotation.clone().invert()).normalize();
    if (sun.distanceToSquared(this.sun) < 1e-14) return;
    this.sun.copy(sun);
    const camera = this.shadowCamera, { x, y, z } = this.half;
    const side = new Vector3(0, 1, 0).cross(sun).normalize(), up = sun.clone().cross(side);
    const span = (v: Vector3) => Math.abs(v.x) * x + Math.abs(v.y) * y + Math.abs(v.z) * z;
    const width = span(side), height = span(up), depth = span(sun);
    camera.left = -width; camera.right = width; camera.top = height; camera.bottom = -height;
    camera.near = 0; camera.far = depth * 2;
    camera.updateProjectionMatrix();
    camera.matrixWorld.makeBasis(side, up, sun).setPosition(sun.clone().multiplyScalar(depth));
    camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    camera.matrixWorldAutoUpdate = false;
    (this.light.toLight.value as Matrix4).multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).premultiply(toUnit);
    this.light.lightStep.value = 2 * Math.max(width, height) / SHADOW_SIZE;
    const { renderer } = this.host;
    const previous = renderer.getRenderTarget(), autoClear = renderer.autoClear;
    renderer.autoClear = true;
    renderer.setRenderTarget(this.target);
    renderer.render(this.shadowScene, camera);
    renderer.setRenderTarget(previous);
    renderer.autoClear = autoClear;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.settleReady(false);
    this.worker?.terminate();
    this.worker = null;
    window.clearTimeout(this.timer);
    this.mesh?.removeFromParent();
    this.jets?.geometry.dispose();
    this.jets?.material.dispose();
    this.mesh?.geometry.dispose();
    this.mesh?.material.dispose();
    this.shadowMaterial.dispose();
    this.target.depthTexture?.dispose();
    this.target.dispose();
  }
}
