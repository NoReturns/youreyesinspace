import {
  DataTexture, EquirectangularReflectionMapping, Euler, FloatType, LinearFilter, LinearSRGBColorSpace, Matrix3, Matrix4,
  Mesh, MeshStandardMaterial, PMREMGenerator, RGBAFormat, type Group, type Material, type Quaternion, type Texture, Vector3,
  type WebGLRenderer,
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

/** Filter the light once at startup. Three would otherwise do it in the frame that first shows a craft. */
export function prepareStudioLight(renderer: WebGLRenderer): void {
  const generator = new PMREMGenerator(renderer), source = studioLight();
  studio = generator.fromEquirectangular(source).texture;
  generator.dispose();
  source.dispose();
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

/** How a source material is finished. Anything left out keeps the model's own value. */
interface Finish {
  /** Matches source material names. */
  of: RegExp;
  /** Replaces the base colour, or multiplies the model's texture. */
  color?: number;
  metal?: number;
  rough?: number;
  /** Strength of the studio light on it. */
  studio?: number;
  /** Crumpled foil or blanket: facet size in metres, and how far facets tilt. */
  crumple?: readonly [number, number];
  /** Concentric engraving: centre in bounding radii, ring spacing in metres. */
  rings?: readonly [number, number, number, number];
  /** Curvature of a dish or mirror whose model is too flat to catch the light: centre, and tilt per bounding radius. */
  bow?: readonly [number, number, number, number];
  /** Direction the whole part faces, so the thin edges between mirror segments show without glinting. */
  face?: readonly [number, number, number];
}
/** Shade that sunlight alone does not give, because the scene casts no shadows. In bounding radii, model axes. */
type Shade = 'none' | 'parker' | 'jwst';

const GOLD = 0xffc766, KAPTON = 0xd99a3c;
/**
 * Finishes per model, first match wins (VISUAL-02 Pass 06B). Shapes and textures are the source models' own; the
 * crumpling is procedural and generic, not a map of the real blankets.
 */
const FINISH: readonly { model: string; shade: Shade; list: readonly Finish[] }[] = [
  { model: '/voyager', shade: 'none', list: [
    { of: /^VoyagerDiskEmblem$/, color: GOLD, metal: 0.95, rough: 0.28, studio: 2.4, rings: [0.17, -0.185, -0.2, 0.022] },
    { of: /^VoyagerDish$/, color: 0xb9b6ae, rough: 0.7 },
    { of: /^VoyagerDishRods$/, color: 0xa8a6a0, rough: 0.6 },
    { of: /^VoyagerMidTriangle$|^VoyagerDetailGold$|^VoyagerDishGold$/, color: 0xc98a34, metal: 0.75, rough: 0.46, studio: 1.5, crumple: [0.09, 0.3] },
    { of: /Bronze/, color: 0xb07a3a, metal: 0.65, rough: 0.45, studio: 1.6, crumple: [0.09, 0.22] },
    { of: /^VoyagerBase$/, color: 0x35332f, metal: 0.15, rough: 0.42, studio: 1.5, crumple: [0.16, 0.3] },
    { of: /^VoyagerRing$/, color: 0x8d8a84, metal: 0.4, rough: 0.5 },
    { of: /Silver|White|^Default/, color: 0xb4b4b0, metal: 0.45, rough: 0.48, studio: 1.4 },
    { of: /Grey/, color: 0x6c6c69, metal: 0.4, rough: 0.5, studio: 1.4 },
  ] },
  { model: '/pioneer', shade: 'none', list: [
    { of: /^dish_AO$/, color: 0xb4b1aa, rough: 0.5, bow: [0, 0.16, -0.1, -0.9] },
    { of: /^foil_gold$/, metal: 0.85, rough: 0.36, studio: 2.2, crumple: [0.07, 0.3] },
    { of: /^foil_silver$/, metal: 0.8, rough: 0.36, studio: 1.8, crumple: [0.07, 0.28] },
    { of: /^Pioneer_silver/, color: 0x8c8c8a, metal: 0.6, rough: 0.42, studio: 1.5 },
    { of: /^RTG/, metal: 0.25, rough: 0.5, studio: 1.4 },
  ] },
  { model: '/juno', shade: 'none', list: [
    { of: /^solar_panels$/, color: 0x4068d4, metal: 0.35, rough: 0.24, studio: 1.7 },
    { of: /^shiny_panels$/, color: 0x4068d4, metal: 0.4, rough: 0.2, studio: 1.6 },
    { of: /^foil_gold$/, metal: 0.8, rough: 0.35, studio: 2, crumple: [0.14, 0.2] },
    { of: /^foil_(silver|ant)$|^new$/, metal: 0.5, rough: 0.42, studio: 1.6, crumple: [0.16, 0.16] },
  ] },
  { model: '/parker', shade: 'parker', list: [
    { of: /^foil_silver$/, metal: 0.7, rough: 0.42, studio: 1.7, crumple: [0.04, 0.12] },
    { of: /^base metal$/, metal: 0.65, rough: 0.4, studio: 2 },
    { of: /^foil_antenna$/, metal: 0.5, rough: 0.5, studio: 1.3 },
    { of: /^black matte$/, color: 0x2a2a2c, rough: 0.6, studio: 1.6 },
    { of: /^black_krinkle$/, color: 0x23252b, metal: 0.3, rough: 0.3, studio: 2 },
    { of: /^PSP$/, color: 0xa8a6a2, rough: 0.5, studio: 1.1 },
  ] },
  { model: '/jwst', shade: 'jwst', list: [
    { of: /:mirror_blinn$/, color: GOLD, metal: 1, rough: 0.12, studio: 3, bow: [0.29, 0.06, 0, -1.3], face: [1, 0, 0] },
    { of: /omnimirror_blinn$/, color: GOLD, metal: 1, rough: 0.16, studio: 2.6 },
    { of: /shld_silv1$/, color: 0x8b8996, metal: 0.8, rough: 0.3, studio: 0.95 },
    { of: /shld_pink1$/, color: 0xb98f9f, metal: 0.7, rough: 0.34, studio: 1.2 },
    { of: /pinkmli|pnkmli|pmli/, color: 0xa8818c, metal: 0.65, rough: 0.36, studio: 1.5, crumple: [0.2, 0.2] },
    { of: /mli/, color: 0x77727e, metal: 0.6, rough: 0.38, studio: 1.5, crumple: [0.2, 0.2] },
    { of: /sa_edge_gold/, color: KAPTON, metal: 0.8, rough: 0.35, studio: 1.6 },
  ] },
];

const SHADES: readonly Shade[] = ['none', 'parker', 'jwst'];

const placement = () => ({ uCraft: { value: new Matrix4() }, uCraftTurn: { value: new Matrix3() } });
type Placement = ReturnType<typeof placement>;

/** One shader for every finish: values are uniforms, so a craft coming into view does not compile a program per part. */
const FRAGMENT_HEAD = /* glsl */`
uniform mat3 uCraftTurn;
uniform vec2 uCrumple;
uniform vec4 uRings, uBow;
uniform vec3 uFace;
uniform int uShade;
varying vec3 vCraft;
vec3 craftHash(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.xxy + p.yxx) * p.zyx) - 0.5;
}
/** Random tilt of the nearest crumple facet. */
vec3 craftFacet(vec3 p) {
  vec3 cell = floor(p - 0.5), best = vec3(0.0);
  float nearest = 9.0;
  for (int i = 0; i < 8; i++) {
    vec3 c = cell + vec3(i & 1, (i >> 1) & 1, i >> 2), h = craftHash(c + 71.0);
    vec3 d = c + 0.5 + h * 0.6 - p;
    float far = dot(d, d);
    if (far < nearest) { nearest = far; best = h.zxy; }
  }
  return best;
}
float craftSunlight() {
  // Parker's heat shield always faces the Sun, so its shadow is a straight cylinder behind it.
  if (uShade == 1) return 1.0 - smoothstep(-0.415, -0.4, vCraft.z) * (1.0 - smoothstep(0.19, 0.215, length(vCraft.xy)));
  // Everything on the telescope's side of JWST's sunshield.
  if (uShade == 2) return 1.0 - smoothstep(-0.16, -0.13, vCraft.y);
  return 1.0;
}`;
const FRAGMENT_NORMAL = /* glsl */`
{
  vec3 p = vCraft * uCrumple.x, away = vCraft - uRings.xyz;
  // Facets and rings smaller than a pixel would sparkle, so they fade out.
  float facets = 1.0 - smoothstep(0.25, 0.8, length(fwidth(p)));
  float r = length(away) * uRings.w, rings = 1.0 - smoothstep(0.2, 0.6, fwidth(r));
  vec3 tilt = (vCraft - uBow.xyz) * uBow.w;
  if (uCrumple.y > 0.0 && facets > 0.0) tilt += (craftFacet(p) + 0.5 * craftFacet(p * 2.3 + 9.0)) * 2.0 * uCrumple.y * facets;
  if (uRings.w > 0.0) tilt += normalize(away + 1e-6) * sin(r * 6.2832) * 0.22 * rings;
  if (dot(uFace, uFace) > 0.0) normal = mix(normal, uCraftTurn * uFace, 0.8);
  normal = normalize(normal + uCraftTurn * tilt);
}`;

function finish(material: MeshStandardMaterial, shade: Shade, f: Finish | undefined, place: Placement, radiusM: number): void {
  if (f?.color !== undefined) material.color.setHex(f.color);
  material.metalness = f?.metal ?? material.metalness;
  material.roughness = f?.rough ?? material.roughness;
  material.envMapIntensity = f?.studio ?? 1;
  // The JWST model glows faintly to stand in for missing light. It has real light now.
  if (shade === 'jwst') material.emissive.setHex(0);
  const values = {
    ...place,
    uCrumple: { value: f?.crumple ? [radiusM / f.crumple[0], f.crumple[1]] : [1, 0] },
    uRings: { value: f?.rings ? [f.rings[0], f.rings[1], f.rings[2], radiusM / f.rings[3]] : [0, 0, 0, 0] },
    uBow: { value: f?.bow ?? [0, 0, 0, 0] },
    uFace: { value: f?.face ?? [0, 0, 0] },
    uShade: { value: SHADES.indexOf(shade) },
  };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, values);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform mat4 uCraft;\nvarying vec3 vCraft;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvCraft = (uCraft * (modelMatrix * vec4(transformed, 1.0))).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + FRAGMENT_HEAD)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + FRAGMENT_NORMAL)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
{ float lit = craftSunlight(); reflectedLight.directDiffuse *= lit; reflectedLight.directSpecular *= lit; }`);
  };
  material.customProgramCacheKey = () => 'reach-craft';
}

/** Private copies of a craft's materials, with their finish and the camera's fill light. */
export class CraftLook {
  private readonly materials: MeshStandardMaterial[] = [];
  private readonly turn = new Euler();
  private readonly shared = placement();
  private readonly unscale = new Vector3();

  constructor(private readonly model: Group, url: string, private readonly radiusKm: number) {
    const own = FINISH.find((entry) => url.includes(entry.model));
    const copies = new Map<Material, Material>();
    const copy = (source: Material): Material => {
      let made = copies.get(source);
      if (!made) {
        made = source.clone();
        if (made instanceof MeshStandardMaterial) {
          made.envMap = studioLight();
          finish(made, own?.shade ?? 'none', own?.list.find((f) => f.of.test(source.name)), this.shared, radiusKm * 1000);
          this.materials.push(made);
        }
        copies.set(source, made);
      }
      return made;
    };
    model.traverse((o) => {
      if (o instanceof Mesh) o.material = Array.isArray(o.material) ? o.material.map(copy) : copy(o.material);
    });
  }

  /** Call once the craft is placed for this frame. */
  update(camera: Quaternion): void {
    this.turn.setFromQuaternion(camera);
    for (const material of this.materials) material.envMapRotation.copy(this.turn);
    this.model.updateWorldMatrix(true, false);
    // The model is scaled to the body's size. Only its place and turn are wanted here.
    const craft = this.shared.uCraft.value.copy(this.model.matrixWorld).scale(this.unscale.setScalar(1 / this.model.scale.x));
    // Craft directions to view space, for tilting normals.
    this.shared.uCraftTurn.value.setFromMatrix4(new Matrix4().makeRotationFromQuaternion(camera.clone().invert()).multiply(craft));
    // Scene to craft, in bounding radii.
    craft.invert().premultiply(new Matrix4().makeScale(1 / this.radiusKm, 1 / this.radiusKm, 1 / this.radiusKm));
  }

  dispose(): void {
    for (const material of this.materials) material.dispose();
  }
}
