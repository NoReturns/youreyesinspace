import {
  AddEquation, CustomBlending, DataTexture, DoubleSide, Float32BufferAttribute, FloatType, Group, HalfFloatType,
  InstancedBufferGeometry, LinearFilter, LinearMipmapLinearFilter, Matrix3, Matrix4, Mesh, NearestFilter, OneFactor,
  OneMinusSrcAlphaFactor, Quaternion, RGFormat, RGBAFormat, BufferGeometry, ShaderMaterial, UnsignedByteType, Vector2, Vector3,
  Vector4, DataUtils, type IUniform, type WebGLRenderer,
} from 'three';
import { buildRingTables, keplerOmega, RING_EXTENT, type RingTables } from './profile';

/**
 * Saturn's rings for REACH-V18-SATURN-RINGS-S1 (isolated development candidate).
 *
 *  L0: one continuous sheet drawn from the tabulated radial optical depth (profile.ts), lit by single scattering plus a
 *      multiple-scattering term, with Saturn's oblate shadow.
 *  L1: one bounded B-ring sector of instanced aggregate swarms. Each swarm stands for an unresolved population of ring
 *      particles; together they carry a fraction of the same optical depth, which the sheet gives up where they are drawn.
 *  The same transmission tables darken Saturn's globe through `patchGlobeShadow`.
 *
 * Nothing in production imports this module. It is wired only from the development fixture `src/dev/saturn-rings.ts`.
 */

/** The representative B-ring sector. Radii in km from Saturn's centre, azimuthal half-width in radians. */
export const L1_SECTOR = { inner: 104_400, outer: 105_600, halfWidth: 0.8 * Math.PI / 180, centre: 105_000 } as const;
/** Share of the local optical depth the swarms carry at full weight; the sheet keeps the rest. */
export const L1_SHARE = 0.6;
/**
 * Optical reconciliation of L1 with L0, measured (DeveloperTools/v18-saturn-rings/calibrate.mjs). Clumped swarms block less
 * light than a uniform layer of the same mean optical depth, and their varied tone and relief composite slightly darker, so
 * at full L1 weight the swarms carry `content` times their nominal share and are lit up to `light` times brighter, in proportion to their weight.
 */
export const L1_CALIBRATION = { content: 2.0, light: 1.2 } as const;
/** Per-swarm brightness spread (tone 1 ± spread), matched by eye at the graze pose to the sheet's unresolved clumping texture. */
export const L1_TONE = 0.2;
/** Self-gravity wakes trail the orbital direction by about 20 degrees (modeled orientation). */
export const WAKE_CANT = 21 * Math.PI / 180;

export interface SaturnRingOptions {
  /** Active L1 swarms (instances). 0 disables L1. */
  swarms: number;
  /** Multiplier on the differential (shear) rate of the swarms relative to the co-orbiting sector. 1 = Keplerian. */
  shearRate: number;
  /** Display gain applied to the reflected light, matched once against the lit globe (illustrative calibration). */
  gain: number;
}

export const CHUNK = /* glsl */`
uniform sampler2D uSatT0;
uniform sampler2D uSatT1;
uniform vec2 uSatExtent;
float satU(float r) { return (r - uSatExtent.x) / (uSatExtent.y - uSatExtent.x); }
// ln of transmission at inverse cosine m, from transmission tabulated at m = 1, 2, 4 ... 128.
float satLogT(vec4 a, vec4 b, float m) {
  float c[8] = float[8](a.x, a.y, a.z, a.w, b.x, b.y, b.z, b.w);
  for (int i = 0; i < 8; i++) c[i] = log(clamp(c[i], 1e-7, 1.0));
  if (m <= 1.0) return c[0] * m;
  if (m >= 128.0) return c[7] * m / 128.0;
  float k = floor(log2(m));
  int i = int(k);
  float lo = exp2(k);
  return mix(c[i], c[min(i + 1, 7)], (m - lo) / lo);
}
`;

export const LIGHT = /* glsl */`
uniform vec3 uSunPos;
uniform vec3 uSunColor;
uniform float uSunRadius;
uniform vec3 uBodyPos;
uniform vec3 uPole;
uniform mat3 uToRing;
uniform vec2 uGlobe;      // equatorial radius, polar/equatorial
uniform float uGain;
uniform vec4 uSector;     // inner, outer, half-width (rad), centre azimuth (rad)
uniform vec2 uL1;         // share carried by swarms, mean swarm size (km); share 0 = no L1
uniform float perPixel;   // km per pixel at 1 km
uniform float uDebug;     // development: 1 shows transmission and optical depth instead of light
// Sun visible past Saturn's oblate globe from world point P.
float globeShade(vec3 P, vec3 L) {
  vec3 q = uToRing * (P - uBodyPos), d = uToRing * L;
  q.y /= uGlobe.y; d.y /= uGlobe.y;
  float along = -dot(q, d) / dot(d, d);
  if (along <= 0.0) return 1.0;
  float miss = length(q + d * along) / uGlobe.x;
  float soft = max(uSunRadius / max(length(uSunPos - P), 1.0) * along * length(d) / uGlobe.x, 4e-4);
  return smoothstep(1.0 - soft, 1.0 + soft, miss);
}
// Weight of the L1 swarms at a place of the ring: inside the sector, and only where a swarm spans a few pixels.
float sectorWeight(float r, float az) {
  float x = (r - uSector.x) / (uSector.y - uSector.x), y = az / uSector.z * 0.5 + 0.5;
  return smoothstep(0.0, 0.5, x) * smoothstep(1.0, 0.5, x) * smoothstep(0.0, 0.5, y) * smoothstep(1.0, 0.5, y);
}
// Unresolved clumping of the sheet: value noise at the swarms' own scale, so that where swarms are not drawn the sheet shows the
// same granularity at the same distances (illustrative surrogate; flat, without parallax or shear).
float grainHash(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float grainNoise(vec2 p) {
  vec2 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f);
  return mix(mix(grainHash(i), grainHash(i + vec2(1, 0)), f.x), mix(grainHash(i + vec2(0, 1)), grainHash(i + vec2(1, 1)), f.x), f.y);
}
float scaleWeight(float pixelKm) { return 1.0 - smoothstep(0.16, 0.42, pixelKm / uL1.y); }
float wrapAngle(float a) { return a - 6.2831853 * floor((a + 3.14159265) / 6.2831853); }
// Light reflected (same side) or diffusely transmitted (far side) by a layer, per unit incident flux, in display units.
// Single scattering (Chandrasekhar's thin-layer solution) plus a simple multiple-scattering term for dense rings.
// sat: 1 - exp(-0.45 tau), the saturating rise of lit-side brightness with optical depth (modeled: denser, more closely packed
// ring material looks brighter in reflected light until it is thick; calibrated to Cassini natural-colour contrast).
vec3 layerLight(vec3 tint, float albedo, float dust, float mu, float mu0, bool same, float Tv, float Ts, float Tp, float cosAlpha, float sat) {
  float alpha = acos(clamp(cosAlpha, -1.0, 1.0));
  // Macroscopic ice: broadly backscattering, with an opposition surge. Dust: forward-scattering Henyey-Greenstein, g = 0.7.
  float icy = 0.55 + 0.9 * pow(0.5 + 0.5 * cosAlpha, 2.0) + 0.45 * exp(-alpha / 0.05);
  float g = 0.7, hg = (1.0 - g * g) / pow(1.0 + g * g + 2.0 * g * cosAlpha, 1.5);
  float phase = mix(icy, hg, dust);
  float tauV = -log(max(Tv, 1e-7));
  float single = same ? mu0 / (mu0 + mu) * (1.0 - Tp)
    : abs(mu - mu0) < 2e-3 * mu ? tauV * Tv : mu0 / (mu0 - mu) * (Ts - Tv);
  float multiple = same ? 0.34 * albedo * mu0 * (1.0 - Tv) * (1.0 - Ts) : 0.34 * albedo * mu0 * 4.0 * Ts * (1.0 - Ts) * (1.0 - Tv) * 0.5;
  float response = same ? mix(0.3, 1.0, sat) : 1.0;
  return uGain * tint * response * (albedo * phase * 0.25 * single + multiple * (1.0 - dust));
}
`;

const sheetVertex = /* glsl */`
#include <common>
#include <logdepthbuf_pars_vertex>
varying vec3 vLocal;
varying vec3 vWorld;
void main() {
  vLocal = position;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
  #include <logdepthbuf_vertex>
}`;

const sheetFragment = CHUNK + LIGHT + /* glsl */`
#include <logdepthbuf_pars_fragment>
uniform sampler2D uSatColour;
uniform sampler2D uSatDust;
varying vec3 vLocal;
varying vec3 vWorld;
void main() {
  #include <logdepthbuf_fragment>
  float r = length(vLocal.xz), u = satU(r);
  if (u <= 0.0 || u >= 1.0) discard;
  vec2 g = vec2(dFdx(u), dFdy(u));
  vec2 at = vec2(u, 0.5);
  vec4 a = textureGrad(uSatT0, at, vec2(g.x, 0.0), vec2(g.y, 0.0));
  vec4 b = textureGrad(uSatT1, at, vec2(g.x, 0.0), vec2(g.y, 0.0));
  vec4 colour = textureGrad(uSatColour, at, vec2(g.x, 0.0), vec2(g.y, 0.0));
  float dust = textureGrad(uSatDust, at, vec2(g.x, 0.0), vec2(g.y, 0.0)).r;
  vec3 V = normalize(-vWorld), L = normalize(uSunPos - vWorld);
  float nv = dot(uPole, V), nl = dot(uPole, L);
  float mu = max(abs(nv), 1e-3), mu0 = max(abs(nl), 1e-3);
  // The swarms take a share of the optical depth where they are drawn. The sheet keeps the rest.
  float az = wrapAngle(atan(-vLocal.z, vLocal.x) - uSector.w);
  float inside = sectorWeight(r, az), scaled = scaleWeight(length(vWorld) * perPixel);
  float keep = 1.0 - uL1.x * inside * scaled;
  // Unresolved clumping in the swarms' own frame: elongated along the canted trailing wake direction, at their size.
  vec2 d = vec2(r, r * az) / uL1.y;
  vec2 gp = vec2(dot(d, vec2(${Math.sin(WAKE_CANT).toFixed(4)}, ${(-Math.cos(WAKE_CANT)).toFixed(4)})) / 1.15, dot(d, vec2(${Math.cos(WAKE_CANT).toFixed(4)}, ${Math.sin(WAKE_CANT).toFixed(4)})) / 0.62);
  float grain = (grainNoise(gp * 0.9) - 0.5) + 0.6 * (grainNoise(gp * 2.1 + 17.0) - 0.5);
  float surrogate = 1.0 + (uL1.x > 0.0 ? 0.55 : 0.0) * grain * scaled * (1.0 - inside);
  float Tv = exp(keep * satLogT(a, b, 1.0 / mu)), Ts = exp(keep * satLogT(a, b, 1.0 / mu0));
  float Tp = exp(keep * satLogT(a, b, 1.0 / mu + 1.0 / mu0));
  float cover = 1.0 - Tv;
  if (cover < 1e-5) discard;
  float sat = 1.0 - exp(satLogT(a, b, 0.45));
  vec3 light = layerLight(colour.rgb, colour.a, dust, mu, mu0, nv * nl > 0.0, Tv, Ts, Tp, dot(L, V), sat);
  light *= globeShade(vWorld, L) * uSunColor * surrogate;
  gl_FragColor = vec4(light / cover, 1.0);
  if (uDebug > 0.5) { gl_FragColor = vec4(Tv, -satLogT(a, b, 1.0) / 5.0, keep, 1.0); return; }
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * cover, cover);
}`;

const swarmVertex = CHUNK + LIGHT + /* glsl */`
#include <common>
#include <logdepthbuf_pars_vertex>
precision highp int;
uniform sampler2D uSatColour;
uniform sampler2D uSatDust;
uniform sampler2D uLanes;   // per lane: phase within one slot, identity of slot 0
uniform vec4 uLaneGeom;     // inner radius, lane width (km), lanes, slots per lane
uniform vec3 uSlot;         // slot angle (rad), particles around one lane, area per swarm (km^2)
uniform float uNeutral;    // development: 1 removes per-swarm tone, relief and sub-grains
uniform float uTone;       // per-swarm brightness spread (illustrative), matched to the sheet's unresolved clumping
uniform float uContent;
uniform float uSwarmLight;  // light gain of the swarms per unit opacity, calibrated so the sector's mean luminance is conserved     // content gain: swarm optical depth needed to block, on average, what its share of the sheet blocked
uniform mat3 uToWorld;
varying vec2 vQ;
varying float vPeak;
varying vec3 vColour;
varying vec2 vSun;
varying vec3 vDetail;  // seed offset, and how far the swarm is resolved into sub-grains (0-1)
uint state;
float draw() {
  state = state * 747796405u + 2891336453u;
  uint word = ((state >> ((state >> 28) + 4u)) ^ state) * 277803737u;
  return float(((word >> 22) ^ word) >> 8) / 16777216.0;
}
float gauss() { return sqrt(-2.0 * log(1.0 - 0.9999 * draw())) * cos(6.2831853 * draw()); }
void main() {
  int lanes = int(uLaneGeom.z), slots = int(uLaneGeom.w);
  int lane = gl_InstanceID / slots, slot = gl_InstanceID - lane * slots;
  vec2 ld = texelFetch(uLanes, ivec2(lane, 0), 0).xy;
  float u = float(slot) + ld.x;
  // Identity: the lane and the particle's place around it. Fixed for as long as the swarm exists.
  uint id = uint(mod(ld.y + float(slot), uSlot.y));
  state = id * 2654435761u + uint(lane) * 2246822519u + 1013904223u; draw(); draw();
  float radial = draw(), along = draw(), sized = gauss(), tone = draw(), height = gauss(), stretch = draw();
  float r = uLaneGeom.x + (float(lane) + radial) * uLaneGeom.y;
  float azRel = -uSector.z + (u + along - 0.5) * uSlot.x, az = uSector.w + azRel;
  float size = uL1.y * exp(0.38 * sized - 0.072);
  vec3 radialDir = vec3(cos(az), 0.0, -sin(az)), ahead = vec3(-sin(az), 0.0, -cos(az));
  vec3 local = r * radialDir + vec3(0.0, 0.12 * size * height, 0.0);
  vec3 world = uBodyPos + uToWorld * local;
  float far = length(world), pixel = far * perPixel;
  // Weight from the slot position without jitter: zero exactly where a swarm enters or leaves its slot.
  float w = sectorWeight(r, -uSector.z + u * uSlot.x) * scaleWeight(pixel);
  float tauN = -satLogT(textureLod(uSatT0, vec2(satU(r), 0.5), 0.0), textureLod(uSatT1, vec2(satU(r), 0.5), 0.0), 1.0);
  float content = uContent * uL1.x * w * tauN * uSlot.z * exp(2.0 * 0.38 * sized - 2.0 * 0.38 * 0.38);
  if (content < 1e-4 * uSlot.z) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  // An elongated cloud in the ring plane, along the trailing wake direction, a little thick.
  vec3 a1 = uToWorld * normalize(-cos(${WAKE_CANT.toFixed(4)}) * ahead + sin(${WAKE_CANT.toFixed(4)}) * radialDir);
  vec3 n = uPole, a2 = cross(n, a1);
  float l1 = size * (0.95 + 0.4 * stretch), l2 = size * 0.62, h = size * 0.12;
  vec3 V = -world / far, L = normalize(uSunPos - world);
  vec3 e1 = normalize(abs(dot(V, n)) < 0.999 ? cross(V, n) : cross(V, a1)), e2 = cross(V, e1);
  // Covariance seen across the line of sight, smoothed by about half a pixel.
  float p11 = dot(e1, a1), p12 = dot(e1, a2), p13 = dot(e1, n), p21 = dot(e2, a1), p22 = dot(e2, a2), p23 = dot(e2, n);
  float blur = 0.5 * pixel;
  float c11 = l1 * l1 * p11 * p11 + l2 * l2 * p12 * p12 + h * h * p13 * p13 + blur * blur;
  float c22 = l1 * l1 * p21 * p21 + l2 * l2 * p22 * p22 + h * h * p23 * p23 + blur * blur;
  float c12 = l1 * l1 * p11 * p21 + l2 * l2 * p12 * p22 + h * h * p13 * p23;
  float mid = 0.5 * (c11 + c22), dev = sqrt(max(0.25 * (c11 - c22) * (c11 - c22) + c12 * c12, 0.0));
  float k1 = mid + dev, k2 = max(mid - dev, 1e-6);
  float angle = 0.5 * atan(2.0 * c12, c11 - c22);
  vec3 v1 = cos(angle) * e1 + sin(angle) * e2, v2 = -sin(angle) * e1 + cos(angle) * e2;
  // The cloud's whole content is fixed; spread over its projected footprint it gives the peak line-of-sight depth.
  vPeak = content / (6.2831853 * sqrt(k1 * k2));
  // Behind the sheet from here: seen through what the sheet keeps.
  float nv = dot(n, V), nl = dot(n, L), mu = max(abs(nv), 1e-3), mu0 = max(abs(nl), 1e-3);
  vec2 at = vec2(satU(r), 0.5);
  vec4 ta = textureLod(uSatT0, at, 0.0), tb = textureLod(uSatT1, at, 0.0);
  float keep = 1.0 - uL1.x * w;
  float behind = height * nv < 0.0 ? exp(keep * satLogT(ta, tb, 1.0 / mu)) : 1.0;
  // Lit as part of its layer: the layer's light per unit of the light it blocks. Varied a little per swarm, mean one.
  float Tv = exp(satLogT(ta, tb, 1.0 / mu)), Ts = exp(satLogT(ta, tb, 1.0 / mu0)), Tp = exp(satLogT(ta, tb, 1.0 / mu + 1.0 / mu0));
  vec4 colour = textureLod(uSatColour, at, 0.0);
  float dust = textureLod(uSatDust, at, 0.0).r;
  float sat = 1.0 - exp(satLogT(ta, tb, 0.45));
  vec3 light = layerLight(colour.rgb, colour.a, dust, mu, mu0, nv * nl > 0.0, Tv, Ts, Tp, dot(L, V), sat) / max(1.0 - Tv, 1e-4);
  vColour = (1.0 + (uSwarmLight - 1.0) * w) * light * mix(1.0 + 2.0 * uTone * (tone - 0.5), 1.0, uNeutral) * behind * globeShade(world, L) * uSunColor;
  vPeak *= behind;
  // Direction toward the Sun across the footprint, for the illustrative relief of each clump.
  vec2 s = vec2(dot(L, v1), dot(L, v2));
  vSun = length(s) > 1e-4 ? normalize(s) * min(1.0, length(s) * 1.6) : vec2(0.0);
  vQ = position.xy * 3.0;
  // A swarm many pixels across resolves into its own clumps (illustrative). Its mean opacity is unchanged.
  vDetail = vec3(draw() * 61.0, draw() * 47.0, smoothstep(10.0, 40.0, sqrt(k2) / pixel) * (1.0 - uNeutral));
  vSun *= 1.0 - uNeutral;
  gl_Position = projectionMatrix * viewMatrix * vec4(world + (v1 * sqrt(k1) * position.x + v2 * sqrt(k2) * position.y) * 3.0, 1.0);
  #include <logdepthbuf_vertex>
}`;

export const swarmFragment = /* glsl */`
#include <logdepthbuf_pars_fragment>
varying vec2 vQ;
varying float vPeak;
varying vec3 vColour;
varying vec2 vSun;
varying vec3 vDetail;
float h2(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float n2(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
void main() {
  #include <logdepthbuf_fragment>
  float q = dot(vQ, vQ);
  if (q > 9.0) discard;
  float clumps = 0.62 * n2(vQ * 2.2 + vDetail.xy) + 0.38 * n2(vQ * 5.1 + vDetail.yx);
  float detail = mix(1.0, smoothstep(0.25, 0.75, clumps) * 2.0, vDetail.z);
  float a = 1.0 - exp(-vPeak * detail * max(0.0, exp(-0.5 * q) - 0.0111) / 0.9889);
  if (a < 1e-4) discard;
  float relief = (1.0 + 0.45 * dot(vQ / 3.0, vSun)) * mix(1.0, 0.75 + 0.5 * clumps, vDetail.z);
  gl_FragColor = vec4(vColour * relief, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * a, a);
}`;

let tableCache: RingTables | null = null;
/** The tabulated profile is built once per page and shared by every view of it (CPU memory only). */
export function ringTables(width: number): RingTables {
  if (!tableCache || tableCache.width !== width) tableCache = buildRingTables(width);
  return tableCache;
}

function halfTexture(levels: Float32Array[], width: number): DataTexture {
  const half = levels.map(l => Uint16Array.from(l, v => DataUtils.toHalfFloat(v)));
  const texture = new DataTexture(half[0], width, 1, RGBAFormat, HalfFloatType);
  texture.mipmaps = half.map((data, i) => ({ data, width: Math.max(1, width >> i), height: 1 })) as unknown as typeof texture.mipmaps;
  texture.generateMipmaps = false;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}
function byteTexture(levels: Uint8Array[], width: number): DataTexture {
  const texture = new DataTexture(levels[0], width, 1, RGBAFormat, UnsignedByteType);
  texture.mipmaps = levels.map((data, i) => ({ data, width: Math.max(1, width >> i), height: 1 })) as unknown as typeof texture.mipmaps;
  texture.generateMipmaps = false;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/** GPU tables of one view. */
export class RingTextures {
  readonly t0: DataTexture;
  readonly t1: DataTexture;
  readonly colour: DataTexture;
  readonly dust: DataTexture;
  readonly tables: RingTables;
  constructor(maxTextureSize: number) {
    const width = maxTextureSize >= 16384 ? 16384 : 8192;
    this.tables = ringTables(width);
    this.t0 = halfTexture(this.tables.transmission[0], width);
    this.t1 = halfTexture(this.tables.transmission[1], width);
    this.colour = byteTexture(this.tables.colour, width);
    this.dust = byteTexture(this.tables.colourDust, width);
  }
  /** Bytes uploaded to the GPU (all mip levels). */
  get bytes(): number {
    const levels = this.tables.transmission[0].length;
    let texels = 0;
    for (let i = 0; i < levels; i++) texels += Math.max(1, this.tables.width >> i);
    return texels * (8 + 8 + 4 + 4);
  }
  dispose(): void { for (const t of [this.t0, this.t1, this.colour, this.dust]) t.dispose(); }
}

/** Lane layout of the L1 population for a swarm budget. Deterministic in the budget alone. */
export function laneLayout(swarms: number) {
  const { inner, outer, halfWidth, centre } = L1_SECTOR;
  const radial = outer - inner, arc = 2 * halfWidth * centre;
  const lanes = Math.max(4, Math.round(Math.sqrt(swarms * radial / arc)));
  const target = 2 * halfWidth / Math.max(2, Math.floor(swarms / lanes) - 1);
  const around = Math.round(2 * Math.PI / target), slot = 2 * Math.PI / around;
  const slots = Math.ceil(2 * halfWidth / slot) + 1;
  const laneWidth = radial / lanes, spacing = Math.sqrt(laneWidth * centre * slot);
  return { lanes, slots, around, slot, laneWidth, spacing, instances: lanes * slots, area: laneWidth * centre * slot };
}

const _q = new Quaternion();
const _m4 = new Matrix4();
const _size = new Vector2();

/** Saturn's candidate rings for one view. */
export class SaturnRings {
  readonly group = new Group();
  readonly sheet: Mesh<BufferGeometry, ShaderMaterial>;
  readonly swarms: Mesh<InstancedBufferGeometry, ShaderMaterial> | null = null;
  readonly textures: RingTextures;
  readonly layout: ReturnType<typeof laneLayout> | null = null;
  /** Shared with the S2 traversal corridor (development only), which reuses the S1 tables, light and L1 share. */
  readonly uniforms: Record<string, IUniform>;
  private readonly lanes: DataTexture | null = null;
  private readonly laneData: Float32Array | null = null;
  private readonly lanePhase: Float64Array | null = null;
  private readonly laneRate: Float64Array | null = null;
  private readonly toRing = new Matrix3();
  private readonly toWorld = new Matrix3();
  /** Azimuth (ring frame, rad) of the sector centre at the last update. */
  sectorAzimuth = 0;

  constructor(renderer: WebGLRenderer, readonly options: SaturnRingOptions, textures?: RingTextures) {
    this.textures = textures ?? new RingTextures(renderer.capabilities.maxTextureSize);
    const layout = options.swarms > 0 ? laneLayout(options.swarms) : null;
    this.layout = layout;
    this.uniforms = {
      uSatT0: { value: this.textures.t0 }, uSatT1: { value: this.textures.t1 },
      uSatColour: { value: this.textures.colour }, uSatDust: { value: this.textures.dust },
      uSatExtent: { value: new Vector2(RING_EXTENT.inner, RING_EXTENT.outer) },
      uSunPos: { value: new Vector3() }, uSunColor: { value: new Vector3(1, 1, 1) }, uSunRadius: { value: 695_700 },
      uBodyPos: { value: new Vector3() }, uPole: { value: new Vector3(0, 1, 0) },
      uToRing: { value: this.toRing }, uToWorld: { value: this.toWorld },
      uGlobe: { value: new Vector2(60_268, 0.902) }, uGain: { value: options.gain },
      uSector: { value: new Vector4(L1_SECTOR.inner, L1_SECTOR.outer, L1_SECTOR.halfWidth, 0) },
      uL1: { value: new Vector2(layout ? L1_SHARE : 0, layout ? layout.spacing * 0.95 : 1) },
      perPixel: { value: 1e-3 }, uDebug: { value: 0 }, uContent: { value: L1_CALIBRATION.content }, uSwarmLight: { value: L1_CALIBRATION.light }, uNeutral: { value: 0 }, uTone: { value: L1_TONE },
      uLanes: { value: null }, uLaneGeom: { value: new Vector4() }, uSlot: { value: new Vector3() },
    };
    // The sheet: a flat annulus in the ring plane, circumscribing the modeled extent so no polygon edge is ever drawn.
    const segments = 720, rings = 32, inner = RING_EXTENT.inner * 0.995, outer = RING_EXTENT.outer / Math.cos(Math.PI / segments) * 1.001;
    const positions: number[] = [], index: number[] = [];
    for (let j = 0; j <= rings; j++) {
      const r = inner + (outer - inner) * j / rings;
      for (let i = 0; i < segments; i++) { const a = 2 * Math.PI * i / segments; positions.push(r * Math.cos(a), 0, -r * Math.sin(a)); }
    }
    for (let j = 0; j < rings; j++) for (let i = 0; i < segments; i++) {
      const a = j * segments + i, b = j * segments + (i + 1) % segments, c = a + segments, d = b + segments;
      index.push(a, b, d, a, d, c);
    }
    const sheetGeometry = new BufferGeometry();
    sheetGeometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
    sheetGeometry.setIndex(index);
    const blending = { transparent: true, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation,
      blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor } as const;
    this.sheet = new Mesh(sheetGeometry, new ShaderMaterial({ vertexShader: sheetVertex, fragmentShader: sheetFragment,
      uniforms: this.uniforms, side: DoubleSide, ...blending }));
    this.sheet.frustumCulled = false;
    this.sheet.renderOrder = 4;
    this.group.add(this.sheet);
    if (layout) {
      this.laneData = new Float32Array(layout.lanes * 2);
      this.lanePhase = new Float64Array(layout.lanes);
      this.laneRate = new Float64Array(layout.lanes);
      // Each lane starts at a fixed, seeded phase and turns at the Keplerian rate of its radius.
      let seed = 0x9e3779b9;
      for (let k = 0; k < layout.lanes; k++) {
        seed = Math.imul(seed ^ (seed >>> 16), 0x45d9f3b) >>> 0;
        this.lanePhase[k] = (seed / 4294967296) * 2 * Math.PI;
        this.laneRate[k] = keplerOmega(L1_SECTOR.inner + (k + 0.5) * layout.laneWidth) - keplerOmega(L1_SECTOR.centre);
      }
      this.lanes = new DataTexture(this.laneData, layout.lanes, 1, RGFormat, FloatType);
      this.lanes.minFilter = this.lanes.magFilter = NearestFilter;
      this.lanes.generateMipmaps = false;
      this.uniforms.uLanes.value = this.lanes;
      (this.uniforms.uLaneGeom.value as Vector4).set(L1_SECTOR.inner, layout.laneWidth, layout.lanes, layout.slots);
      (this.uniforms.uSlot.value as Vector3).set(layout.slot, layout.around, layout.area);
      const geometry = new InstancedBufferGeometry();
      geometry.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
      geometry.setIndex([0, 1, 2, 0, 2, 3]);
      geometry.instanceCount = layout.instances;
      this.swarms = new Mesh(geometry, new ShaderMaterial({ vertexShader: swarmVertex, fragmentShader: swarmFragment,
        uniforms: this.uniforms, side: DoubleSide, ...blending }));
      this.swarms.frustumCulled = false;
      this.swarms.renderOrder = 5;
      this.group.add(this.swarms);
    }
    this.sheet.onBeforeRender = (r, _s, camera) => {
      this.uniforms.perPixel.value = 2 / (camera.projectionMatrix.elements[5] * r.getDrawingBufferSize(_size).y);
    };
  }

  /**
   * Place the rings for a frame. `bodyRel` is Saturn's centre relative to the camera; `poleBasis` the catalogue pole basis
   * (columns X', pole, Z'); `seconds` the authoritative presentation clock; `sectorAzimuth0` the sector's azimuth at zero.
   */
  update(bodyRel: Vector3, poleBasis: Matrix3, sunRel: Vector3, seconds: number, sectorAzimuth0: number): void {
    this.group.position.copy(bodyRel);
    this.group.quaternion.copy(_q.setFromRotationMatrix(_m4.setFromMatrix3(poleBasis)));
    this.toWorld.copy(poleBasis);
    this.toRing.copy(poleBasis).transpose();
    const u = this.uniforms;
    (u.uBodyPos.value as Vector3).copy(bodyRel);
    (u.uSunPos.value as Vector3).copy(sunRel);
    (u.uPole.value as Vector3).setFromMatrix3Column(poleBasis, 1).normalize();
    // The sector co-orbits at the Keplerian rate of its centre radius (computed in double precision).
    const azimuth = (sectorAzimuth0 + keplerOmega(L1_SECTOR.centre) * seconds) % (2 * Math.PI);
    this.sectorAzimuth = azimuth;
    (u.uSector.value as Vector4).w = azimuth;
    const layout = this.layout;
    if (layout && this.laneData && this.lanePhase && this.laneRate && this.lanes) {
      const W = 2 * L1_SECTOR.halfWidth, slot = layout.slot;
      for (let k = 0; k < layout.lanes; k++) {
        // Lane phase relative to the window start, in slots. The first particle at or past the start fills slot 0.
        const psi = (this.lanePhase[k] + this.laneRate[k] * this.options.shearRate * seconds) % (2 * Math.PI);
        const start = (psi + W / 2) / slot;            // slot coordinate of particle 0, measured from the window start
        const k0 = Math.ceil(-start);                  // index of the first particle at or after the start
        const frac = k0 + start;                       // its slot coordinate, in [0, 1)
        const base = ((k0 % layout.around) + layout.around) % layout.around;
        this.laneData[k * 2] = frac;
        this.laneData[k * 2 + 1] = base;
      }
      this.lanes.needsUpdate = true;
    }
  }

  /** Sunlight colour and strength (the fixture fades it between review stops). */
  setLight(r: number, g: number, b: number): void { (this.uniforms.uSunColor.value as Vector3).set(r, g, b); }
  /** Development: override the swarms' share of optical depth and their content gain (calibration studies). */
  setShare(share: number, contentGain: number = L1_CALIBRATION.content, light: number = L1_CALIBRATION.light): void {
    (this.uniforms.uL1.value as Vector2).x = this.layout ? share : 0; this.uniforms.uContent.value = contentGain; this.uniforms.uSwarmLight.value = light;
  }
  setNeutral(on: boolean): void { this.uniforms.uNeutral.value = on ? 1 : 0; }
  /** Development: per-swarm brightness spread (calibration studies). */
  setTone(spread: number): void { this.uniforms.uTone.value = spread; }
  setDebug(on: boolean): void { this.uniforms.uDebug.value = on ? 1 : 0; }
  setGain(gain: number): void { this.uniforms.uGain.value = gain; }
  /** Saturn's rendered equatorial radius (km) and polar/equatorial ratio, for its shadow on the rings. */
  setGlobe(equatorial: number, ratio: number): void { (this.uniforms.uGlobe.value as Vector2).set(equatorial, ratio); }

  /** Report of the GPU allocations this view owns (estimated from the buffer sizes). */
  allocation(): Record<string, number> {
    const layout = this.layout;
    return {
      tables: this.textures.bytes,
      sheetVertices: (this.sheet.geometry.getAttribute('position').count * 12) + (this.sheet.geometry.getIndex()?.count ?? 0) * 4,
      laneTexture: layout ? layout.lanes * 8 : 0,
      swarmQuad: layout ? 12 * 4 + 6 * 4 : 0,
      instances: layout?.instances ?? 0,
    };
  }

  dispose(ownTextures = true): void {
    this.group.removeFromParent();
    this.sheet.geometry.dispose(); this.sheet.material.dispose();
    if (this.swarms) { this.swarms.geometry.dispose(); this.swarms.material.dispose(); }
    this.lanes?.dispose();
    if (ownTextures) this.textures.dispose();
  }
}

/**
 * Darken Saturn's globe through the candidate's own transmission tables, in place of the production ring density.
 * Modifies one material of the development fixture only; production materials are never passed here.
 */
export function patchGlobeShadow(material: ShaderMaterial, textures: RingTextures): void {
  const before = material.fragmentShader;
  const target = /float d = ringDensity\(r01, uRing\.w, uRingGaps\) \* uRing\.z;\s*s \*= 1\.0 - d \* 0\.92;/;
  if (!target.test(before) || !before.includes('float shadowAt(')) throw new Error('Saturn globe shader has changed; cannot patch ring shadow');
  const helper = CHUNK + /* glsl */`
float satRingShadow(float r, float mu0, float blurKm) {
  float u = satU(r);
  if (u <= 0.0 || u >= 1.0) return 1.0;
  // The Sun's disc blurs the shadow over blurKm; pick the table level that averages over it.
  float lod = log2(max(2.0 * blurKm / ${(textures.tables.kmPerTexel).toFixed(4)}, 1.0));
  vec4 a = textureLod(uSatT0, vec2(u, 0.5), lod), b = textureLod(uSatT1, vec2(u, 0.5), lod);
  return exp(satLogT(a, b, 1.0 / max(mu0, 1e-3)));
}
`;
  material.fragmentShader = before.replace('float shadowAt(', helper + 'float shadowAt(')
    .replace(target, 's *= satRingShadow(r, abs(denom), t * sunAng);');
  Object.assign(material.uniforms, { uSatT0: { value: textures.t0 }, uSatT1: { value: textures.t1 },
    uSatExtent: { value: new Vector2(RING_EXTENT.inner, RING_EXTENT.outer) } });
  material.needsUpdate = true;
}
