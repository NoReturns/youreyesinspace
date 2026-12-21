import {
  AddEquation, CustomBlending, FrontSide, ImageBitmapLoader, LinearFilter, LinearMipmapLinearFilter, NoColorSpace,
  NormalBlending, OneFactor, OneMinusSrcAlphaFactor, RedFormat, RepeatWrapping, ShaderMaterial, Texture, UnsignedByteType,
  Vector3, Vector4, type IUniform, type WebGLRenderer,
} from 'three';
import type { CelestialBody } from '../../core/CelestialBody';
import common from '../shaders/common.glsl?raw';
import lighting from '../shaders/lighting.glsl?raw';
import atmosphereVert from '../shaders/atmosphere.vert?raw';
import air from './air.glsl?raw';
import cloudMap from './cloudmap.glsl?raw';
import surfaceFrag from './surface.frag?raw';
import cloudsVert from './clouds.vert?raw';
import cloudsFrag from './clouds.frag?raw';
import atmosphereFrag from './atmosphere.frag?raw';

/**
 * The Reach's Earth (REACH-V18-VISUAL-01): physically based air, observed clouds and city lights over the existing
 * Blue Marble map. Only the Reach body `earth` uses it, and only with imagery. The explorer, the procedural mode and
 * every other body keep the shared materials.
 */
type Uniforms = Record<string, IUniform>;

const CLOUDS = 'textures/reach-earth-clouds-viirs.jpg';
const LIGHTS = 'textures/reach-earth-lights-viirs.jpg';
/** Top of the drawn air. The density there is below a millionth of the surface value. */
const AIR_TOP_KM = 100;
/** The shell mesh is a polygon, so it stands slightly outside the air it bounds. */
const SHELL_MARGIN = 1.001;
/** Deck height: real high cloud, and clear of the chord error of both meshes. */
const DECK_KM = 10;

/** One-channel maps, decoded off the main thread. They are kept for the session, so a homecoming does not load them again. */
const maps = new Map<string, Promise<Texture>>();
function loadMap(path: string, anisotropy: number): Promise<Texture> {
  let map = maps.get(path);
  if (!map) {
    map = new ImageBitmapLoader().setOptions({ imageOrientation: 'flipY', colorSpaceConversion: 'none' })
      .loadAsync(`${import.meta.env.BASE_URL}${path}?v=${__BUILD_ID__}`).then((image) => {
        const texture = new Texture(image);
        texture.format = RedFormat;
        texture.type = UnsignedByteType;
        texture.colorSpace = NoColorSpace;
        texture.flipY = false;
        texture.wrapS = RepeatWrapping;
        texture.minFilter = LinearMipmapLinearFilter;
        texture.magFilter = LinearFilter;
        texture.anisotropy = anisotropy;
        texture.needsUpdate = true;
        // The pixels are on the GPU after the first upload.
        texture.onUpdate = () => { image.close(); texture.onUpdate = null; };
        return texture;
      });
    maps.set(path, map);
    map.catch(() => maps.delete(path));
  }
  return map;
}

/** Loads and uploads the maps before the first scene, so that the first view of Earth does not stall. Never rejects. */
export async function prepareEarthMaps(renderer: WebGLRenderer): Promise<void> {
  const anisotropy = renderer.capabilities.getMaxAnisotropy();
  await Promise.allSettled([CLOUDS, LIGHTS].map(async (path) => renderer.initTexture(await loadMap(path, anisotropy))));
}

export class EarthLook {
  readonly segments = 192;
  readonly cloudsMat: ShaderMaterial;
  readonly atmosphereMat: ShaderMaterial;
  readonly cloudScale: number;
  readonly shellScale: number;
  readonly surfaceShader = common + '\n' + lighting + '\n' + air + '\n' + cloudMap + '\n' + surfaceFrag;
  /** Shared by all three layers. */
  readonly uniforms: Uniforms;
  private ready = false;

  constructor(body: CelestialBody, cloudLit: Uniforms, starRadius: number, anisotropy: number, onMissingClouds: () => void) {
    const equator = body.equatorialRadius;
    this.cloudScale = equator + DECK_KM;
    this.shellScale = (equator + AIR_TOP_KM) * SHELL_MARGIN;
    this.uniforms = {
      uPole: { value: new Vector3(0, 1, 0) },
      uEquator: { value: equator },
      uStretch: { value: equator / body.polarRadius - 1 },
      uCloudMap: { value: null },
      uCloudAmount: { value: 0 },
      uLightMap: { value: null },
      uLightsReady: { value: 0 },
    };
    this.cloudsMat = new ShaderMaterial({
      vertexShader: cloudsVert,
      fragmentShader: common + '\n' + lighting + '\n' + air + '\n' + cloudMap + '\n' + cloudsFrag,
      uniforms: { ...cloudLit, ...this.uniforms, uFlattening: { value: body.data.flattening ?? 0 } },
      transparent: true, blending: NormalBlending, depthWrite: false,
    });
    this.atmosphereMat = new ShaderMaterial({
      vertexShader: atmosphereVert,
      fragmentShader: common + '\n' + air + '\n' + atmosphereFrag,
      uniforms: {
        ...this.uniforms,
        uSunPos: { value: new Vector3() },
        uSunRadius: { value: starRadius },
        uSunColor: { value: new Vector3(1, 1, 1) },
        uBodyPos: { value: new Vector3() },
        uOuterRadius: { value: equator + AIR_TOP_KM },
        uOccluders: { value: [new Vector4(), new Vector4(), new Vector4(), new Vector4()] },
        uInside: { value: 0 },
        uAlpha: { value: 1 },
      },
      transparent: true, depthWrite: false, side: FrontSide,
      blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    });
    loadMap(CLOUDS, anisotropy).then((map) => { this.uniforms.uCloudMap.value = map; this.ready = true; }, (error) => {
      console.warn('Earth cloud map unavailable; using procedural clouds', error);
      onMissingClouds();
    });
    loadMap(LIGHTS, anisotropy).then((map) => {
      this.uniforms.uLightMap.value = map;
      this.uniforms.uLightsReady.value = 1;
    }, (error) => console.warn('Earth city lights unavailable', error));
  }

  /** Credit for the maps that are drawn, to follow the surface map's own. */
  get credit(): string {
    const parts = [this.ready && 'clouds', this.uniforms.uLightsReady.value && 'city lights'].filter(Boolean);
    return parts.length ? ` · ${parts.join(' and ')}: NASA GIBS / ESDIS, VIIRS` : '';
  }

  update(body: CelestialBody, clouds: number): void {
    (this.uniforms.uPole.value as Vector3).copy(body.pole);
    this.uniforms.uCloudAmount.value = this.ready ? clouds : 0;
  }
}
