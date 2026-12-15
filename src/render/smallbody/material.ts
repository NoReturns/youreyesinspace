import { ShaderMaterial, type IUniform } from 'three';
import common from '../shaders/common.glsl?raw';
import lighting from '../shaders/lighting.glsl?raw';

type Rgb = readonly [number, number, number];
/** Look of one prepared body. Lengths are kilometres, colours are linear. */
export interface SmallBodySkin {
  readonly dark: Rgb; readonly bright: Rgb;
  /** Tint of the dark dust in pits and of the clean ground on landslides. */
  readonly dust: Rgb; readonly clean: Rgb;
  /** Size of the largest bumps added while shading, and their slope. */
  readonly bumps: number; readonly slope: number;
  readonly exposure: number;
  /** Sunlight passed on by nearby ground, against that of dark rock. Bright ice lights the floors of its own pits. */
  readonly bounce: number;
}

const vertex = `
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec2 facing;
attribute vec4 paint;
uniform vec3 low;
uniform vec3 span;
uniform mat4 toLight;
uniform float lightStep;
uniform vec3 sunLocal;
varying vec3 vObjPos;
varying vec3 vWorldPos;
varying vec3 vFacing;
varying vec4 vPaint;
varying vec3 vLight;
void main() {
  vObjPos = low + position * span;
  vec3 n = vec3(facing, 1.0 - abs(facing.x) - abs(facing.y));
  if (n.z < 0.0) n.xy = (1.0 - abs(n.yx)) * vec2(n.x >= 0.0 ? 1.0 : -1.0, n.y >= 0.0 ? 1.0 : -1.0);
  vFacing = normalize(n);
  vPaint = paint;
  // Step off the surface so it cannot shade itself at grazing light.
  float slant = 1.0 - clamp(dot(vFacing, sunLocal), 0.0, 1.0);
  vLight = (toLight * vec4(vObjPos + vFacing * lightStep * (0.8 + 1.8 * slant), 1.0)).xyz;
  vec4 wp = modelMatrix * vec4(vObjPos, 1.0);
  vWorldPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
  #include <logdepthbuf_vertex>
}`;

const fragment = common + '\n' + lighting + `
#include <logdepthbuf_pars_fragment>
precision highp sampler2DShadow;
uniform mat4 modelMatrix;
uniform sampler2DShadow shadowDepth;
uniform float shadowSize;
uniform vec3 dark;
uniform vec3 bright;
uniform vec3 dust;
uniform vec3 clean;
uniform vec2 relief;
uniform float exposure;
uniform float bounce;
varying vec3 vObjPos;
varying vec3 vWorldPos;
varying vec3 vFacing;
varying vec4 vPaint;
varying vec3 vLight;

float lattice(vec3 p) {
  uvec3 q = uvec3(ivec3(p)) * uvec3(1597334673u, 3812015801u, 2798796415u);
  uint h = (q.x ^ q.y ^ q.z) * 1597334673u;
  h ^= h >> 15;
  return float(h * 2246822519u) / 4294967295.0;
}
// Noise and its gradient.
vec4 ground(vec3 p) {
  vec3 i = floor(p), f = p - i;
  vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  vec3 du = 30.0 * f * f * (f * (f - 2.0) + 1.0);
  float a = lattice(i), b = lattice(i + vec3(1, 0, 0)), c = lattice(i + vec3(0, 1, 0)), d = lattice(i + vec3(1, 1, 0));
  float e = lattice(i + vec3(0, 0, 1)), g = lattice(i + vec3(1, 0, 1)), h = lattice(i + vec3(0, 1, 1)), k = lattice(i + vec3(1));
  float x = b - a, y = c - a, z = e - a, xy = a - b - c + d, yz = a - c - e + h, zx = a - b - e + g;
  float xyz = -a + b + c - d + e - g - h + k;
  return vec4(du * (vec3(x, y, z) + u.yzx * vec3(xy, yz, zx) + u.zxy * vec3(zx, xy, yz) + u.yzx * u.zxy * xyz),
    a - 0.5 + x * u.x + y * u.y + z * u.z + xy * u.x * u.y + yz * u.y * u.z + zx * u.z * u.x + xyz * u.x * u.y * u.z);
}
float shadowTap(float x, float y) { return textureLod(shadowDepth, vLight + vec3(x, y, 0.0) / shadowSize, 0.0); }
float shadowRow(float y) { return shadowTap(-1.0, y) + shadowTap(0.0, y) + shadowTap(1.0, y); }
float sunlit() {
  if (any(lessThan(vLight, vec3(0.0))) || any(greaterThan(vLight, vec3(1.0)))) return 1.0;
  return (shadowRow(-1.0) + shadowRow(0.0) + shadowRow(1.0)) / 9.0;
}
void main() {
  #include <logdepthbuf_fragment>
  vec3 base = normalize(vFacing);
  float footprint = length(fwidth(vObjPos)) * 0.7;
  // Bumps too fine for this pixel fade out, so the surface cannot shimmer.
  vec3 tip = vec3(0.0);
  float tone = 0.0, scale = 1.0 / relief.x, gain = 1.0;
  vec3 p = vObjPos * scale + 31.0;
  mat3 turn = mat3(1.0);
  const mat3 STEP = mat3(0.00, 0.80, 0.60, -0.80, 0.36, -0.48, -0.60, -0.48, 0.64);
  for (int i = 0; i < 6; i++) {
    float keep = 1.0 - smoothstep(0.25, 0.75, footprint * scale);
    if (keep <= 0.0) break;
    vec4 n = ground(turn * p);
    tip += keep * gain * (n.xyz * turn);
    tone += keep * gain * n.w;
    p = p * 2.07 + 7.3;
    turn = STEP * turn;
    scale *= 2.07;
    gain *= 0.86;
  }
  float rough = relief.y * (1.0 - 0.55 * vPaint.z);
  tip *= rough * 0.42;
  vec3 normal = normalize(base - (tip - base * dot(tip, base)));
  vec3 N = normalize(mat3(modelMatrix) * normal), G = normalize(mat3(modelMatrix) * base);
  vec3 L = normalize(uSunPos - vWorldPos), V = normalize(-vWorldPos);
  float mu0 = max(dot(N, L), 0.0), mu = max(dot(N, V), 0.04);
  float lit = sunlit() * smoothstep(-0.02, 0.06, dot(G, L)) * shadowAt(vWorldPos, L);
  // Rough, airless ground is nearly as bright at the limb as at the centre.
  float shine = lit * mix(2.0 * mu0 / (mu0 + mu), mu0, 0.35);
  vec3 color = mix(dark, bright, clamp(vPaint.x * (1.0 + 0.16 * tone), 0.0, 1.0));
  color *= mix(mix(vec3(1.0), clean, vPaint.z), dust, vPaint.y);
  // A little light scattered from nearby sunlit ground keeps the outline readable.
  float open = vPaint.w;
  // Bright ground adds more, but only on the side of the body that the Sun reaches.
  float near = 1.0 + (bounce - 1.0) * smoothstep(-0.15, 0.45, dot(normalize(mat3(modelMatrix) * vObjPos), L));
  vec3 spill = vec3(0.010) + 0.045 * near * max(0.0, 0.35 + 0.65 * dot(G, L)) * (0.30 + 0.70 * open);
  gl_FragColor = vec4(color * exposure * (shine * mix(0.62, 1.0, open) * uSunColor + spill) * uAlpha, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export const makeSmallBodyMaterial = (skin: SmallBodySkin, lit: Record<string, IUniform>, light: Record<string, IUniform>) =>
  new ShaderMaterial({ vertexShader: vertex, fragmentShader: fragment, uniforms: { ...lit, ...light,
    dark: { value: skin.dark }, bright: { value: skin.bright }, dust: { value: skin.dust }, clean: { value: skin.clean },
    bounce: { value: skin.bounce }, relief: { value: [skin.bumps, skin.slope] }, exposure: { value: skin.exposure } } });

/** Depth only, for the shadow maps. */
export const makeCasterMaterial = (light: Record<string, IUniform>) => new ShaderMaterial({
  vertexShader: `uniform vec3 low; uniform vec3 span;
    void main() { gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(low + position * span, 1.0); }`,
  fragmentShader: 'void main() { gl_FragColor = vec4(1.0); }', colorWrite: false, uniforms: { low: light.low, span: light.span } });

/** Measured layout and look of Chariklo's two rings. They are drawn by `rings.ts`. */
export interface RingLook {
  readonly inner: number; readonly outer: number;
  readonly c1r: number; readonly c1rWidth: readonly [number, number];
  readonly c2r: number; readonly c2rWidth: number;
  /** Normal optical depths: edges and middle of the main ring, and the outer ring. */
  readonly depths: readonly [number, number, number];
  readonly color: Rgb; readonly exposure: number;
  /** Semi-axes of the body, for its shadow. */
  readonly body: readonly [number, number, number];
}
