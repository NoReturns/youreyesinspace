import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, Matrix3, Points, Scene, ShaderMaterial, Vector3 } from 'three';
import { AU_KM, DEG } from '../core/constants';
import type { GeneratedBelt } from '../gen/SystemGenerator';
import { Rng } from '../gen/SystemGenerator';
import { Shaders } from './shaders';
import { beltEpoch } from './AnimationClock';

/**
 * Double-precision mean-anomaly source for one belt. The shader evaluates
 * M = M0(epoch) + n * (t - epoch); M0(epoch) is reduced here in double precision so the
 * float32 relative clock stays small (see AnimationClock.beltEpoch).
 */
interface BeltPhase {
  readonly meanAnomalyJ2000: Float64Array;
  readonly meanMotion: Float64Array;
  readonly elems1: Float32Array;
  readonly attribute: BufferAttribute;
  epoch: number;
}

/** GPU-animated Keplerian particle belts (asteroid belt, Kuiper belt, trojans) for the current system. */
export class Belts {
  readonly points: Points[] = [];
  private readonly mats: ShaderMaterial[] = [];
  private readonly phases: BeltPhase[] = [];

  constructor(private readonly scene: Scene) {}

  /**
   * Replace the belts with those of a new system.
   * @param basis orbit reference plane → scene (identity for the ecliptic, star pole basis otherwise)
   */
  setSystem(specs: GeneratedBelt[], starGM: number, basis: Matrix3): void {
    for (const p of this.points) {
      this.scene.remove(p);
      p.geometry.dispose();
    }
    for (const m of this.mats) m.dispose();
    this.points.length = 0;
    this.mats.length = 0;
    this.phases.length = 0;

    for (const s of specs) {
      const rng = new Rng(s.seed);
      const e0 = new Float32Array(s.count * 4);
      const e1 = new Float32Array(s.count * 4);
      const pos = new Float32Array(s.count * 3); // dummy for bounding
      const meanAnomalyJ2000 = new Float64Array(s.count);
      const meanMotion = new Float64Array(s.count);
      const trojanN = s.trojan ? Math.sqrt(starGM / Math.pow(s.trojan.aAU * AU_KM, 3)) : 0;

      for (let i = 0; i < s.count; i++) {
        let aAU = s.aMin + (s.aMax - s.aMin) * rng.next();
        if (s.gaps) {
          for (const [gc, hw] of s.gaps) {
            if (Math.abs(aAU - gc) < hw) aAU += (aAU < gc ? -1 : 1) * hw * 1.5;
          }
        }
        const a = aAU * AU_KM;
        const e = Math.pow(rng.next(), 1.5) * s.eMax;
        const u1 = Math.max(rng.next(), 1e-6), u2 = rng.next();
        const gauss = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
        const inc = Math.abs(gauss) * s.iSigmaDeg * DEG;
        const node = rng.next() * Math.PI * 2;
        const w = rng.next() * Math.PI * 2;
        let M0 = rng.next() * Math.PI * 2;
        let n = Math.sqrt(starGM / (a * a * a));
        if (s.trojan) {
          const spread = (rng.next() - 0.5) * 50 * DEG;
          const L = s.trojan.meanLongitudeDeg * DEG + spread;
          M0 = L - (node + w);
          n = trojanN;
        }
        e0[i * 4] = a; e0[i * 4 + 1] = e; e0[i * 4 + 2] = inc; e0[i * 4 + 3] = node;
        e1[i * 4] = w; e1[i * 4 + 1] = M0; e1[i * 4 + 2] = n; e1[i * 4 + 3] = rng.next();
        meanAnomalyJ2000[i] = M0;
        meanMotion[i] = n;
      }
      const geo = new BufferGeometry();
      geo.setAttribute('position', new BufferAttribute(pos, 3));
      geo.setAttribute('elems0', new BufferAttribute(e0, 4));
      const elems1 = new BufferAttribute(e1, 4);
      geo.setAttribute('elems1', elems1);
      this.phases.push({ meanAnomalyJ2000, meanMotion, elems1: e1, attribute: elems1, epoch: Number.NaN });
      const mat = new ShaderMaterial({
        vertexShader: Shaders.beltVert,
        fragmentShader: Shaders.beltFrag,
        uniforms: {
          uTime: { value: 0 },
          uSunPos: { value: new Vector3() },
          uPixelRatio: { value: 1 },
          uBasis: { value: basis.clone() },
          uColor: { value: new Color(s.color[0], s.color[1], s.color[2]) },
          uOpacity: { value: s.opacity },
        },
        transparent: true,
        blending: AdditiveBlending,
        depthWrite: false,
      });
      const pts = new Points(geo, mat);
      pts.frustumCulled = false;
      pts.renderOrder = -6;
      this.scene.add(pts);
      this.points.push(pts);
      this.mats.push(mat);
    }
  }

  update(tSeconds: number, sunRel: Vector3, pixelRatio: number, visible: boolean): void {
    const epoch = beltEpoch(tSeconds);
    for (let i = 0; i < this.mats.length; i++) {
      this.points[i].visible = visible;
      const m = this.mats[i];
      const phase = this.phases[i];
      if (phase.epoch !== epoch) rebase(phase, epoch);
      m.uniforms.uTime.value = tSeconds - epoch;
      m.uniforms.uSunPos.value.copy(sunRel);
      m.uniforms.uPixelRatio.value = pixelRatio;
    }
  }
}

/** Move each particle's mean anomaly to `epoch` in double precision, reduced to [-pi, pi). */
function rebase(phase: BeltPhase, epoch: number): void {
  const { meanAnomalyJ2000, meanMotion, elems1 } = phase;
  const tau = 2 * Math.PI;
  for (let i = 0; i < meanMotion.length; i++) {
    let m = (meanAnomalyJ2000[i] + meanMotion[i] * epoch) % tau;
    if (m >= Math.PI) m -= tau;
    else if (m < -Math.PI) m += tau;
    elems1[i * 4 + 1] = m;
  }
  phase.attribute.needsUpdate = true;
  phase.epoch = epoch;
}
