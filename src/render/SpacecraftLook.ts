import {
  DataTexture, EquirectangularReflectionMapping, Euler, FloatType, LinearFilter, LinearSRGBColorSpace, Mesh,
  MeshStandardMaterial, RGBAFormat, type Group, type Material, type Quaternion, type Texture,
} from 'three';

/**
 * Light for The Reach's deep-space craft (VISUAL-02 Pass 06A). Sunlight alone leaves the side away from the Sun black,
 * and foil or a mirror has nothing to reflect. This adds a weak, soft light that follows the camera. It is a
 * photographer's fill, not a light that exists there: JWST's mirror, for example, is always in shade.
 */
const WIDTH = 64, HEIGHT = 32;
/** Soft lamps in the camera's frame (x right, y up, z toward the viewer): direction, tightness, strength. */
const LAMPS: readonly (readonly [number, number, number, number, number])[] = [
  [-0.55, 0.65, 0.55, 5, 1.1], [0.8, 0.1, 0.45, 9, 0.45], [0.2, -0.5, -0.8, 3, 0.2],
];

let studio: Texture | null = null;
function studioLight(): Texture {
  if (studio) return studio;
  const data = new Float32Array(WIDTH * HEIGHT * 4);
  for (let row = 0; row < HEIGHT; row++) for (let column = 0; column < WIDTH; column++) {
    // Three's equirectangular layout: u = atan(z, x) / 2pi + 1/2, v = asin(y) / pi + 1/2.
    const longitude = ((column + 0.5) / WIDTH - 0.5) * 2 * Math.PI, latitude = ((row + 0.5) / HEIGHT - 0.5) * Math.PI;
    const x = Math.cos(latitude) * Math.cos(longitude), y = Math.sin(latitude), z = Math.cos(latitude) * Math.sin(longitude);
    let light = 0.035;
    for (const [lx, ly, lz, tightness, strength] of LAMPS)
      light += strength * Math.exp(tightness * ((x * lx + y * ly + z * lz) / Math.hypot(lx, ly, lz) - 1));
    data.set([light, light * 0.985, light * 0.96, 1], (row * WIDTH + column) * 4);
  }
  studio = new DataTexture(data, WIDTH, HEIGHT, RGBAFormat, FloatType);
  studio.mapping = EquirectangularReflectionMapping;
  studio.colorSpace = LinearSRGBColorSpace;
  studio.minFilter = studio.magFilter = LinearFilter;
  studio.needsUpdate = true;
  return studio;
}

/** Faults in the source models, corrected on the copy before it is measured. */
export function repairCraftModel(model: Group, url: string): Group {
  if (url.includes('/jwst')) {
    // One of the three sunshield trim flaps floats three metres behind the craft. Put it back beside its twins.
    const stray = model.getObjectByName('James_Webb_Space_Telescopeaft_flap_assy1');
    const twin = model.getObjectByName('James_Webb_Space_Telescopeaft_flap_assy3');
    if (stray && twin) {
      stray.removeFromParent();
      model.updateMatrixWorld(true);
      const flap = twin.clone(true);
      twin.matrixWorld.decompose(flap.position, flap.quaternion, flap.scale);
      flap.position.z -= 1.62;
      model.add(flap);
    }
  }
  return model;
}

/** Private copies of a craft's materials, with the camera's fill light. */
export class CraftLook {
  private readonly materials: MeshStandardMaterial[] = [];
  private readonly turn = new Euler();

  constructor(model: Group, _url: string) {
    const copies = new Map<Material, Material>();
    const copy = (source: Material): Material => {
      let own = copies.get(source);
      if (!own) {
        own = source.clone();
        if (own instanceof MeshStandardMaterial) {
          own.envMap = studioLight();
          this.materials.push(own);
        }
        copies.set(source, own);
      }
      return own;
    };
    model.traverse((o) => {
      if (o instanceof Mesh) o.material = Array.isArray(o.material) ? o.material.map(copy) : copy(o.material);
    });
  }

  update(camera: Quaternion): void {
    this.turn.setFromQuaternion(camera);
    for (const material of this.materials) material.envMapRotation.copy(this.turn);
  }

  dispose(): void {
    for (const material of this.materials) material.dispose();
  }
}
