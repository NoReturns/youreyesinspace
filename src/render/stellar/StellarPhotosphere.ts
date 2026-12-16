import { AdditiveBlending, FrontSide, Matrix4, Mesh, ShaderMaterial, Vector3, Vector4, type SphereGeometry } from 'three';
import common from '../shaders/common.glsl?raw';
import { Shaders } from '../shaders';
import type { BodyView } from '../BodyRenderer';
import { photosphereClock, type PhotosphereClockState } from './PhotosphereClock';
import type { PhotosphereProfile } from './PhotosphereProfile';
import { LIMB_FRAG, PHOTOSPHERE_FRAG } from './glsl';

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
 * Isolated development only. Nothing in production imports this module.
 */
export class StellarPhotosphere {
  readonly surface: Mesh;
  readonly limb: Mesh | null;
  readonly surfaceMaterial: ShaderMaterial;
  readonly limbMaterial: ShaderMaterial | null;
  private readonly clock: PhotosphereClockState = {
    flow: new Vector4(), seedA: new Vector3(), seedB: new Vector3(), velocityOffset: new Vector3(), morph: new Vector4(),
  };
  private readonly inverse = new Matrix4();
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
    const active = Array.from({ length: 3 }, (_, i) => {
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
      },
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
  }

  attach(): void {
    if (this.attached) return;
    this.view.surface!.visible = false;
    this.view.group.add(this.surface);
    if (this.limb) this.view.group.add(this.limb);
    this.attached = true;
  }

  /**
   * Set the presentation time. Call after BodyView.update has placed the view for this frame.
   * `seconds` is the only timing input.
   */
  update(seconds: number): void {
    photosphereClock(seconds, this.profile.presentation, this.clock);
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
    return { materials: this.limbMaterial ? 2 : 1, meshes: this.limb ? 2 : 1, textures: 0, bytes: 0 };
  }

  dispose(): void {
    if (this.attached) {
      this.view.group.remove(this.surface);
      if (this.limb) this.view.group.remove(this.limb);
      this.view.surface!.visible = true;
      this.attached = false;
    }
    this.surfaceMaterial.dispose();
    this.limbMaterial?.dispose();
  }
}
