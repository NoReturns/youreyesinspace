import { AddEquation, CustomBlending, DoubleSide, Float32BufferAttribute, InstancedBufferGeometry, Mesh, OneFactor, OneMinusSrcAlphaFactor,
  ShaderMaterial, Vector2, type IUniform } from 'three';
import common from '../shaders/common.glsl?raw';
import lighting from '../shaders/lighting.glsl?raw';
import type { RingLook } from './material';

/** Shape of the two rings, in kilometres and radians. Both are slightly eccentric, and the main ring breathes in width. */
export const RING_SHAPE = {
  /** Mean width of the main ring, and its once and twice around changes. Together they span the measured 4.8 to 9.1 km (Morgado and others 2021). Bérard and others
   * 2017 and Gomes-Júnior and others 2025 found the width changing with longitude, most likely as these two modes. */
  width: [6.95, 2.08, .30], phases: [.7, .1708],
  /** Excursion of the radius. Within the 3.3 km by which a circle fits the measurements. The outer ring's long axis lies apart. */
  lean: [2.5, 2.5, .85],
  /** Mean normal optical depth of the main ring at its mean width. It carries the same material everywhere, so it is denser where narrow. */
  depth: .444,
} as const;
/** One full turn of the main ring, in scene seconds. Inner particles overtake outer ones. */
const TURN = 480;

const shape = `
uniform vec4 c1r;
uniform vec2 c2r;
uniform vec3 depths;
uniform vec3 tint;
uniform float exposure;
uniform vec3 pole;
uniform vec3 body;
uniform mat3 toBody;
uniform float turned;     // angle the rings have turned, modulo one turn
uniform float seconds;
const float ROUND = 6.2831853;
float middle(int ring, float around) { return ring == 0 ? c1r.x + ${RING_SHAPE.lean[0].toFixed(3)} * cos(around - ${RING_SHAPE.phases[0]})
  : c2r.x + ${RING_SHAPE.lean[1].toFixed(3)} * cos(around - ${RING_SHAPE.phases[0] + RING_SHAPE.lean[2]}); }
float width(float around) { return ${RING_SHAPE.width[0]} + ${RING_SHAPE.width[1].toFixed(3)} * cos(around - ${RING_SHAPE.phases[0]}) + ${RING_SHAPE.width[2]} * cos(2.0 * around + ${RING_SHAPE.phases[1]}); }
// Depth across the main ring, x from -0.5 to 0.5. Its edges are crowded in some places and hardly at all in others, as observed.
float profile(float x, float around) {
  float edged = mix(depths.y, depths.x, smoothstep(0.20, 0.40, abs(x)));
  return mix(${RING_SHAPE.depth}, edged, 0.62 + 0.38 * cos(2.0 * around - 0.6));
}
float knot(ivec2 p, int count) {
  uvec2 q = uvec2((p.x % count + count) % count, p.y + 4096) * uvec2(2654435769u, 3266489917u);
  uint h = (q.x ^ (q.y >> 3) ^ q.y) * 668265263u; h ^= h >> 15; h *= 2246822519u; h ^= h >> 13;
  return float(h >> 8) / 16777215.0 - 0.5;
}
float patches(float turns, float across, int count) {
  vec2 p = vec2(turns * float(count), across), i = floor(p), f = p - i;
  f = f * f * (3.0 - 2.0 * f);
  ivec2 k = ivec2(i);
  return mix(mix(knot(k, count), knot(k + ivec2(1, 0), count), f.x), mix(knot(k + ivec2(0, 1), count), knot(k + ivec2(1), count), f.x), f.y);
}
// Crowding that turns with the ring. Particles drift through it. One whole turn fits the circle, so nothing repeats and there is no seam.
// Each size disappears once a pixel (kilometres along and across) can no longer hold it.
float crowding(float turns, float r, vec2 pixel) {
  float bend = 2.6 * patches(turns, r / 9.0, 211);
  float sum = 0.95 * patches(turns, (r + 3.0 * bend) / 11.0 + 30.0, 31);
  sum += 1.05 * patches(turns, (r + bend) / 2.6, 173) * (1.0 - smoothstep(0.4, 1.1, max(pixel.x / 14.0, pixel.y / 2.6)));
  sum += 0.75 * patches(turns, (r + 1.7 * bend) / 1.1 + 70.0, 541) * (1.0 - smoothstep(0.4, 1.1, max(pixel.x / 4.5, pixel.y / 1.1)));
  sum += 0.45 * patches(turns, (r + bend) / 0.45 + 11.0, 1699) * (1.0 - smoothstep(0.4, 1.1, max(pixel.x / 1.4, pixel.y / 0.45)));
  return exp(1.15 * sum);
}
// Crowded places are brighter than the plain layer says, because their clumps stand up and catch light on their own. Illustrative.
float relief(float rel) { return clamp(0.22 + 0.74 * rel, 0.34, 1.75); }
// Light sent to the eye by a thin layer of dusty ice, scattered once. Seen from the lit or from the unlit side.
float scattered(float tau, float mu, float mu0, bool same) {
  return same ? mu0 / (mu0 + mu) * (1.0 - exp(-tau * (1.0 / mu + 1.0 / mu0)))
    : abs(mu - mu0) < 0.002 ? tau / mu * exp(-tau / mu) : mu0 / (mu0 - mu) * (exp(-tau / mu0) - exp(-tau / mu));
}
// The body keeps the Sun from part of the rings when the light is low.
float bodyShade(vec3 world, vec3 L) {
  vec3 P = toBody * (world - uBodyPos) / body, D = toBody * L / body;
  float along = -dot(P, D) / dot(D, D);
  return along > 0.0 ? smoothstep(0.992, 1.008, length(P + D * along)) : 1.0;
}
`;

const swarmVertex = common + '\n' + lighting + `
#include <logdepthbuf_pars_vertex>
precision highp int;
uniform vec2 counts;      // particles in the main and in the outer ring
uniform float perPixel;   // kilometres in one pixel at one kilometre
uniform vec3 grain;       // least and greatest size, and depth of the middle of one swarm in the main ring
uniform float grain2;     // the same depth in the outer ring
varying vec2 vAt;
varying float vDepth;
varying vec3 vColor;
bool isPerspectiveMatrix(mat4 m) { return m[2][3] == -1.0; }
` + shape + `
uint state;
float draw() {
  state = state * 747796405u + 2891336453u;
  uint word = ((state >> ((state >> 28) + 4u)) ^ state) * 277803737u;
  return float(((word >> 22) ^ word) >> 8) / 16777216.0;
}
// Opacity of a round swarm, added up over its face, against that of one too thin to hide itself. And back.
float spread(float x) { return x / (1.0 + 0.25 * x); }
void main() {
  state = uint(gl_InstanceID) * 3141592653u + 1977u; draw();
  bool main_ = float(gl_InstanceID) < counts.x;
  float start = ROUND * draw(), x = draw() - 0.5, sized = draw(), keep = draw(), tone = draw();
  if (!main_) x = 0.4247 * sqrt(-2.0 * log(1.0 - 0.995 * draw())) * cos(ROUND * draw()) * c2r.y;
  // Kepler's third law. Nearer particles overtake farther ones.
  float out_ = main_ ? x * ${RING_SHAPE.width[0]} : c2r.x - c1r.x + x;
  float angle = start - 1.5 * out_ / c1r.x * ROUND / ${TURN.toFixed(1)} * seconds, around = angle + turned;
  // The edge is not a cut line. The last particles thin out over a few hundred metres.
  float stray = main_ ? 0.22 * sqrt(-2.0 * log(1.0 - 0.99 * draw())) * cos(ROUND * draw()) : 0.0;
  float wide = width(around), r = main_ ? middle(0, around) + x * wide + stray : middle(1, around) + x;
  vec3 world = (modelMatrix * vec4(r * sin(angle), 0.0, r * cos(angle), 1.0)).xyz;
  float far = length(world), pixel = far * perPixel;
  vec3 V = -world / far, L = normalize(uSunPos - world);
  float up = dot(V, pole), sun = dot(L, pole), mu = max(abs(up), 0.012), mu0 = max(abs(sun), 0.004);
  // Many small, dense swarms and few large ones, which are faint dust.
  float size = 1.0 / mix(1.0 / grain.x, 1.0 / grain.y, sized);
  float crowd = crowding(angle / ROUND + 0.5, r, vec2(0.0));
  float rel = main_ ? profile(x, around) / ${RING_SHAPE.depth} * crowd : 0.45 + 0.55 * crowd;
  // Far away, fewer swarms each stand for more material. Every swarm fades on its own, so none pops.
  float part = min(1.0, pow(0.35 / pixel, 2.0));
  float held = clamp((1.3 * part - keep) / (0.3 * part), 0.0, 1.0), mean_ = part * 1.3 >= 1.0 ? 1.0 - 0.5 * pow(max(0.0, 1.0 - part), 2.0) / (0.3 * part) : 1.15 * part;
  float tau = (main_ ? grain.z : grain2) * pow(grain.x / size, 0.6) * rel;
  // A swarm is a flat round cloud, smoothed by about half a pixel. What it hides in all stays the same at any distance.
  float tall = sqrt(mu * mu * size * size + (1.0 - mu * mu) * 0.09 * size * size), blur = 0.55 * pixel;
  float long_ = sqrt(size * size + blur * blur), high = sqrt(tall * tall + blur * blur);
  // Lit as part of the layer it belongs to.
  float layer = main_ ? ${RING_SHAPE.depth} * ${RING_SHAPE.width[0]} / wide * rel : depths.z * rel;
  // Smoothing carries swarms past the rim of a ring that is only a pixel or so high. They thin by as much, so that the ring
  // as a whole neither hides nor returns more than its true height allows.
  float held_ = 1.0 - exp(-layer / mu), rise = (main_ ? wide : 1.2 * c2r.y) * mu, share_ = rise / sqrt(rise * rise + 5.0 * high * high);
  float calm = -log(1.0 - share_ * held_) * mu / max(layer * share_, 1e-5);
  float e = spread(1.17 * tau * size / tall) * size * tall / (long_ * high) * min(1.0, calm) * held / mean_;
  vDepth = e / (1.0 - 0.25 * min(e, 3.9)) * uAlpha;
  vAt = position.xy * 2.6;
  vec3 side = normalize(cross(pole, V)), top = cross(V, side);
  float glow = scattered(layer, mu, mu0, up * sun > 0.0) / (1.0 - exp(-layer / mu));
  float phase = 0.60 + 0.40 * pow(max(0.0, dot(V, L)), 2.0);
  vColor = tint * exposure * glow * (main_ ? relief(rel) : 1.0) * (0.55 + 0.6 * tone + 0.9 * pow(tone, 12.0)) * phase * bodyShade(world, L) * shadowAt(world, L) * uSunColor;
  gl_Position = vDepth < 0.002 ? vec4(2.0, 2.0, 2.0, 1.0)
    : projectionMatrix * viewMatrix * vec4(world + side * vAt.x * long_ + top * vAt.y * high, 1.0);
  #include <logdepthbuf_vertex>
}`;
const swarmFragment = common + `
#include <logdepthbuf_pars_fragment>
varying vec2 vAt;
varying float vDepth;
varying vec3 vColor;
void main() {
  #include <logdepthbuf_fragment>
  float a = 1.0 - exp(-vDepth * max(0.0, exp(-0.5 * dot(vAt, vAt)) - 0.034));
  if (a < 0.001) discard;
  gl_FragColor = vec4(vColor, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * a, a);
}`;

/** Swarms in the main and in the outer ring, and the least and greatest size, in kilometres. */
const SWARMS = { main: 340_000, outer: 50_000, size: [.035, .45] } as const;

/**
 * Chariklo's two rings as swarms of particles on their own orbits, accepted by the owner in Batch 2R2 (treatment B). Each swarm
 * stands for many metre-sized particles. Nothing is stored: every swarm's place follows from its number and the clock.
 */
export class OrbitingRings {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private readonly own: Record<string, IUniform>;
  constructor(look: RingLook, lit: Record<string, IUniform>, shared: Record<string, IUniform>) {
    const { main, outer, size: [least, most] } = SWARMS;
    // Depth of one swarm, so that all of them together hold the measured amount of material.
    const face = 2 * Math.PI * least ** .6 * (most ** .4 - least ** .4) / .4 / (1 / least - 1 / most), circle = (r: number) => 2 * Math.PI * r;
    const deep = RING_SHAPE.depth * circle(look.c1r) * RING_SHAPE.width[0] / (main * face);
    const deep2 = look.depths[2] * circle(look.c2r) * look.c2rWidth * 1.0645 / (outer * face);
    this.own = { ...lit, ...shared, c1r: { value: [look.c1r, ...look.c1rWidth, 0] }, c2r: { value: [look.c2r, look.c2rWidth] }, depths: { value: look.depths },
      tint: { value: look.color }, exposure: { value: look.exposure }, body: { value: look.body }, turned: { value: 0 }, seconds: { value: 0 },
      perPixel: { value: .001 }, counts: { value: [main, outer] }, grain: { value: [least, most, deep] }, grain2: { value: deep2 } };
    const geometry = new InstancedBufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    geometry.setIndex([0, 1, 2, 0, 2, 3]);
    geometry.instanceCount = main + outer;
    this.mesh = new Mesh(geometry, new ShaderMaterial({ vertexShader: swarmVertex, fragmentShader: swarmFragment, side: DoubleSide, transparent: true,
      depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, uniforms: this.own }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
    const size = new Vector2();
    this.mesh.onBeforeRender = (renderer, _, camera) => {
      this.own.perPixel.value = 2 / (camera.projectionMatrix.elements[5] * renderer.getDrawingBufferSize(size).y);
    };
  }
  update(seconds: number): void {
    this.own.seconds.value = seconds;
    this.own.turned.value = (seconds / TURN % 1) * 2 * Math.PI;
  }
  dispose(): void { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
