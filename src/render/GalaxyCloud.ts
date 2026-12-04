import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Points, Scene, ShaderMaterial, Vector3, Vector4,
} from 'three';
import type { Engine } from '../core/Engine';
import { SKY_RADIUS_KM } from '../core/constants';
import { Rng } from '../gen/SystemGenerator';
import { GalaxyModel, POPULATION_COLOR } from '../galaxy/GalaxyModel';
import { PROCEDURAL_TINT } from './ProcStarPoints';
import { Shaders } from './shaders';

const _local = new Vector3();

/**
 * Near/inside-galaxy representation: a few hundred thousand unresolved "star blobs" sampled
 * from the analytic model. Replaces the sprite when the camera gets within ~12 radii and is
 * itself replaced by procedural stars in the camera's immediate neighbourhood.
 */
export class GalaxyCloud {
  /** brightness gain of the unresolved star light (tuned so the Milky Way band reads like the real sky) */
  static gain = 0.008;
  readonly points: Points;
  readonly blobRadius: number;
  private readonly mat: ShaderMaterial;
  readonly center = new Vector3();
  private preparing = false;
  private disposed = false;

  constructor(readonly galaxyIndex: number, readonly model: GalaxyModel, scene: Scene, count: number, maxPointPx: number,
    private readonly opticalDust?: 'needle' | 'sombrero') {
    const rng = new Rng(model.p.seed ^ 0x9e3779b9);
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const w = new Float32Array(count);
    const v = new Vector3();
    for (let i = 0; i < count; i++) {
      const pop = model.sample(rng, v);
      let opticalWeight = 1;
      if (opticalDust === 'sombrero') {
        const radius = Math.hypot(v.x,v.z,pop === 'bulge' ? v.y/.7 : 0) / model.radius;
        const edge = pop === 'bulge' ? .6 : 1.3;
        // The base sampler caps the outer tail onto a single radius. Spread
        // those points in a low-brightness tail to avoid a sharp halo rim.
        if (radius >= edge - 1e-6) {
          const tail = Math.abs(Math.sin(i * 12.9898));
          v.multiplyScalar(.65 + .58 * tail);
          opticalWeight = .22 * (1 - .73 * tail);
        }
        if (pop === 'bulge') v.multiplyScalar(1 + .95 * Math.min(radius, .61));
      }
      pos[i * 3] = v.x; pos[i * 3 + 1] = v.y; pos[i * 3 + 2] = v.z;
      const c = POPULATION_COLOR[pop];
      const j = rng.range(0.9, 1.1);
      col[i * 3] = c[0] * j; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2] / j;
      w[i] = pop === 'bulge' ? 1.3 : pop === 'hii' ? 1.5 : pop === 'arm' ? 1.15 : 1.0;
      w[i] *= rng.range(0.6, 1.4) * opticalWeight;
    }
    this.blobRadius = model.radius / 140;
    // per-blob alpha: total light ∝ L/N, spread over the blob area
    const alpha = GalaxyCloud.gain * (model.luminosity / count) / (this.blobRadius * this.blobRadius);
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(pos, 3));
    geo.setAttribute('color', new BufferAttribute(col, 3));
    geo.setAttribute('weight', new BufferAttribute(w, 1));
    this.mat = new ShaderMaterial({
      vertexShader: Shaders.galaxyCloudVert,
      fragmentShader: Shaders.pointsFrag,
      defines: { STAR_POINTS: 1, ADAPTIVE_CLOUD_POINTS: 1,
        ...(opticalDust ? { REACH_OPTICAL_DUST: opticalDust === 'sombrero' ? 2 : 1 } : {}) },
      uniforms: {
        uBasis: { value: model.basis },
        uCenterRel: { value: new Vector3() },
        uPixelRatio: { value: 1 },
        uSkyRadius: { value: SKY_RADIUS_KM * 0.985 },
        uPxPerRad: { value: 1000 },
        uBlobRadius: { value: this.blobRadius },
        uAlpha: { value: alpha },
        uFade: { value: 1 },
        uMaxPx: { value: maxPointPx },
        uExtinction: { value: 0 },
        ...(opticalDust ? { uOpticalCamera: { value: new Vector3() }, uOpticalRadius: { value: model.radius } } : {}),
        uSoftness: { value: 1.0 },
        uTint: { value: new Vector4(...PROCEDURAL_TINT, 0) },
      },
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
    });
    this.points = new Points(geo, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = -12;
    scene.add(this.points);
    this.center.copy(model.center);
  }

  prepare(engine: Engine): void {
    const probe = new Scene();
    probe.add(new Points(this.points.geometry,this.mat));
    const job = engine.prepareEncounterProgram(probe);
    if (!job) return;
    this.preparing = true;
    this.points.visible = false;
    const ready = () => {
      probe.clear();
      if (!this.disposed) this.preparing = false;
    };
    void job.then(ready,ready);
  }

  /** @param camPc camera (scene pc) */
  update(camPc: Vector3, pxPerRad: number, pixelRatio: number, visible: boolean, opacity = 1): void {
    const u = this.mat.uniforms;
    u.uCenterRel.value.copy(this.center).sub(camPc);
    u.uPxPerRad.value = pxPerRad;
    u.uPixelRatio.value = pixelRatio;
    const ratio = u.uCenterRel.value.length() / this.model.radius;
    // crossfade with the sprite: fully on inside 8 radii, gone beyond 18
    const fade = (1 - smoothstep(8, 18, ratio)) * opacity;
    u.uFade.value = fade;
    // inside a disc: dust limits the view to the nearest few kpc (≈1 mag/kpc)
    let ext = 0;
    if (this.model.p.type !== 'E' && ratio < 1.3) {
      this.model.toLocal(camPc, _local);
      const hz = this.model.scaleHeight;
      const r = Math.hypot(_local.x, _local.z);
      const inPlane = (1 - smoothstep(hz * 1.5, hz * 6, Math.abs(_local.y))) * (1 - smoothstep(this.model.radius, this.model.radius * 1.3, r));
      ext = inPlane / (this.model.radius * 0.33);
    }
    u.uExtinction.value = ext;
    if (this.opticalDust) this.model.toLocal(camPc,u.uOpticalCamera.value).divideScalar(this.model.radius);
    this.points.visible = visible && !this.preparing && fade > 0.001;
  }

  /** Tint the cloud green when it belongs to a procedural (non-catalogue) galaxy */
  setHighlight(on: boolean): void {
    this.mat.uniforms.uTint.value.w = on && !this.model.p.catalog ? 0.85 : 0;
  }

  setGain(g: number): void {
    this.mat.uniforms.uAlpha.value = g * (this.model.luminosity / (this.points.geometry.getAttribute('position').count)) / (this.blobRadius * this.blobRadius);
  }

  dispose(scene: Scene): void {
    this.disposed = true;
    scene.remove(this.points);
    this.points.geometry.dispose();
    this.mat.dispose();
  }
}

function smoothstep(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
