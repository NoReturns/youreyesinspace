import { AdditiveBlending, Color, FrontSide, Matrix3, Matrix4, Mesh, Quaternion, Scene, ShaderMaterial, Vector3, Vector4,
  type SphereGeometry } from 'three';
import common from '../shaders/common.glsl?raw';
import { Shaders } from '../shaders';
import type { BodyView } from '../BodyRenderer';
import { photosphereClock, type PhotosphereClockState } from './PhotosphereClock';
import type { PhotosphereProfile } from './PhotosphereProfile';
import { CORONA_FRAG, LIMB_FRAG, PHOTOSPHERE_FRAG } from './glsl';

const DEG = Math.PI / 180;

/** Body-frame unit vector of a latitude and longitude (the body's pole is +Y, as in surface.vert). */
function direction(latDeg: number, lonDeg: number): Vector3 {
  const lat = latDeg * DEG, lon = lonDeg * DEG;
  return new Vector3(Math.cos(lat) * Math.cos(lon), Math.sin(lat), -Math.cos(lat) * Math.sin(lon));
}

/**
 * REACH-V18-STELLAR-PHOTOSPHERE-S1 candidate surface for one ordinary star. It draws over a production BodyView:
 * the production photosphere mesh is hidden while attached and restored on dispose; the corona, catalogue point and
 * everything else stay production. The view's geometry is shared and is never disposed here.
 *
 * Integrated on the V18 integration candidate for four accepted stars (Stage 03C); otherwise development-only.
 */
export class StellarPhotosphere {
  readonly surface: Mesh;
  readonly limb: Mesh | null;
  readonly surfaceMaterial: ShaderMaterial;
  readonly limbMaterial: ShaderMaterial | null;
  /** S2 candidate corona (null for S1 profiles, which keep the production corona). */
  readonly corona: Mesh | null = null;
  readonly coronaMaterial: ShaderMaterial | null = null;
  private readonly clock: PhotosphereClockState = {
    flow: new Vector4(), seedA: new Vector3(), seedB: new Vector3(), velocityOffset: new Vector3(), morph: new Vector4(),
  };
  private readonly inverse = new Matrix4();
  private readonly _q = new Quaternion();
  private readonly _gq = new Quaternion();
  private attached = false;

  constructor(private readonly view: BodyView, readonly profile: PhotosphereProfile, geometry: SphereGeometry,
    temperatureK = profile.physical.temperatureK) {
    const { physical: ph, presentation: pr } = profile;
    if (!view.surface) throw new Error('The stellar view has no surface');
    const radius = view.body.equatorialRadius;
    const shared = {
      uSeed: { value: 0 }, uIrregular: { value: 0 }, uFlattening: { value: 0 },
      uLimb: { value: new Vector3(ph.limbDarkening[0], ph.limbDarkening[1], ph.limbCooling) },
      uMorph: { value: this.clock.morph },
      uTone: { value: new Vector4(pr.temperatureResponse, pr.emission, pr.saturation, 1) },
    };
    // S2 defines; an S1 profile (three regions, no spots, filament plasma) gets none and compiles the S1 program.
    const count = Math.max(3, pr.activeRegions.length);
    const spotted = (pr.spots ?? []).some(x => x > 0);
    const defines: Record<string, number | string> = {};
    if (count !== 3) defines.ACTIVE_COUNT = count;
    if (spotted) defines.STARSPOTS = 1;
    if (pr.plasmaStyle === 'radiative') defines.RADIATIVE = 1;
    if (pr.hueRange) { defines.HUE_COOL = pr.hueRange[0].toFixed(4); defines.HUE_HOT = pr.hueRange[1].toFixed(4); }
    const active = Array.from({ length: count }, (_, i) => {
      const r = pr.activeRegions[i];
      return r ? new Vector4(...direction(r.latDeg, r.lonDeg).toArray(), r.strength) : new Vector4(0, 1, 0, 0);
    });
    this.surfaceMaterial = new ShaderMaterial({
      vertexShader: Shaders.surfaceVert,
      fragmentShader: common + '\n' + PHOTOSPHERE_FRAG,
      uniforms: {
        ...shared,
        uTemperature: { value: temperatureK },
        uFlow: { value: this.clock.flow },
        uSeedA: { value: this.clock.seedA },
        uSeedB: { value: this.clock.seedB },
        uVelocityOffset: { value: this.clock.velocityOffset },
        uScales: { value: new Vector4(pr.filamentScale, pr.granulationScale, pr.turbulenceScale, pr.regionScale) },
        uContrast: { value: new Vector4(pr.filamentContrast, pr.granulationContrast, pr.regionContrast, pr.activity) },
        uActive: { value: active },
        uActiveSize: { value: pr.activeRegionSize },
        uWarp: { value: pr.warp },
        ...(spotted ? {
          uSpot: { value: Array.from({ length: count }, (_, i) => pr.spots?.[i] ?? 0) },
          uSpotSize: { value: pr.spotSize ?? 0.25 },
        } : {}),
      },
      defines,
    });
    this.surface = new Mesh(geometry, this.surfaceMaterial);
    this.surface.scale.setScalar(radius);
    this.surface.frustumCulled = false;
    this.surface.name = 'photosphere-s1';

    if (pr.limbPlasma > 0) {
      // Six mean heights above the photosphere bound the fringe; beyond that its emission is below 0.3%.
      const shell = 1 + pr.limbPlasmaHeight * 6;
      this.limbMaterial = new ShaderMaterial({
        vertexShader: Shaders.surfaceVert,
        fragmentShader: common + '\n' + LIMB_FRAG,
        uniforms: {
          ...shared,
          uCamObj: { value: new Vector3() },
          uInner: { value: 1 / shell },
          uPlasma: { value: new Vector4(pr.limbPlasma, pr.limbPlasmaHeight, 42, temperatureK * (1 - ph.limbCooling) * 0.92) },
        },
        transparent: true, blending: AdditiveBlending, depthWrite: false, depthTest: true, side: FrontSide,
      });
      this.limb = new Mesh(geometry, this.limbMaterial);
      this.limb.scale.setScalar(radius * shell);
      this.limb.frustumCulled = false;
      this.limb.renderOrder = 4;
      this.limb.name = 'photosphere-s1-limb';
    } else {
      this.limbMaterial = null;
      this.limb = null;
    }

    const co = profile.corona;
    if (co && view.corona && view.coronaMat) {
      // Tint: the photosphere's colour at the limb temperature (display-encoded blackbody linearised, as in the shader),
      // normalised to unit luminance, then optionally whitened.
      const tint = blackbodyLinear(temperatureK * (1 - ph.limbCooling)).lerp(new Color(1, 1, 1), co.whiten);
      this.coronaMaterial = new ShaderMaterial({
        vertexShader: Shaders.billboardVert,
        fragmentShader: common + '\n' + CORONA_FRAG,
        uniforms: {
          uColor: { value: new Vector3(tint.r, tint.g, tint.b) },
          uIntensity: { value: 1 },
          uCoreRadius: { value: 1 / 7 },
          uToBody: { value: new Matrix3() },
          uMorph: { value: new Vector4(1, 0, 1, 0) },
          uCorona: { value: new Vector4(co.gain, co.streamerContrast, co.streamerScale, co.falloff) },
        },
        transparent: true, blending: AdditiveBlending, depthWrite: false, depthTest: true,
      });
      // The production billboard's geometry is shared (the view owns and disposes it).
      this.corona = new Mesh(view.corona.geometry, this.coronaMaterial);
      this.corona.renderOrder = view.corona.renderOrder;
      this.corona.frustumCulled = false;
      this.corona.name = 'photosphere-s2-corona';
    }
  }

  /** Every material this object draws with, for program preparation. */
  materials(): ShaderMaterial[] {
    return [this.surfaceMaterial, this.limbMaterial, this.coronaMaterial].filter((m): m is ShaderMaterial => m !== null);
  }

  /**
   * A probe scene holding one mesh per material (sharing this object's geometry), for Engine.prepareEncounterProgram during
   * departure or cruise (STAR-04). The probe owns nothing: drop it after the promise settles.
   */
  probe(): Scene {
    const scene = new Scene();
    for (const mesh of [this.surface, this.limb, this.corona]) {
      if (!mesh) continue;
      const m = new Mesh(mesh.geometry, mesh.material);
      m.frustumCulled = false;
      scene.add(m);
    }
    return scene;
  }

  attach(): void {
    if (this.attached) return;
    this.view.surface!.visible = false;
    this.view.group.add(this.surface);
    if (this.limb) this.view.group.add(this.limb);
    if (this.corona) { this.view.corona!.parent?.add(this.corona); this.view.corona!.visible = false; }
    this.attached = true;
  }

  /**
   * Set the presentation time. Call after BodyView.update has placed the view for this frame.
   * `seconds` is the only timing input.
   */
  update(seconds: number): void {
    photosphereClock(seconds, this.profile.presentation, this.clock);
    const pc = this.view.corona;
    if (this.corona && this.coronaMaterial && pc && this.attached) {
      // Follow the production billboard's placement and distance-dependent brightness (set by BodyView.update), then
      // hide it. The streamers are evaluated in the body frame.
      this.corona.position.copy(pc.position);
      this.corona.quaternion.copy(pc.quaternion);
      this.corona.scale.copy(pc.scale);
      this.corona.visible = pc.visible;
      pc.visible = false;
      const pu = this.view.coronaMat!.uniforms, u = this.coronaMaterial.uniforms;
      u.uIntensity.value = pu.uIntensity.value;
      u.uCoreRadius.value = pu.uCoreRadius.value;
      this.view.group.getWorldQuaternion(this._gq);
      this._q.copy(this._gq).invert().multiply(pc.quaternion);
      (u.uToBody.value as Matrix3).setFromMatrix4(this.inverse.makeRotationFromQuaternion(this._q));
      const m = this.clock.morph;
      // Second morph at 0.62 of the region period, reduced exactly (cos/sin pairs keep the variance constant).
      const period = this.profile.presentation.regionPeriodS * 0.62;
      const k = 2 * Math.PI * (seconds / period - Math.floor(seconds / period));
      (u.uMorph.value as Vector4).set(m.x, m.y, Math.cos(k), Math.sin(k));
    }
    if (this.limb && this.limbMaterial) {
      this.view.group.updateMatrixWorld(true);
      this.inverse.copy(this.limb.matrixWorld).invert();
      // The scene is camera-relative: the camera sits at the world origin.
      (this.limbMaterial.uniforms.uCamObj.value as Vector3).set(0, 0, 0).applyMatrix4(this.inverse);
    }
  }

  /** Detail bias: >1 drops fine octaves earlier (cheaper), <1 keeps them longer. */
  setDetailBias(bias: number): void {
    (this.surfaceMaterial.uniforms.uTone.value as Vector4).w = bias;
  }

  /** GPU resources owned by this object (the geometry is the view's). */
  allocation(): { materials: number; meshes: number; textures: number; bytes: number } {
    const n = 1 + (this.limb ? 1 : 0) + (this.corona ? 1 : 0);
    return { materials: n, meshes: n, textures: 0, bytes: 0 };
  }

  dispose(): void {
    if (this.attached) {
      this.view.group.remove(this.surface);
      if (this.limb) this.view.group.remove(this.limb);
      if (this.corona) { this.corona.removeFromParent(); this.view.corona!.visible = true; }
      this.view.surface!.visible = true;
      this.attached = false;
    }
    this.surfaceMaterial.dispose();
    this.limbMaterial?.dispose();
    this.coronaMaterial?.dispose();
  }
}

/** Linear, unit-luminance blackbody colour, matching the shaders' blackbody() followed by pow(2.2). */
export function blackbodyLinear(temperatureK: number): Color {
  const T = Math.min(40000, Math.max(1000, temperatureK)) / 100;
  const clamp = (x: number) => Math.min(1, Math.max(0, x));
  let r: number, g: number, b: number;
  if (T <= 66) {
    r = 1; g = clamp((99.4708025861 * Math.log(T) - 161.1195681661) / 255);
    b = T <= 19 ? 0 : clamp((138.5177312231 * Math.log(T - 10) - 305.0447927307) / 255);
  } else {
    r = clamp(329.698727446 * Math.pow(T - 60, -0.1332047592) / 255);
    g = clamp(288.1221695283 * Math.pow(T - 60, -0.0755148492) / 255);
    b = 1;
  }
  const c = new Color(r ** 2.2, g ** 2.2, b ** 2.2);
  const l = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
  return c.multiplyScalar(1 / Math.max(l, 1e-4));
}