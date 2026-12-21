import {
  AdditiveBlending, Matrix4, LinearMipmapLinearFilter, MathUtils, Mesh, MeshBasicMaterial, PlaneGeometry,
  Scene, SRGBColorSpace, Texture, Vector3,
} from 'three';
import { PARSEC_KM, SKY_RADIUS_KM } from '../core/constants';
import type { GalaxyModel } from '../galaxy/GalaxyModel';
import { reachSombreroVantage } from './ReachLegacyMaintenance';
import { REACH_ENCOUNTER_IMAGES, reachImageOrientation, type ReachEncounterImageId } from './ReachEncounterImages';

interface ImageTarget { imageId: ReachEncounterImageId; model: Pick<GalaxyModel, 'center' | 'radius'> & Partial<Pick<GalaxyModel, 'basis'>>; departing: boolean }

/** One texture per view. Placement and distance-based opacity are derived from the shared camera pose. */
export class ReachEncounterImageView {
  private readonly relative = new Vector3();
  private readonly normal = new Vector3();
  private readonly offset = new Vector3();
  private readonly mesh: Mesh<PlaneGeometry, MeshBasicMaterial>;
  private imageId: ReachEncounterImageId | null = null;
  private request: AbortController | null = null;
  private bitmap: ImageBitmap | null = null;
  private readyAt = 0;
  private disposed = false;

  constructor(private readonly scene: Scene) {
    const material = new MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 0, blending: AdditiveBlending,
      depthWrite: false, depthTest: false,
    });
    material.color.setScalar(0.55);
    this.mesh = new Mesh(new PlaneGeometry(), material);
    this.mesh.visible = false;
    this.mesh.renderOrder = -11;
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }

  get opacity(): number { return this.mesh.material.opacity; }
  get resident(): boolean { return this.bitmap !== null; }

  update(target: ImageTarget | null, camPc: Vector3): number {
    if (this.disposed) return 0;
    if (!target) {
      this.clear();
      return 0;
    }
    const { imageId, model, departing } = target;
    const image = REACH_ENCOUNTER_IMAGES[imageId];
    this.relative.copy(model.center).sub(camPc).multiplyScalar(PARSEC_KM);
    const distance = this.relative.length();
    const longEdge = image.longEdgeRadii * model.radius * PARSEC_KM;
    const sombrero = imageId === 'sombrero-optical';
    const previewContinuum = imageId === 'zigzag-lens' || imageId === 'qiz-host' || sombrero;
    const visibleRadius = imageId === 'qiz-host' ? 16 : 15;
    const distanceMix = previewContinuum
      ? 1 - MathUtils.smoothstep(distance / (model.radius * PARSEC_KM), visibleRadius, visibleRadius + 3)
      : 1 - MathUtils.smoothstep(distance / longEdge, 3.05, 6.25);
    if ((departing || previewContinuum) && distanceMix < 0.001) {
      this.clear();
      return 0;
    }
    if (imageId !== this.imageId) {
      this.clear();
      this.imageId = imageId;
      if (sombrero && model.basis) {
        const { direction,up } = reachSombreroVantage({ center:model.center, radius:model.radius, basis:model.basis },Math.PI/4);
        this.mesh.quaternion.setFromRotationMatrix(new Matrix4().lookAt(direction,new Vector3(),up));
      } else reachImageOrientation(model.center, this.mesh.quaternion, imageId === 'zigzag-lens');
      this.normal.set(0, 0, 1).applyQuaternion(this.mesh.quaternion);
      void this.load(image.file);
    }
    if (!this.bitmap) return 0;

    const facing = -this.relative.dot(this.normal) / Math.max(1, distance);
    const mix = distanceMix * MathUtils.smoothstep(facing, 0.55, 0.93)
      * (previewContinuum ? 1 : MathUtils.smoothstep(performance.now() - this.readyAt, 0, 350));
    this.mesh.material.opacity = mix;
    this.mesh.visible = mix > 0.001;
    if (this.mesh.visible) {
      // The engine renders in km around the camera. Scale the entire fixed plane
      // uniformly when remapping to the sky shell to preserve angular perspective.
      const scale = Math.min(1, SKY_RADIUS_KM * 0.99 / Math.max(1, distance));
      const pixelScale = longEdge * scale / Math.max(this.bitmap.width, this.bitmap.height);
      const width = this.bitmap.width * pixelScale;
      const height = this.bitmap.height * pixelScale;
      const [x, y] = image.anchor;
      this.offset.set((0.5 - x) * width, (y - 0.5) * height, 0).applyQuaternion(this.mesh.quaternion);
      this.mesh.position.copy(this.relative).multiplyScalar(scale).add(this.offset);
      this.mesh.scale.set(width, height, 1);
    }
    return mix;
  }

  private async load(file: string): Promise<void> {
    const request = new AbortController();
    this.request = request;
    try {
      const response = await fetch(import.meta.env.BASE_URL + 'reach-encounters/' + file, { signal: request.signal });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const bitmap = await createImageBitmap(await response.blob(), {
        imageOrientation: 'flipY', colorSpaceConversion: 'none', premultiplyAlpha: 'none',
      });
      if (request.signal.aborted) { bitmap.close(); return; }
      if (Math.max(bitmap.width, bitmap.height) > 1024) {
        bitmap.close();
        throw new Error('Encounter image exceeds the 1024 px budget');
      }
      this.bitmap = bitmap;
      this.readyAt = performance.now();
      const texture = new Texture(bitmap);
      texture.colorSpace = SRGBColorSpace;
      texture.minFilter = LinearMipmapLinearFilter;
      texture.needsUpdate = true;
      this.mesh.material.map = texture;
      this.mesh.material.needsUpdate = true;
    } catch (error) {
      if (!request.signal.aborted) console.warn('Reach encounter image unavailable:', file, error);
    } finally {
      if (this.request === request) this.request = null;
    }
  }

  private clear(): void {
    this.request?.abort();
    this.request = null;
    this.imageId = null;
    this.readyAt = 0;
    this.mesh.visible = false;
    this.mesh.material.opacity = 0;
    if (!this.bitmap) return;
    this.mesh.material.map?.dispose();
    this.mesh.material.map = null;
    this.mesh.material.needsUpdate = true;
    this.bitmap.close();
    this.bitmap = null;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.clear();
    this.scene.remove(this.mesh);
    this.mesh.material.dispose();
    this.mesh.geometry.dispose();
  }
}
