import { AddEquation, BackSide, BoxGeometry, CustomBlending, DataUtils, Float32BufferAttribute, InstancedBufferAttribute,
  InstancedBufferGeometry, Matrix3, Matrix4, Mesh, OneFactor, OneMinusSrcAlphaFactor, Quaternion, ShaderMaterial, Vector2, Vector3, Vector4,
  type IUniform } from 'three';
import { ATLAS_AREA_RATE, ATLAS_CLOCK, ATLAS_DIFFUSE, ATLAS_DUST_GAIN, ATLAS_EPOCH, ATLAS_JETS } from './look';

/**
 * Coma, jets and tails of 3I/ATLAS, laid out in the scene axes (y the orbit pole, z the Sun), as accepted by the owner
 * (V18 Batch 3, treatment A, "grains"): every mark is a swarm of grains on its own path. Far out, the paths come from the
 * Finson-Probstein model (Screensaver DeveloperTools/v18-batch03/dust.py). Near the nucleus they leave the jets and the
 * sunlit side now. Brightness follows from cross-section: a column of dust with optical depth tau returns tau times the
 * light of a dark surface of the same albedo (0.04), shaped by the dust's phase function, then brightened ATLAS_DUST_GAIN
 * times. Starlight behind is dimmed by the true optical depth. The gas glow (green C2 coma, blue CO+ tail) is marched in a
 * box around the comet.
 */
export interface CometLook {
  /** Prepared grain file in reach-smallbodies, without extension. */
  readonly field: string;
  /** Radius of the bright coma, km: the comet is prepared while this could fill a pixel and released once it cannot. The faint
   * outer tails are not counted, so the resources go soon after departure. */
  readonly reach: number;
}

const HEADER = 8, RECORD = 24;
/** Near-nucleus grains are at most this old, in real seconds; older ones come from the model file. */
const NEAR_AGE = 60 * 2 ** 12;
const NEAR_BINS = 13;
/** Cycle of the slow drift of the far grains along their own velocities, in real hours. */
const FLOW_HOURS = 24;
const DUST_TINT = [1.0, .93, .84];       // slightly red, as the dust was measured before perihelion
const ENHANCE_KM = 3000, ENHANCE_POWER = .8;
/** On-screen size, in pixels (one standard deviation), over which swarms fade out. */
const FADE_PX = [10, 28] as const;
/** Swarms drawn. The model's grains are sampled down to FAR_SWARMS, each carrying its share. */
const FAR_SWARMS = 140_000, NEAR_SWARMS = 120_000;
const ALBEDO = .104;                     // light of tau = 1 against a lit face of the nucleus (skin bright 0.105 at albedo 0.04)

const common = `
uniform float hours;
uniform float gain;
uniform float view;         // distance of the camera from the nucleus, km
uniform vec4 jetMean[3];
uniform vec4 jetU[3];
uniform vec4 jetW[3];
uniform vec4 jetMore[3];
uniform mat4 toBody;
uniform vec3 extent;
uniform vec3 bodySun;
uniform vec3 sceneSun;
const float TAU_ = 6.2831853;
vec3 jetAt(int j, float h) {
  float t = TAU_ * h / jetW[j].w + jetMore[j].x, a = jetU[j].w;
  return normalize(jetMean[j].xyz * cos(a) + (jetU[j].xyz * cos(t) + jetW[j].xyz * sin(t)) * sin(a));
}
// A mix of forward and back scattering like that measured for comet dust. 1 when the Sun is behind the viewer.
float hg(float g, float c) { return (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * c, 1.5); }
float phaseLaw(float cosPhase) {
  float c = -cosPhase;
  return (0.78 * hg(0.68, c) + 0.22 * hg(-0.5, c)) / (0.78 * hg(0.68, -1.0) + 0.22 * hg(-0.5, -1.0));
}
// 1 in sunlight, 0 in the nucleus's shadow. p is in scene kilometres from the nucleus centre.
float sunlit(vec3 world) {
  vec3 q = (toBody * vec4(world, 1.0)).xyz / extent, s = bodySun / extent;
  float along = -dot(q, s) / dot(s, s);
  return along > 0.0 ? smoothstep(0.9, 1.05, length(q + s * along)) : 1.0;
}
uint state;
float draw() {
  state = state * 747796405u + 2891336453u;
  uint word = ((state >> ((state >> 28) + 4u)) ^ state) * 277803737u;
  return float(((word >> 22) ^ word) >> 8) / 16777216.0;
}
float bell() { return draw() + draw() + draw() - 1.5; }
// Outer dust is far fainter than the coma core. As in processed telescope images (the 1/rho enhancement), light from dust
// farther than ENHANCE_KM from the nucleus is raised with its distance, up to the camera's own distance: only views from
// outside the cloud are enhanced. Extinction of the stars behind stays physical.
float enhance(float r) { return pow(clamp(r, ${ENHANCE_KM.toFixed(1)}, max(view, ${ENHANCE_KM.toFixed(1)})) / ${ENHANCE_KM.toFixed(1)}, ${ENHANCE_POWER.toFixed(2)}); }
`;

// ------------------------------------------------------------------------------------------------ grains
const grainVertex = `
#include <common>
#include <logdepthbuf_pars_vertex>
precision highp int;
uniform vec3 uSunPos;
uniform vec3 uSunColor;
uniform float uAlpha;
uniform float perPixel;
uniform float area;        // cross-section of one swarm, km2 (far) or per second of release (near)
uniform float near;        // 1 for grains leaving now, 0 for the model's grains
uniform vec3 tint;
attribute vec3 at;
attribute vec3 speed;
attribute vec2 kind;       // log10 radius in micrometres, age in days
varying vec2 vAt;
varying vec3 vColor;
varying float vDepth;
` + common + `
void main() {
  state = uint(gl_InstanceID) * 2654435769u + (near > 0.5 ? 7919u : 104729u); draw();
  vec3 p; float share, size;
  float seconds = hours * 3600.0;
  if (near < 0.5) {
    // The model's grains drift on along their own velocities and are renewed once a day, faded in and out.
    float u = fract(draw() + hours / ${FLOW_HOURS.toFixed(1)});
    p = at + speed * 1e-3 * (u - 0.5) * ${(FLOW_HOURS * 3600).toFixed(1)};
    share = area * 6.0 * u * (1.0 - u);
    size = 0.35 + 0.03 * length(at) * (0.5 + draw());
  } else {
    // Released within the last ${NEAR_AGE / 3600} hours. Equal numbers in each doubling of age, each standing for as much dust as its stretch of time.
    int bin = gl_InstanceID % ${NEAR_BINS};
    float first = bin == 0 ? 0.0 : 60.0 * exp2(float(bin - 1)), width = bin == 0 ? 60.0 : first;
    float u = fract(draw() + seconds / width), age = first + u * width;
    float radius = pow(10.0, mix(0.3, 3.6, draw()));                       // micrometres
    float pick = draw(), v = 5.0 * pow(radius / 100.0, -0.5) * (0.6 + 0.8 * draw()) * ${(1 / Math.sqrt(ATLAS_EPOCH.sunAu / 2)).toFixed(4)};
    float leave = seconds - age;
    vec3 d;
    float sum = 0.0; int jet = -1;
    for (int j = 0; j < 3; j++) { sum += jetMean[j].w; if (jet < 0 && pick < sum) jet = j; }
    if (jet >= 0) {
      vec3 axis = jetAt(jet, leave / 3600.0), side = normalize(cross(axis, abs(axis.y) < 0.9 ? vec3(0, 1, 0) : vec3(1, 0, 0)));
      float spread = jetMore[jet].y * abs(bell()) * 1.4, turn = TAU_ * draw();
      d = normalize(axis * cos(spread) + (side * cos(turn) + cross(axis, side) * sin(turn)) * sin(spread));
    } else {
      // The whole sunlit side, strongest under the Sun.
      vec3 a = normalize(vec3(bell(), bell(), bell()));
      a -= sceneSun * dot(a, sceneSun); a = normalize(a);
      float c = sqrt(draw());
      d = sceneSun * c + a * sqrt(1.0 - c * c);
    }
    // Radiation pressure: beta = 0.57 / radius, against the Sun's pull of ${(5.93e-3 / ATLAS_EPOCH.sunAu ** 2).toExponential(3)} m/s2 here.
    float push = 0.5 * 0.57 / radius * ${(5.93e-3 / ATLAS_EPOCH.sunAu ** 2).toExponential(4)} * age * age;
    p = d * (1.25 + v * age * 1e-3) - sceneSun * push * 1e-3;
    share = area * width * 6.0 * u * (1.0 - u);
    size = 0.05 + 0.08 * length(p) * (0.5 + draw());
  }
  vec4 world = modelMatrix * vec4(p, 1.0);
  float far = length(world.xyz), pixel = far * perPixel;
  float s = sqrt(size * size + 0.49 * pixel * pixel);
  // Swarms that loom large because they pass close to the camera fade out, as foreground haze would be lost in the
  // glare: that keeps the overdraw bounded however close the camera comes.
  float keep = 1.0 - smoothstep(${FADE_PX[0].toFixed(1)}, ${FADE_PX[1].toFixed(1)}, s / pixel);
  bool thinned = keep <= 0.0;
  float depth = share * keep / (TAU_ * s * s);
  vec3 V = -world.xyz / far, L = normalize(uSunPos - world.xyz);
  float light = phaseLaw(dot(V, L)) * sunlit(world.xyz);
  vColor = tint * uSunColor * ${ALBEDO} * gain * light * depth * enhance(length(p)) * uAlpha;
  vDepth = depth * uAlpha;
  vAt = position.xy * 2.6;
  vec3 side = normalize(cross(V, abs(V.y) < 0.9 ? vec3(0, 1, 0) : vec3(1, 0, 0))), top = cross(V, side);
  gl_Position = thinned || max(vColor.r, vDepth) < 1e-7 ? vec4(2.0, 2.0, 2.0, 1.0)
    : projectionMatrix * viewMatrix * vec4(world.xyz + (side * vAt.x + top * vAt.y) * s, 1.0);
  #include <logdepthbuf_vertex>
}`;
const grainFragment = `
#include <common>
#include <logdepthbuf_pars_fragment>
varying vec2 vAt;
varying vec3 vColor;
varying float vDepth;
void main() {
  #include <logdepthbuf_fragment>
  float g = exp(-0.5 * dot(vAt, vAt));
  if (g < 0.012) discard;
  gl_FragColor = vec4(vColor * g, min(1.0, vDepth * g));
  #include <colorspace_fragment>
}`;

// ------------------------------------------------------------------------------------------------ gas
// C2 glows green around the nucleus (Haser-like daughter, scale ~60,000 km); CO+ streams away from the Sun along the ion tail.
// Both are illustrative in brightness. Marched along the ray with steps dense near the nucleus.
const gasMarch = `
uniform vec3 gas;          // C2 strength, CO+ strength, scale of the C2 coma in km
float gasAt(vec3 p, out float ion) {
  float r = max(length(p), 2.0);
  float c2 = exp(-r / gas.z) * (1.0 - exp(-r / 6000.0)) / (r * r);
  // The ion tail leaves within about 4 degrees of the anti-solar direction, broadening and fading downstream.
  vec3 axis = normalize(-sceneSun + vec3(0.03, 0.05, 0.0));
  float x = dot(p, axis), w = 900.0 + 0.045 * max(x, 0.0);
  float across = length(p - axis * x);
  float rays = 0.55 + 0.45 * sin(across / w * 9.0 + sin(x / 9.0e4 - hours * 0.9) * 2.0 + float(int(x / 2.0e5)));
  ion = x > -2000.0 ? smoothstep(-2000.0, 4000.0, x) * exp(-pow(across / w, 2.0)) / (w * w) * exp(-x / 1.4e6) * rays : 0.0;
  return c2;
}
`;

const gasVertex = `
#include <common>
#include <logdepthbuf_pars_vertex>
varying vec3 vWorld;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
  #include <logdepthbuf_vertex>
}`;
const gasFragment = `
#include <common>
#include <logdepthbuf_pars_fragment>
uniform vec3 uSunPos;
uniform vec3 uSunColor;
uniform vec3 uBodyPos;
uniform float uAlpha;
uniform mat3 toScene;
uniform vec3 spans;         // half-width of the box, km, in x
uniform int steps;
varying vec3 vWorld;
` + common + gasMarch + `
// Built-in asinh is log(x + sqrt(x*x + 1)) on some drivers (ANGLE/D3D): for large negative x that
// cancels to log(0) = -Inf, and the march then samples NaN positions, which bloom spreads into a block.
float asinhStable(float x) { float a = abs(x); return sign(x) * log(a + sqrt(a * a + 1.0)); }
void main() {
  #include <logdepthbuf_fragment>
  vec3 dir = normalize(vWorld), o = toScene * (-uBodyPos), d = toScene * dir;
  // The part of the ray inside the box, and its closest approach to the nucleus.
  vec3 inv = 1.0 / d, t0 = (-spans.x - o) * inv, t1 = (spans.x - o) * inv;
  float near_ = max(max(min(t0.x, t1.x), min(t0.y, t1.y)), max(min(t0.z, t1.z), 0.0));
  float far_ = min(min(max(t0.x, t1.x), max(t0.y, t1.y)), max(t0.z, t1.z));
  if (far_ <= near_) discard;
  // Stop at the nucleus, an ellipsoid close to its outline.
  vec3 bo = (toBody * vec4(-uBodyPos, 1.0)).xyz / extent, bd = mat3(toBody) * dir / extent;
  float A = dot(bd, bd), B = dot(bo, bd), C = dot(bo, bo) - 0.9;
  float disc = B * B - A * C;
  if (disc > 0.0) { float hit = (-B - sqrt(disc)) / A; if (hit > 0.0) far_ = min(far_, hit); }
  float tc = clamp(-dot(o, d), near_, far_), b = max(length(o + d * tc), 0.6);
  // Steps spread as sinh about the closest approach: fine near the nucleus, coarse far out.
  float u0 = asinhStable((near_ - tc) / b), u1 = asinhStable((far_ - tc) / b);
  float jitter = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
  vec3 light = vec3(0.0); float depth = 0.0;
  for (int i = 0; i < 96; i++) {
    if (i >= steps) break;
    float ua = mix(u0, u1, (float(i) + jitter) / float(steps)), dt = b * cosh(ua) * (u1 - u0) / float(steps);
    float t = tc + b * sinh(ua);
    vec3 p = o + d * t;
    float ion, c2 = gasAt(p, ion);
    light += exp(-depth) * dt * gain * (gas.x * c2 * vec3(0.42, 1.0, 0.52) + gas.y * ion * vec3(0.38, 0.62, 1.0));
  }
  float a = clamp(1.0 - exp(-depth), 0.0, 1.0) * uAlpha;
  gl_FragColor = vec4(light * uSunColor * uAlpha, a);
  #include <colorspace_fragment>
}`;

function blend(material: ShaderMaterial): ShaderMaterial {
  Object.assign(material, { transparent: true, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor,
    blendDst: OneMinusSrcAlphaFactor });
  return material;
}

/**
 * How much the dust and gas are brightened against the nucleus. Beside the nucleus, ATLAS_DUST_GAIN. Farther out the exposure
 * follows the view, as a telescope's would: the coma's surface brightness falls about as one over the distance, so wider views
 * are exposed longer, most of all the views of the inner coma, where the nucleus no longer fills the frame. Stated on the card.
 */
const EXPOSURE: readonly (readonly [number, number])[] = [[40, 1], [400, 13], [2000, 100], [2e4, 580], [5e5, 6250], [2e6, 21000]];
export const atlasExposure = (distanceKm: number) => {
  const x = Math.log(Math.max(EXPOSURE[0][0], distanceKm));
  let k = 0;
  while (k < EXPOSURE.length - 2 && x > Math.log(EXPOSURE[k + 1][0])) k++;
  const [a, b] = [EXPOSURE[k], EXPOSURE[k + 1]], u = (x - Math.log(a[0])) / (Math.log(b[0]) - Math.log(a[0]));
  return ATLAS_DUST_GAIN * Math.exp(Math.log(a[1]) + u * (Math.log(b[1]) - Math.log(a[1])));
};

export class Coma {
  readonly meshes: Mesh[] = [];
  private readonly shared: Record<string, IUniform>;
  private readonly size = new Vector2();
  private readonly body: IUniform;

  /** The grain file, fetched while the voyage is still on its way. */
  static async load(look: CometLook, base: string): Promise<ArrayBuffer> {
    const response = await fetch(new URL(`${base}reach-smallbodies/${look.field}.bin`, document.baseURI));
    if (!response.ok) throw new Error('Missing ' + look.field);
    return response.arrayBuffer();
  }

  constructor(readonly look: CometLook, buffer: ArrayBuffer, lit: Record<string, IUniform>, half: Vector3) {
    this.body = lit.uBodyPos;
    const view = new DataView(buffer), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 8, view.getUint32(4, true))));
    if (head.schema !== 1 || head.body !== look.field) throw new Error('Unexpected grain file ' + look.field);
    const offset = 8 + view.getUint32(4, true), count = head.grains as number;
    const records = new DataView(buffer, offset - HEADER);
    const jets = ATLAS_JETS;
    const total = jets.reduce((sum, jet) => sum + jet.weight, 0) / (1 - ATLAS_DIFFUSE);
    this.shared = {
      hours: { value: 0 }, gain: { value: ATLAS_DUST_GAIN }, view: { value: 0 }, toBody: { value: new Matrix4() }, extent: { value: half }, bodySun: { value: new Vector3(0, 0, 1) },
      sceneSun: { value: new Vector3(0, 0, 1) },
      jetMean: { value: jets.map(j => new Vector4(...j.mean.toArray(), j.weight / total)) },
      jetU: { value: jets.map(j => new Vector4(...j.u.toArray(), j.degrees * Math.PI / 180)) },
      jetW: { value: jets.map(j => new Vector4(...j.w.toArray(), j.hours)) },
      jetMore: { value: jets.map(j => new Vector4(j.phase, j.width * Math.PI / 180, 0, 0)) },
    };
    // Grains younger than the near-nucleus population are left to it.
    const keep: number[] = [];
    for (let i = 0; i < count; i++) if (records.getUint16(HEADER + i * RECORD + 20, true) && DataUtils.fromHalfFloat(records.getUint16(HEADER + i * RECORD + 20, true)) * 86400 > NEAR_AGE) keep.push(i);
    const area = head.area / count;            // km2 of cross-section carried by each model grain
    // An even sample of the older grains is drawn; each then carries the cross-section of those left out.
    const stride = Math.max(1, keep.length / FAR_SWARMS);
    const sample = stride > 1 ? Array.from({ length: Math.floor(keep.length / stride) }, (_, n) => keep[Math.floor(n * stride)]) : keep;
    const gas = { value: new Vector3(1.0e-3, 1.0e-3, 6.0e4) };
    {
      const at = new Float32Array(sample.length * 3), speed = new Float32Array(sample.length * 3), kind = new Float32Array(sample.length * 2);
      sample.forEach((i, n) => {
        const o = HEADER + i * RECORD;
        for (let k = 0; k < 3; k++) { at[n * 3 + k] = records.getFloat32(o + k * 4, true); speed[n * 3 + k] = DataUtils.fromHalfFloat(records.getUint16(o + 12 + k * 2, true)); }
        kind[n * 2] = DataUtils.fromHalfFloat(records.getUint16(o + 18, true)); kind[n * 2 + 1] = DataUtils.fromHalfFloat(records.getUint16(o + 20, true));
      });
      const quad = () => {
        const geometry = new InstancedBufferGeometry();
        geometry.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
        geometry.setIndex([0, 1, 2, 0, 2, 3]);
        return geometry;
      };
      const far = quad();
      far.setAttribute('at', new InstancedBufferAttribute(at, 3));
      far.setAttribute('speed', new InstancedBufferAttribute(speed, 3));
      far.setAttribute('kind', new InstancedBufferAttribute(kind, 2));
      far.instanceCount = sample.length;
      const near = quad();
      near.setAttribute('at', new InstancedBufferAttribute(new Float32Array(3), 3, false, 1e9));
      near.setAttribute('speed', new InstancedBufferAttribute(new Float32Array(3), 3, false, 1e9));
      near.setAttribute('kind', new InstancedBufferAttribute(new Float32Array(2), 2, false, 1e9));
      near.instanceCount = NEAR_SWARMS;
      // Each near swarm stands for its stretch of release time divided among the swarms of its age.
      const perNear = ATLAS_AREA_RATE / (near.instanceCount / NEAR_BINS);
      for (const [geometry, nearFlag, share] of [[far, 0, area * keep.length / sample.length], [near, 1, perNear]] as const) {
        const material = blend(new ShaderMaterial({ vertexShader: grainVertex, fragmentShader: grainFragment,
          uniforms: { ...lit, ...this.shared, perPixel: { value: .001 }, area: { value: share }, near: { value: nearFlag }, tint: { value: new Vector3(...DUST_TINT) } } }));
        const mesh = new Mesh(geometry, material);
        mesh.frustumCulled = false;
        mesh.renderOrder = 4;
        mesh.onBeforeRender = (renderer, _, camera) => {
          material.uniforms.perPixel.value = 2 / (camera.projectionMatrix.elements[5] * renderer.getDrawingBufferSize(this.size).y);
        };
        this.meshes.push(mesh);
      }
    }
    // The gas is marched inside one box around the comet.
    const span = 1.6e6;
    const gasBox = new Mesh(new BoxGeometry(2 * span, 2 * span, 2 * span), blend(new ShaderMaterial({
      vertexShader: gasVertex, fragmentShader: gasFragment, side: BackSide, depthTest: false,
      uniforms: { ...lit, ...this.shared, gas, toScene: { value: new Matrix3() }, spans: { value: new Vector3(span, 0, 0) }, steps: { value: 28 } } })));
    gasBox.frustumCulled = false;
    gasBox.renderOrder = 3;
    this.meshes.push(gasBox);
  }

  /** Place the coma for scene time `seconds`. `frame` turns scene axes into the world; `nucleus` is the solid body. */
  update(seconds: number, frame: Quaternion, nucleus: Mesh, toSun: Vector3): void {
    const u = this.shared;
    u.hours.value = seconds * ATLAS_CLOCK / 3600;
    u.view.value = (this.body.value as Vector3).length();
    u.gain.value = atlasExposure(u.view.value);
    for (const mesh of this.meshes) mesh.quaternion.copy(frame);
    const back = frame.clone().invert();
    (u.sceneSun.value as Vector3).copy(toSun).applyQuaternion(back).normalize();
    (u.bodySun.value as Vector3).copy(toSun).applyQuaternion(nucleus.quaternion.clone().invert());
    // World (camera-relative) to the nucleus's own axes. The group stands at the body; its parent places it.
    const origin = nucleus.parent ? nucleus.parent.position.clone().add(nucleus.position) : nucleus.position.clone();
    (u.toBody.value as Matrix4).compose(origin, nucleus.quaternion, new Vector3(1, 1, 1)).invert();
    const gasBox = this.meshes[this.meshes.length - 1].material as ShaderMaterial;
    (gasBox.uniforms.toScene.value as Matrix3).setFromMatrix4(new Matrix4().makeRotationFromQuaternion(back));
  }

  dispose(): void {
    for (const mesh of this.meshes) { mesh.geometry.dispose(); (mesh.material as ShaderMaterial).dispose(); }
  }
}
