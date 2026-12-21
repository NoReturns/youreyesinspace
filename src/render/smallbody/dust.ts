import { AddEquation, CustomBlending, InstancedBufferAttribute, InstancedBufferGeometry, Float32BufferAttribute, Matrix4, Mesh, OneFactor,
  OneMinusSrcAlphaFactor, ShaderMaterial, Vector3, type IUniform, type Quaternion } from 'three';
import common from '../shaders/common.glsl?raw';
import lighting from '../shaders/lighting.glsl?raw';

/** Where a small impact threw up dust, and for how long. The frame has +y along the ground normal and +x downrange. */
export interface DustState { readonly offset: Vector3; readonly rotation: Quaternion; readonly seconds: number }
/** One restrained burst of dust. Kilometres and scene seconds. */
export interface DustLook {
  readonly puffs: number; readonly grains: number;
  /** Slowest and fastest dust, and the pull and size of the body it leaves. */
  readonly speed: readonly [number, number]; readonly gravity: number; readonly radius: number;
  /** When the thinning dust starts to fade, and when the last of it is gone. */
  readonly fade: readonly [number, number];
  readonly color: readonly [number, number, number];
  /** Which member of the scene it lies on. It also shades the dust. */
  readonly member: number;
}

const vertex = `
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec3 heading;
attribute vec4 trait;     // speed, kind (0 dust, 1 grain), delay, seed
uniform float seconds;
uniform float gravity;
uniform float radius;
uniform vec2 fade;
uniform mat4 toBody;
uniform vec3 extent;
uniform vec3 bodySun;
uniform vec3 sunLocal;
varying vec2 vAt;
varying float vOpacity;
varying float vLit;
varying float vKind;
varying float vSeed;
void main() {
  float t = max(seconds - trait.z, 0.0), run = trait.x * t;
  // Thrown out on its own path, and pulled back. The pull weakens with height.
  vec3 p = heading * (run + 0.0015 * trait.w);
  p.y -= 0.5 * gravity * t * t / (1.0 + 2.0 * run / radius);
  float above = p.y + dot(p.xz, p.xz) / (2.0 * radius);
  float size = trait.y > 0.5 ? mix(0.00014, 0.00048, trait.w * trait.w * trait.w) : 0.0007 + 0.062 * run * (0.7 + 0.6 * trait.w);
  // The same dust spread over a wider patch hides less.
  float thin = trait.y > 0.5 ? 0.8 : min(0.5, 0.5 * pow(0.0013 / size, 1.5));
  vOpacity = t <= 0.0 ? 0.0 : thin * smoothstep(0.0, 0.25, t) * smoothstep(-0.004, 0.001, above) * (1.0 - smoothstep(fade.x, fade.y, seconds + 4.0 * trait.w));
  // Dust behind the body is in its shadow.
  vec3 q = (toBody * vec4(p, 1.0)).xyz / extent, s = bodySun / extent;
  float along = -dot(q, s) / dot(s, s);
  float sun = along > 0.0 ? smoothstep(0.94, 1.02, length(q + s * along)) : 1.0;
  // The side of the cloud toward the Sun shades the rest a little.
  float depth = dot(p - vec3(0.0, 0.45 * length(p), 0.0), sunLocal) / max(length(p), 1e-4);
  vLit = sun * (0.74 + 0.34 * clamp(depth, -0.6, 0.8)) * (0.88 + 0.24 * trait.w);
  vAt = position.xy; vKind = trait.y; vSeed = trait.w;
  vec4 view = viewMatrix * modelMatrix * vec4(p, 1.0);
  float spin = trait.w * 40.0;
  view.xy += mat2(cos(spin), sin(spin), -sin(spin), cos(spin)) * position.xy * vec2(1.0, trait.y > 0.5 ? 0.75 : 1.0) * size;
  gl_Position = vOpacity < 0.0015 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * view;
  #include <logdepthbuf_vertex>
}`;
const fragment = common + '\n' + lighting + `
#include <logdepthbuf_pars_fragment>
uniform vec3 tint;
varying vec2 vAt;
varying float vOpacity;
varying float vLit;
varying float vKind;
varying float vSeed;
float speck(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float mottle(vec2 p) {
  vec2 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f);
  return mix(mix(speck(i), speck(i + vec2(1, 0)), f.x), mix(speck(i + vec2(0, 1)), speck(i + vec2(1)), f.x), f.y);
}
void main() {
  #include <logdepthbuf_fragment>
  float r = dot(vAt, vAt);
  if (r >= 1.0) discard;
  // Uneven patches of grains, not smooth balls of smoke.
  float body = vKind > 0.5 ? 1.0 - smoothstep(0.45, 1.0, r) : pow(1.0 - r, 1.6) * 3.4 * mottle(vAt * 2.6 + vSeed * 57.0) * mottle(vAt * 7.3 + vSeed * 91.0) * mottle(vAt * 15.0 + vSeed * 23.0) * 1.9;
  float a = clamp(vOpacity * body * uAlpha, 0.0, 1.0);
  if (a < 0.0008) discard;
  gl_FragColor = vec4(tint * uSunColor * vLit + tint * 0.03, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * a, a);
}`;

/** The same numbers on every display and after every restart. */
function* sequence(seed: number): Generator<number, never> {
  for (;;) {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    yield ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
}

/** Dust from one impact. Every grain follows a path that depends only on the time since the impact, so nothing is simulated or stored. */
export class Dust {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  constructor(private readonly look: DustLook, lit: Record<string, IUniform>, half: Vector3) {
    const count = look.puffs + look.grains, heading = new Float32Array(count * 3), trait = new Float32Array(count * 4);
    const next = sequence(1130), random = () => next.next().value, bell = () => random() + random() + random() - 1.5;
    // Real ejecta leaves in streaks, because the ground is lumpy. A little more speed goes downrange. Most dust is slow, and no speed is favoured, so the cloud has no hard front.
    const rays = Array.from({ length: 70 }, () => ({ turn: 2 * Math.PI * random(), rise: .86 + .40 * bell(), speed: .65 + .75 * random(), width: .02 + .07 * random() }));
    for (let i = 0; i < count; i++) {
      const ray = random() < .5 ? rays[Math.floor(random() * rays.length)] : null;
      const turn = ray ? ray.turn + ray.width * bell() : random() * 2 * Math.PI;
      const rise = Math.min(1.5, Math.max(.35, ray ? ray.rise + ray.width * bell() : .95 + .55 * bell()));
      const [slow, fast] = look.speed, v = (slow + (fast - slow) * random() ** 1.9) * (ray?.speed ?? .75 + .5 * random()) * (1 + .15 * Math.cos(turn));
      heading.set([Math.cos(rise) * Math.cos(turn), Math.sin(rise), Math.cos(rise) * Math.sin(turn)], i * 3);
      trait.set([v, i < look.puffs ? 0 : 1, .9 * random() ** 2, random()], i * 4);
    }
    const geometry = new InstancedBufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    geometry.setIndex([0, 1, 2, 0, 2, 3]);
    geometry.setAttribute('heading', new InstancedBufferAttribute(heading, 3));
    geometry.setAttribute('trait', new InstancedBufferAttribute(trait, 4));
    geometry.instanceCount = count;
    this.mesh = new Mesh(geometry, new ShaderMaterial({ vertexShader: vertex, fragmentShader: fragment, transparent: true, depthWrite: false,
      blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
      uniforms: { ...lit, extent: { value: half }, bodySun: { value: new Vector3(0, 1, 0) }, seconds: { value: 0 }, gravity: { value: look.gravity }, radius: { value: look.radius },
        fade: { value: look.fade }, toBody: { value: new Matrix4() }, sunLocal: { value: new Vector3(0, 1, 0) }, tint: { value: look.color } } }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
  }
  update(state: DustState | undefined, body: Mesh, toSun: Vector3): void {
    const u = this.mesh.material.uniforms;
    this.mesh.visible = state !== undefined && state.seconds > 0 && state.seconds < this.look.fade[1];
    if (!state || !this.mesh.visible) return;
    this.mesh.position.copy(state.offset);
    this.mesh.quaternion.copy(state.rotation);
    u.seconds.value = state.seconds;
    (u.sunLocal.value as Vector3).copy(toSun).applyQuaternion(state.rotation.clone().invert());
    (u.bodySun.value as Vector3).copy(toSun).applyQuaternion(body.quaternion.clone().invert());
    const one = new Vector3(1, 1, 1);
    (u.toBody.value as Matrix4).compose(body.position, body.quaternion, one).invert()
      .multiply(new Matrix4().compose(state.offset, state.rotation, one));
  }
  dispose(): void { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
