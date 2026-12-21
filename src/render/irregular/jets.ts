import { AdditiveBlending, BufferAttribute, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial, type IUniform } from 'three';

/** Source in body axes, direction, length, width at the far end and strength. Lengths are kilometres. */
export type DustJet = readonly [x: number, y: number, z: number, dx: number, dy: number, dz: number,
  length: number, width: number, strength: number];

const vertex = `
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec3 origin;
attribute vec3 heading;
attribute vec4 extent; // length, width, strength, seed
uniform mat4 toLight;
uniform vec3 sunLocal;
varying vec2 vAt;
varying vec3 vLight;
varying vec2 vGain;
void main() {
  vec3 eye = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;
  vec3 at = origin + heading * extent.x * position.y;
  vec3 view = normalize(at - eye);
  vec3 side = cross(heading, view);
  float across = length(side);
  side /= max(across, 1e-4);
  vAt = vec2(position.x, position.y);
  // Sunlight on the source drives the jet. Looking along it, the ribbon fades.
  vGain = vec2(extent.z * smoothstep(-0.05, 0.35, dot(heading, sunLocal)) * smoothstep(0.10, 0.55, across), extent.w);
  vec3 p = at + side * position.x * extent.y * (0.16 + 0.84 * position.y);
  vLight = (toLight * vec4(p, 1.0)).xyz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  #include <logdepthbuf_vertex>
}`;
const fragment = `
#include <logdepthbuf_pars_fragment>
precision highp sampler2DShadow;
uniform sampler2DShadow shadowDepth;
uniform vec3 sunLocal;
uniform float uAlpha;
varying vec2 vAt;
varying vec3 vLight;
varying vec2 vGain;
float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 23758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = p - i;
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
void main() {
  #include <logdepthbuf_fragment>
  float t = vAt.y, s = vAt.x;
  // The body's turn is the only clock, so every display and restart agrees.
  float flow = atan(sunLocal.z, sunLocal.x) * 3.0;
  float wisp = 0.55 + 0.9 * noise(vec2(s * 4.0 + vGain.y * 17.0, t * 3.0 - flow)) * noise(vec2(s * 9.0 + vGain.y * 31.0, t * 7.0 - flow * 1.7));
  float body = exp(-5.0 * s * s) * (1.0 - smoothstep(0.75, 1.0, abs(s)));
  float fade = smoothstep(0.0, 0.05, t) * pow(1.0 - t, 1.7) / (0.35 + 1.6 * t);
  float lit = all(greaterThan(vLight, vec3(0.0))) && all(lessThan(vLight, vec3(1.0))) ? textureLod(shadowDepth, vLight, 0.0) : 1.0;
  gl_FragColor = vec4(vec3(0.115, 0.108, 0.100) * vGain.x * body * fade * wisp * mix(0.06, 1.0, lit) * uAlpha, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function makeDustJets(jets: readonly DustJet[], light: Record<string, IUniform>, alpha: IUniform): Mesh<InstancedBufferGeometry, ShaderMaterial> {
  const geometry = new InstancedBufferGeometry(), rows = 24;
  const position: number[] = [], index: number[] = [];
  for (let i = 0; i <= rows; i++) position.push(-1, i / rows, 0, 1, i / rows, 0);
  for (let i = 0; i < rows; i++) index.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
  geometry.setAttribute('position', new BufferAttribute(Float32Array.from(position), 3));
  geometry.setIndex(index);
  const pick = (f: (jet: DustJet, i: number) => number[], size: number) =>
    new InstancedBufferAttribute(Float32Array.from(jets.flatMap(f)), size);
  geometry.setAttribute('origin', pick(j => [j[0], j[1], j[2]], 3));
  geometry.setAttribute('heading', pick(j => { const n = Math.hypot(j[3], j[4], j[5]); return [j[3] / n, j[4] / n, j[5] / n]; }, 3));
  geometry.setAttribute('extent', pick((j, i) => [j[6], j[7], j[8], i], 4));
  geometry.instanceCount = jets.length;
  const mesh = new Mesh(geometry, new ShaderMaterial({ vertexShader: vertex, fragmentShader: fragment,
    uniforms: { ...light, uAlpha: alpha }, transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  return mesh;
}
