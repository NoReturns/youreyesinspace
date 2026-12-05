import { ShaderMaterial, type IUniform } from 'three';
import type { DustJet } from './jets';
import common from '../shaders/common.glsl?raw';
import lighting from '../shaders/lighting.glsl?raw';

/** Look of one body. Lengths are kilometres. */
export interface IrregularSkin {
  /** Linear colours for the darkest and brightest ground, and a tint for the redder places. */
  dark: readonly [number, number, number];
  bright: readonly [number, number, number];
  red: readonly [number, number, number];
  /** Size of the largest bumps added while shading, and their slope on rough ground. */
  bumps: number;
  slope: number;
  /** Thickness of exposed layers, and the depth covered by the layer coordinate. Zero for none. */
  layers: number;
  layerSpan: number;
  exposure: number;
  jets?: readonly DustJet[];
}

const vertex = `
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec4 paint;
attribute vec4 shape;
uniform mat4 toLight;
uniform float lightStep;
uniform vec3 sunLocal;
varying vec3 vObjPos;
varying vec3 vWorldPos;
varying vec4 vShape;
varying vec4 vPaint;
varying vec3 vLight;
void main() {
  vObjPos = position;
  vShape = shape;
  vPaint = paint;
  // Step off the surface so it cannot shade itself at grazing light.
  float slant = 1.0 - clamp(dot(shape.xyz, sunLocal), 0.0, 1.0);
  vLight = (toLight * vec4(position + shape.xyz * lightStep * (0.8 + 1.8 * slant), 1.0)).xyz;
  vec4 wp = modelMatrix * vec4(position, 1.0);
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
uniform vec3 sunLocal;
uniform vec3 dark;
uniform vec3 bright;
uniform vec3 red;
uniform vec4 relief; // bump size, slope, layer thickness, layer span
uniform float exposure;
varying vec3 vObjPos;
varying vec3 vWorldPos;
varying vec4 vShape;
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
  // Written out, because one compiler warns about comparison lookups inside loops.
  return (shadowRow(-1.0) + shadowRow(0.0) + shadowRow(1.0)) / 9.0;
}
void main() {
  #include <logdepthbuf_fragment>
  vec3 base = normalize(vShape.xyz);
  float footprint = length(fwidth(vObjPos)) * 0.7;
  float smoothGround = vPaint.y;
  // Bumps too fine for this pixel fade out, so the surface cannot shimmer.
  vec3 tip = vec3(0.0);
  float tone = 0.0, scale = 1.0 / relief.x, gain = 1.0;
  vec3 p = vObjPos * scale + 31.0;
  float rough = relief.y * mix(1.0, 0.30, smoothGround);
  mat3 turn = mat3(1.0);
  const mat3 STEP = mat3(0.00, 0.80, 0.60, -0.80, 0.36, -0.48, -0.60, -0.48, 0.64);
  for (int i = 0; i < 7; i++) {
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
  tip *= rough * 0.42;
  float albedo = vPaint.x * (1.0 + 0.16 * tone * (1.0 - 0.5 * smoothGround));
  if (relief.z > 0.0) {
    // Edges of layers on broken ground. They follow the shells of each lobe.
    vec4 bend = ground(vObjPos * 3.1 + 40.0);
    float depth = vPaint.w * relief.w + 0.030 * bend.w;
    float at = depth / relief.z, f = fract(at);
    float shown = (1.0 - smoothGround) * (1.0 - smoothstep(0.10, 0.45, footprint / relief.z));
    float edge = smoothstep(0.50, 0.62, f) * (1.0 - smoothstep(0.86, 1.0, f));
    float which = fract(sin(floor(at) * 12.9898) * 43758.5453);
    albedo *= 1.0 - shown * (0.20 * edge - 0.12 * (which - 0.5));
  }
  vec3 normal = normalize(base - (tip - base * dot(tip, base)));
  vec3 N = normalize(mat3(modelMatrix) * normal), G = normalize(mat3(modelMatrix) * base);
  vec3 L = normalize(uSunPos - vWorldPos), V = normalize(-vWorldPos);
  float mu0 = max(dot(N, L), 0.0), mu = max(dot(N, V), 0.04);
  float lit = sunlit() * smoothstep(-0.02, 0.06, dot(G, L)) * shadowAt(vWorldPos, L);
  // Dark, dusty ground is nearly as bright at the limb as at the centre.
  float shine = fillLit(lit * mix(2.0 * mu0 / (mu0 + mu), mu0, 0.35));
  vec3 color = mix(dark, bright, clamp(albedo, 0.0, 1.0));
  color *= mix(vec3(1.0), red, vPaint.z);
  // A little light scattered from nearby sunlit ground keeps the outline readable.
  float open = vShape.w;
  vec3 spill = vec3(0.012) + 0.05 * max(0.0, 0.35 + 0.65 * dot(G, L)) * (0.35 + 0.65 * open);
  gl_FragColor = vec4(color * exposure * (shine * mix(0.72, 1.0, open) * uSunColor + spill) * uAlpha, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export const makeIrregularMaterial = (skin: IrregularSkin, lit: Record<string, IUniform>, light: Record<string, IUniform>) =>
  new ShaderMaterial({ vertexShader: vertex, fragmentShader: fragment, uniforms: { ...lit, ...light,
    dark: { value: skin.dark }, bright: { value: skin.bright }, red: { value: skin.red },
    relief: { value: [skin.bumps, skin.slope, skin.layers, skin.layerSpan] }, exposure: { value: skin.exposure } } });
