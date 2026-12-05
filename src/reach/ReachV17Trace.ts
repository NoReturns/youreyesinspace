import type { Vector3 } from 'three';

/**
 * Shared shader code for scenes traced on one screen. Each ray passes through worlds, dust and gas in a
 * single pass, so nothing has to be sorted and dust can hide, dim and shadow whatever is behind it.
 * Colours are linear light. The result covers the sky by its own opacity.
 */
export const tau = Math.PI * 2;
export const DEG = Math.PI / 180;
export const vec = (v: Vector3) => `vec3(${v.toArray().map(x => x.toFixed(6)).join(', ')})`;

export const common = `
#include <logdepthbuf_pars_fragment>
precision highp sampler3D;
uniform mat3 basis;
uniform vec3 center;
uniform float opacity;
uniform float pxPerRad;
uniform sampler3D grain;
uniform float clock;
varying vec3 vRay;

vec3 light = vec3(0.0); // gathered so far
float open = 1.0;       // share of the view not yet covered

void cover(vec4 thing) {
  light += open * thing.rgb;
  open *= 1.0 - thing.a;
}
float noise(vec3 p) {
  vec3 cell = floor(p), f = fract(p);
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return textureLod(grain, (cell + f + 0.5) / 32.0, 0.0).r - 0.5;
}
// Octaves finer than the pixel fade out, so texture cannot shimmer.
float layered(vec3 p, float footprint, int octaves) {
  float sum = 0.0, gain = 0.5;
  for (int i = 0; i < octaves; i++) {
    float keep = 1.0 - smoothstep(0.22, 0.60, footprint);
    if (keep <= 0.0) break;
    sum += gain * keep * noise(p);
    p = mat3(0.00, 1.62, 1.21, -1.62, 0.73, -0.97, -1.21, -0.97, 1.30) * p + 11.7;
    footprint *= 2.03;
    gain *= 0.53;
  }
  return sum;
}
float bump(float x, float at, float width) { x = (x - at) / width; return exp(-0.5 * x * x); }
// Distance to a sphere, its surface normal, and how much of this pixel it covers.
float ball(vec3 eye, vec3 ray, vec3 at, float radius, out vec3 normal, out float share) {
  vec3 toward = at - eye;
  float along = dot(toward, ray);
  vec3 nearest = toward - ray * along;
  float miss = length(nearest);
  float pixel = max(along, 1e-5) / pxPerRad;
  share = along > 0.0 ? clamp(0.5 + (radius - miss) / pixel, 0.0, 1.0) : 0.0;
  float reach = min(miss, radius * 0.9995);
  float back = sqrt(radius * radius - reach * reach);
  normal = (-(miss > 1e-9 ? nearest / miss : vec3(0.0)) * reach - ray * back) / radius;
  return along - back;
}
// Glare around a source. It falls to nothing, so it has no edge.
float glare(vec3 eye, vec3 ray, vec3 at, float radius) {
  vec3 toward = at - eye;
  float along = dot(toward, ray);
  if (along <= 0.0) return 0.0;
  float size = max(radius, 1.1 * along / pxPerRad);
  float miss = length(toward - ray * along) / size;
  return max(0.0, 1.0 / (1.0 + miss * miss) - 1.0 / 901.0);
}
float dither() { return fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); }
// Where a ray is inside a sphere at the origin.
bool within(vec3 eye, vec3 ray, float radius, out float near, out float far) {
  float b = dot(eye, ray), h = b * b - dot(eye, eye) + radius * radius;
  if (h <= 0.0) return false;
  h = sqrt(h);
  near = max(0.0, -b - h);
  far = -b + h;
  return far > 0.0;
}
`;

export const main = `
void main() {
  #include <logdepthbuf_fragment>
  vec3 ray = normalize(vRay);
  vec3 eye = -(transpose(basis) * center);
  trace(eye, ray);
  gl_FragColor = vec4(light, 1.0 - open) * opacity;
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
