import {
  BufferAttribute, BufferGeometry, DepthTexture, Group, LessCompare, LinearFilter, Matrix3, Matrix4, Mesh, OrthographicCamera, Quaternion,
  Scene, ShaderMaterial, UnsignedIntType, Vector3, WebGLRenderTarget, type IUniform,
} from 'three';
import type { IrregularHost } from '../irregular/IrregularBody';
import { renderReadiness } from '../RenderReadiness';
import { makeCasterMaterial, makeSmallBodyMaterial } from './material';
import { SMALL_BODIES, type SmallBodyId } from './skins';
import type { SmallBodyMesh } from './worker';
import { Dust, type DustState } from './dust';
import { OrbitingRings } from './rings';
import { Coma } from '../comet/Coma';

/** Where each member of the scene is and how it is turned. Rings take the turn of the member after the last body. */
export interface SmallBodyState {
  readonly pole: Vector3;
  readonly members: readonly { readonly offset: Vector3; readonly rotation: Quaternion }[];
  readonly dust?: DustState;
  /** Scene axes, for a comet's coma and tails, which are laid out in them. */
  readonly frame?: Quaternion;
  /** Scene clock. Ring particles keep their own orbits. */
  readonly seconds: number;
}
interface Member {
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>; readonly caster: Mesh<BufferGeometry, ShaderMaterial>;
  readonly low: Vector3; readonly high: Vector3; readonly reach: number;
  readonly light: Record<string, IUniform>; readonly target: WebGLRenderTarget;
  /** Placement when the shadow map was last drawn. */
  drawn: string;
}

const SHADOW_SIZE = 2560;
const toUnit = new Matrix4().makeScale(.5, .5, .5).premultiply(new Matrix4().makeTranslation(.5, .5, .5));

/**
 * One or two prepared solid bodies, with shadows on themselves and on each other, and optional thin rings. The shapes
 * are read from files built beforehand. This object owns all GPU resources and gives them back when the visit is over.
 */
export class SmallBody {
  readonly group = new Group();
  private readonly members: Member[] = [];
  private swarm: OrbitingRings | null = null;
  private dust: Dust | null = null;
  private coma: Coma | null = null;
  private readonly ringUniforms = { pole: { value: new Vector3(0, 1, 0) }, toBody: { value: new Matrix3() } };
  private readonly shadowScene = new Scene();
  private readonly shadowCamera = new OrthographicCamera();
  private readonly workers: Worker[] = [];
  private readonly started = performance.now();
  private timer = 0;
  private emerging = 0;
  private disposed = false;
  private settled = false;
  /** Compiled and ready to draw. Stays false when a file is missing, and the plain catalogue spheroid then remains. */
  ready = false;
  private settleReady!: (drawable: boolean) => void;
  readonly whenReady = new Promise<boolean>(resolve => { this.settleReady = resolve; });
  readonly subject: string;
  get whenSettled(): boolean { return this.settled; }

  constructor(readonly id: SmallBodyId, private readonly lit: Record<string, IUniform>, private readonly host: IrregularHost, base: string) {
    this.subject = 'irregular:' + id;
    this.shadowCamera.matrixAutoUpdate = false;
    this.shadowCamera.matrixWorldAutoUpdate = false;
    renderReadiness.reset(this.subject);
    renderReadiness.mark(this.subject, 'requested');
    const load = (body: string) => new Promise<SmallBodyMesh>((resolve, reject) => {
      const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
      this.workers.push(worker);
      worker.onmessage = ({ data }: MessageEvent<SmallBodyMesh>) => { worker.terminate(); resolve(data); };
      worker.onerror = event => { event.preventDefault(); worker.terminate(); reject(new Error(event.message)); };
      worker.postMessage({ body, url: new URL(`${base}reach-smallbodies/${body}.bin`, document.baseURI).href });
    });
    const comet = SMALL_BODIES[id].comet;
    const field = comet ? Coma.load(comet, base) : Promise.resolve(null);
    Promise.all([Promise.all(SMALL_BODIES[id].meshes.map(load)), field]).then(([meshes, grains]) => this.adopt(meshes, grains), error => {
      if (this.disposed) return;
      console.warn('Reach body unavailable', id, error);
      this.settle(false);
    });
  }

  private settle(drawable: boolean): void {
    if (this.settled) return;
    this.settled = true;
    this.ready = drawable;
    this.settleReady(drawable);
  }
  /** Bring the light up from now. Used when the shape was not ready before the body was close. */
  emerge(): void { this.emerging = performance.now(); }
  get light01(): number {
    const t = this.emerging ? Math.min(1, (performance.now() - this.emerging) / 1200) : 1;
    return t * t * (3 - 2 * t);
  }

  private adopt(meshes: readonly SmallBodyMesh[], grains: ArrayBuffer | null = null): void {
    if (this.disposed) return;
    const design = SMALL_BODIES[this.id];
    renderReadiness.mark(this.subject, 'cpu-ready');
    renderReadiness.note(this.subject, 'buildMs', performance.now() - this.started);
    for (const [i, data] of meshes.entries()) {
      const geometry = new BufferGeometry();
      geometry.setAttribute('position', new BufferAttribute(data.position, 4, true));
      geometry.setAttribute('facing', new BufferAttribute(data.normal, 2, true));
      geometry.setAttribute('paint', new BufferAttribute(data.paint, 4, true));
      geometry.setIndex(new BufferAttribute(data.index, 1));
      const low = new Vector3(...data.low), high = new Vector3(...data.high);
      const size = design.shadows?.[i] ?? SHADOW_SIZE;
      const depth = new DepthTexture(size, size, UnsignedIntType);
      depth.compareFunction = LessCompare;
      depth.minFilter = depth.magFilter = LinearFilter;
      const light: Record<string, IUniform> = { low: { value: low }, span: { value: high.clone().sub(low) }, toLight: { value: new Matrix4() },
        lightStep: { value: 0 }, sunLocal: { value: new Vector3(0, 1, 0) }, shadowDepth: { value: depth }, shadowSize: { value: size } };
      const mesh = new Mesh(geometry, makeSmallBodyMaterial(design.skins[i], this.lit, light));
      const caster = new Mesh(geometry, makeCasterMaterial(light));
      mesh.frustumCulled = caster.frustumCulled = false;
      caster.matrixAutoUpdate = false;
      this.group.add(mesh);
      this.shadowScene.add(caster);
      this.members.push({ mesh, caster, low, high, light, drawn: '', target: new WebGLRenderTarget(size, size, { depthTexture: depth }),
        reach: Math.max(low.length(), high.length(), new Vector3().copy(low).negate().max(high).length()) });
    }
    if (design.rings) {
      this.swarm = new OrbitingRings(design.rings, this.lit, this.ringUniforms);
      this.group.add(this.swarm.mesh);
    }
    if (design.dust) {
      const { low, high } = this.members[design.dust.member];
      this.dust = new Dust(design.dust, this.lit, high.clone().sub(low).multiplyScalar(.5));
      this.group.add(this.dust.mesh);
    }
    if (design.comet && grains) {
      const { low, high } = this.members[0];
      this.coma = new Coma(design.comet, grains, this.lit, high.clone().sub(low).multiplyScalar(.5));
      this.group.add(...this.coma.meshes);
    }
    const probe = new Scene();
    probe.add(this.group);
    const work = this.host.prepareEncounterProgram(probe);
    probe.remove(this.group);
    const adopted = performance.now();
    const done = (reason: string): void => {
      if (this.settled || this.disposed) return;
      window.clearTimeout(this.timer);
      renderReadiness.mark(this.subject, 'program-ready');
      renderReadiness.note(this.subject, 'programMs', performance.now() - adopted);
      renderReadiness.note(this.subject, 'programReason', reason);
      this.settle(true);
    };
    if (!work) { done('synchronous'); return; }
    this.timer = window.setTimeout(() => done('timeout'), 4000);
    void work.catch(() => {}).then(() => done('compiled'));
  }

  /** Place everything for this frame and renew the shadow maps. `toSun` is a unit vector in scene axes. */
  update(state: SmallBodyState, toSun: Vector3): void {
    this.members.forEach(({ mesh }, i) => {
      mesh.position.copy(state.members[i].offset);
      mesh.quaternion.copy(state.members[i].rotation);
    });
    if (this.swarm) {
      this.swarm.update(state.seconds);
      this.swarm.mesh.quaternion.copy(state.members[this.members.length].rotation);
      this.ringUniforms.pole.value.copy(state.pole);
      this.ringUniforms.toBody.value.setFromMatrix4(new Matrix4().makeRotationFromQuaternion(state.members[0].rotation.clone().invert()));
    }
    for (const member of this.members) this.castShadows(member, toSun);
    this.dust?.update(state.dust, this.members[SMALL_BODIES[this.id].dust!.member].mesh, toSun);
    if (this.coma && state.frame) this.coma.update(state.seconds, state.frame, this.members[0].mesh, toSun);
  }
  /** Show or hide the solid nucleus alone. A comet's coma stays when the nucleus is smaller than a pixel. */
  set nucleusVisible(shown: boolean) { for (const { mesh } of this.members) mesh.visible = shown; }

  /** One map for each body, holding the body itself and whatever stands between it and the Sun. */
  private castShadows(receiver: Member, toSun: Vector3): void {
    const { mesh, low, high, light } = receiver, home = mesh.position, back = mesh.quaternion.clone().invert();
    const sun = toSun.clone().applyQuaternion(back).normalize();
    const casters = this.members.filter(other => {
      if (other === receiver) return true;
      const gap = other.mesh.position.clone().sub(home), along = gap.dot(toSun);
      return along > 0 && gap.addScaledVector(toSun, -along).length() < other.reach + receiver.reach;
    });
    const key = [sun.x, sun.y, sun.z, ...casters.flatMap(c => c === receiver ? [] : [...c.mesh.position.toArray(), ...c.mesh.quaternion.toArray()])]
      .map(v => v.toFixed(7)).join();
    if (key === receiver.drawn) return;
    receiver.drawn = key;
    const camera = this.shadowCamera, half = high.clone().sub(low).multiplyScalar(.5), centre = low.clone().add(half);
    const side = new Vector3(Math.abs(sun.y) > .95 ? 1 : 0, Math.abs(sun.y) > .95 ? 0 : 1, 0).cross(sun).normalize(), up = sun.clone().cross(side);
    const span = (v: Vector3) => Math.abs(v.x) * half.x + Math.abs(v.y) * half.y + Math.abs(v.z) * half.z;
    const width = span(side), height = span(up), deep = span(sun);
    // Bodies farther toward the Sun are pressed onto the near plane by lifting it above them.
    const lift = Math.max(deep, ...casters.map(c => c === receiver ? 0
      : c.mesh.position.clone().sub(home).applyQuaternion(back).sub(centre).dot(sun) + c.reach));
    camera.left = -width; camera.right = width; camera.top = height; camera.bottom = -height;
    camera.near = 0; camera.far = lift + deep;
    camera.updateProjectionMatrix();
    camera.matrixWorld.makeBasis(side, up, sun).setPosition(sun.clone().multiplyScalar(lift).add(centre));
    camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    (light.toLight.value as Matrix4).multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).premultiply(toUnit);
    (light.sunLocal.value as Vector3).copy(sun);
    light.lightStep.value = 2 * Math.max(width, height) / (light.shadowSize.value as number);
    for (const other of this.members) {
      other.caster.visible = casters.includes(other);
      other.caster.matrix.compose(other.mesh.position.clone().sub(home).applyQuaternion(back), back.clone().multiply(other.mesh.quaternion), new Vector3(1, 1, 1));
      other.caster.matrixWorldNeedsUpdate = true;
    }
    const { renderer } = this.host, previous = renderer.getRenderTarget(), autoClear = renderer.autoClear;
    renderer.autoClear = true;
    renderer.setRenderTarget(receiver.target);
    renderer.render(this.shadowScene, camera);
    renderer.setRenderTarget(previous);
    renderer.autoClear = autoClear;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.settle(false);
    for (const worker of this.workers) worker.terminate();
    window.clearTimeout(this.timer);
    this.group.removeFromParent();
    for (const { mesh, caster, target } of this.members) {
      mesh.geometry.dispose();
      mesh.material.dispose();
      caster.material.dispose();
      target.depthTexture?.dispose();
      target.dispose();
    }
    this.swarm?.dispose();
    this.dust?.dispose();
    this.coma?.dispose();
  }
}
