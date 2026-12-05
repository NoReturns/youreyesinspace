import {
  AddEquation, BackSide, CustomBlending, Data3DTexture, LinearFilter, Matrix3, Mesh, OneFactor, OneMinusSrcAlphaFactor,
  RedFormat, RepeatWrapping, ShaderMaterial, SphereGeometry, UnsignedByteType, Vector3, ZeroFactor, type IUniform,
} from 'three';
import { Rng } from '../gen/SystemGenerator';
import type { ReachV17Stage2Encounter } from './ReachV17Stage2';
import { discShaders, gwStars, GWORI } from './ReachV17Stage2Discs';
import { common, DEG, main, tau, vec } from './ReachV17Trace';

type FrameUniforms = Record<'basis' | 'center' | 'pxPerRad' | 'skyRadius' | 'opacity', IUniform>;

/** Draws the sphere that carries a traced scene. */
export const traceVertex = `
#include <common>
#include <logdepthbuf_pars_vertex>
uniform mat3 basis;
uniform vec3 center;
uniform float skyRadius;
varying vec3 vRay;
void main() {
  vec3 rel = basis * position + center;
  vec3 ray = rel / max(length(rel), 1e-5);
  vRay = transpose(basis) * ray;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(ray * skyRadius, 1.0);
  #include <logdepthbuf_vertex>
}`;

// ---------------------------------------------------------------------------------------------- Luhman 16
/** Globe centres. Both globes have the same radius. */
export const LUHMAN = { a: new Vector3(-1.35, .12, -.5), b: new Vector3(1.2, -.08, .35), radius: .62, hours: 9, periods: [7, 5.28] };
const luhmanShader = common + `
uniform mat3 spin[2];
const float RADIUS = ${LUHMAN.radius};
float spot(vec3 q, float longitude, float latitude, float size) {
  vec3 at = vec3(cos(latitude) * cos(longitude), cos(latitude) * sin(longitude), sin(latitude));
  return exp((dot(q, at) - 1.0) / (size * size * 0.5));
}
// Thickness of the cloud deck. The broad patches follow the published maps and the rest is artistic.
float deck(vec3 q, bool second, float footprint) {
  float latitude = asin(clamp(q.z, -1.0, 1.0));
  // Neighbouring zones drift past one another.
  float drift = clock * (second ? 0.16 : 0.07) * sin(latitude * (second ? 7.0 : 5.0));
  float c = cos(drift), s = sin(drift);
  vec3 p = vec3(c * q.x - s * q.y, s * q.x + c * q.y, q.z);
  vec3 seed = second ? vec3(3.7, 9.1, 5.3) : vec3(17.2, 2.4, 21.9);
  vec3 swirl = vec3(noise(p * 3.1 + seed), noise(p * 3.1 + seed.yzx + 5.0), noise(p * 3.1 + seed.zxy + 9.0));
  swirl += 0.5 * vec3(noise(p * 7.3 + seed + 3.0), noise(p * 7.3 + seed.yzx), noise(p * 7.3 + seed.zxy));
  vec3 stretch = second ? vec3(3.0, 3.0, 11.0) : vec3(2.6, 2.6, 9.5);
  float fine = layered(p * stretch + swirl * (second ? 1.15 : 1.3) + seed, footprint * 5.0, 7);
  float wave = latitude + 0.10 * swirl.x;
  if (second) return max(0.04, 1.55 + 0.62 * sin(wave * 8.2 + 0.6) + 4.2 * fine
    + 1.7 * spot(q, 1.57, 0.52, 0.58) - 0.75 * spot(q, -2.0, -1.05, 0.50) - 0.45 * spot(q, -0.4, 0.15, 0.55));
  return max(0.25, 2.25 + 0.24 * sin(wave * 10.5) + 1.55 * fine
    + 0.85 * spot(q, 2.44, 1.10, 0.42) + 0.70 * spot(q, -1.57, 1.0, 0.36));
}
vec3 globe(vec3 normal, vec3 ray, mat3 turn, bool second, float footprint) {
  float facing = max(0.0, -dot(normal, ray));
  vec3 q = turn * normal;
  // Look through two cloud levels. The upper one shifts against the glow below as the globe turns.
  vec3 lean = turn * (ray + normal * facing);
  float upper = deck(q, second, footprint);
  float lower = deck(normalize(q + lean * 0.030 / (facing + 0.35)), second, footprint);
  float path = 1.0 / (facing + 0.22);
  float through = exp(-(0.46 * upper + 0.34 * lower) * path * 1.05);
  vec3 hot = second ? vec3(3.1, 0.66, 0.24) : vec3(2.7, 0.78, 0.22);
  vec3 cool = second ? vec3(0.130, 0.022, 0.030) : vec3(0.190, 0.044, 0.018);
  vec3 tops = cool * (0.35 + 0.65 * facing) * (1.0 + 0.35 * (lower - upper));
  // Light from deeper levels is redder where more cloud lies above it.
  return hot * vec3(through, pow(through, 1.25), pow(through, 1.45)) + tops;
}
void trace(vec3 eye, vec3 ray) {
  vec3 at[2] = vec3[2](${vec(LUHMAN.a)}, ${vec(LUHMAN.b)});
  int first = length(at[0] - eye) < length(at[1] - eye) ? 0 : 1;
  for (int i = 0; i < 2; i++) {
    int k = i == 0 ? first : 1 - first;
    vec3 normal; float share;
    float t = ball(eye, ray, at[k], RADIUS, normal, share);
    float glow = glare(eye, ray, at[k], RADIUS * 0.30);
    vec4 thing = vec4(vec3(0.030, 0.006, 0.003) * glow * 4.0 * (1.0 - share), 0.0);
    if (share > 0.0) {
      vec3 surface = globe(normal, ray, spin[k], k == 1, t / pxPerRad / RADIUS / max(0.15, -dot(normal, ray)));
      thing += vec4(surface * share, share);
    }
    cover(thing);
  }
}` + main;
const spinAxes = [new Vector3(.18, .93, .33).normalize(), new Vector3(-.10, .98, .17).normalize()];

// ---------------------------------------------------------------------------------------------- HR 8799
/**
 * Osculating elements for 1998.829 and 1:2:4:8 periods from Gozdziewski and Migaszewski 2020. Those periods run from
 * pericentre to pericentre. The slow backward turn of all four orbits, in degrees a year, is derived from the same paper's
 * mean period ratios on the sky: 2.170, 2.081 and 2.035.
 */
export const HR8799 = {
  unit: 160, inclination: 26.55, node: 62.03, epoch: 1998.829, turn: -.125, start: 2026.9, years: 230,
  planets: [
    { name: 'e', a: 16.2107, e: .14422, pericentre: 111.06, anomaly: -23.89, period: 52.36995 },
    { name: 'd', a: 26.5973, e: .11377, pericentre: 28.36, anomaly: 60.75, period: 104.73989 },
    { name: 'c', a: 41.2748, e: .05274, pericentre: 92.76, anomaly: 144.93, period: 209.47987 },
    { name: 'b', a: 71.4224, e: .01588, pericentre: 41.36, anomaly: -47.73, period: 418.96324 },
  ],
};
/** Sky position. The node is measured from north through east, and motion there is away from Earth. */
export function orbitPoint(a: number, e: number, inclination: number, node: number, pericentre: number, anomaly: number,
  out = new Vector3()): Vector3 {
  let eccentric = anomaly;
  for (let i = 0; i < 12; i++) eccentric -= (eccentric - e * Math.sin(eccentric) - anomaly) / (1 - e * Math.cos(eccentric));
  const r = a * (1 - e * Math.cos(eccentric));
  const u = pericentre + 2 * Math.atan2(Math.sqrt(1 + e) * Math.sin(eccentric / 2), Math.sqrt(1 - e) * Math.cos(eccentric / 2));
  const north = Math.cos(node) * Math.cos(u) - Math.sin(node) * Math.sin(u) * Math.cos(inclination);
  const east = Math.sin(node) * Math.cos(u) + Math.cos(node) * Math.sin(u) * Math.cos(inclination);
  return out.set(-east, north, -Math.sin(u) * Math.sin(inclination)).multiplyScalar(r);
}
export function hr8799Planet(index: number, year: number, out = new Vector3()): Vector3 {
  const { inclination, node, epoch, turn, planets } = HR8799;
  const { a, e, pericentre, anomaly, period } = planets[index];
  return orbitPoint(a, e, inclination * DEG, node * DEG, (pericentre + turn * (year - epoch)) * DEG,
    anomaly * DEG + tau * (year - epoch) / period, out);
}
const hrNode = orbitPoint(1, 0, HR8799.inclination * DEG, HR8799.node * DEG, 0, 0);
const hrQuarter = orbitPoint(1, 0, HR8799.inclination * DEG, HR8799.node * DEG, 0, 90 * DEG);
const hrPole = new Vector3().crossVectors(hrNode, hrQuarter);
const hrShader = common + `
uniform vec3 planets[4];
const vec3 NODE = ${vec(hrNode)}, QUARTER = ${vec(hrQuarter)}, POLE = ${vec(hrPole)};
const vec4 ORBITS[4] = vec4[4](${HR8799.planets.map(p =>
    `vec4(${(p.a / HR8799.unit).toFixed(6)}, ${p.e.toFixed(5)}, ${(p.pericentre * DEG).toFixed(5)}, ${p.period.toFixed(2)})`).join(', ')});
const vec3 WARMTH[4] = vec3[4](vec3(1.9, 0.74, 0.30), vec3(1.9, 0.70, 0.27), vec3(1.8, 0.66, 0.25), vec3(1.45, 0.42, 0.15));
void trace(vec3 eye, vec3 ray) {
  float climb = dot(ray, POLE);
  float t = -dot(eye, POLE) / (abs(climb) > 1e-5 ? climb : 1e-5);
  vec3 sheet = vec3(0.0);
  vec3 hit = eye + ray * t;
  vec2 flatHit = vec2(dot(hit, NODE), dot(hit, QUARTER));
  float r = length(flatHit), angle = atan(flatHit.y, flatHit.x);
  float foot = max(t, 0.0) / pxPerRad / max(abs(climb), 0.05);
  // Width of one pixel measured across the rings.
  float across = max(length(vec2(dFdx(r), dFdy(r))), 1e-6);
  if (t > 0.0 && t < 60.0) {
    float column = 1.0 / sqrt(climb * climb + 0.012);
    // Cold belt: an inner slope, a broad peak near 190 au, and a long outer slope.
    float au = r * ${HR8799.unit.toFixed(1)};
    float cold = au < 190.0 ? bump(au, 190.0, 37.0) : bump(au, 190.0, 98.0);
    vec2 turn = vec2(cos(angle + 0.9 * log(r + 0.01)), sin(angle + 0.9 * log(r + 0.01)));
    float streak = layered(vec3(turn * 4.0, r * 17.0), foot * 17.0, 5);
    cold *= max(0.0, 1.0 + 1.7 * streak);
    float warm = smoothstep(5.5, 7.5, au) * (1.0 - smoothstep(11.0, 15.5, au))
      * max(0.0, 1.0 + 1.3 * layered(vec3(turn * 3.0, r * 90.0), foot * 90.0, 4));
    sheet += column * (cold * vec3(0.0235, 0.0205, 0.0290) + warm * vec3(0.200, 0.105, 0.050));
    // Each light trail covers the last part of its planet's path.
    float turned = ${(HR8799.turn * DEG).toFixed(8)} * (${(HR8799.start - HR8799.epoch).toFixed(3)} + ${HR8799.years.toFixed(1)} * clock);
    for (int i = 0; i < 4; i++) {
      vec4 o = ORBITS[i];
      float path = o.x * (1.0 - o.y * o.y) / (1.0 + o.y * cos(angle - o.z - turned));
      float off = abs(r - path) / across;
      vec2 now = vec2(dot(planets[i], NODE), dot(planets[i], QUARTER));
      float behind = mod(atan(now.y, now.x) - angle, 6.2831853);
      float tail = 0.10 + 0.90 * exp(-behind / 1.15);
      sheet += WARMTH[i] * exp(-off * off / 1.5) * tail * 0.17 * smoothstep(0.02, 0.12, abs(climb)) * smoothstep(0.02, 0.12, t);
    }
  }
  // Star and planets, nearest first, with the thin sheet between them.
  float depth[5];
  for (int i = 0; i < 4; i++) depth[i] = dot(planets[i] - eye, ray);
  depth[4] = dot(-eye, ray);
  int order[5] = int[5](0, 1, 2, 3, 4);
  for (int i = 0; i < 4; i++) for (int j = 0; j < 4 - i; j++)
    if (depth[order[j]] > depth[order[j + 1]]) { int k = order[j]; order[j] = order[j + 1]; order[j + 1] = k; }
  bool sheetDone = t <= 0.0;
  for (int i = 0; i < 5; i++) {
    int k = order[i];
    if (!sheetDone && t < depth[k]) { light += open * sheet; sheetDone = true; }
    vec3 normal; float share;
    if (k == 4) {
      ball(eye, ray, vec3(0.0), 0.0135, normal, share);
      float facing = max(0.0, -dot(normal, ray));
      cover(vec4(vec3(1.0, 1.02, 1.12) * (share * (1.2 + 2.6 * facing) + 0.55 * glare(eye, ray, vec3(0.0), 0.0135) * (1.0 - share)), share));
    } else {
      ball(eye, ray, planets[k], k == 3 ? 0.0100 : 0.0095, normal, share);
      float facing = max(0.0, -dot(normal, ray));
      // Young and self-luminous: warm light from within, dimmer at the limb, with no day side.
      cover(vec4(WARMTH[k] * (share * (0.16 + 0.84 * pow(facing, 0.75)) + 0.10 * glare(eye, ray, planets[k], 0.0095) * (1.0 - share)), share));
    }
  }
  if (!sheetDone) light += open * sheet;
}` + main;

// ---------------------------------------------------------------------------------------------- WASP-121 b
/** One unit is the planet's orbit. Sizes are true to the published values. */
export const WASP121 = { star: 1.458 * 695_700 / (.02596 * 149_597_871), planet: 1.753 * 71_492 / (.02596 * 149_597_871),
  inclination: 88.49, from: -20, degrees: 80, leading: 1.19, trailing: 2.21 };
const waspPole = new Vector3(0, Math.sin(WASP121.inclination * DEG), Math.cos(WASP121.inclination * DEG));
export function wasp121Planet(progress: number, out = new Vector3()): Vector3 {
  const angle = (WASP121.from + WASP121.degrees * progress) * DEG;
  return out.set(1, 0, 0).multiplyScalar(Math.sin(angle))
    .addScaledVector(new Vector3(1, 0, 0).cross(waspPole), Math.cos(angle));
}
const waspShader = common + `
uniform vec3 planet;
const vec3 POLE = ${vec(waspPole)};
const float STAR = ${WASP121.star.toFixed(6)}, PLANET = ${WASP121.planet.toFixed(6)};
// Distance from the middle of the nearer stream, and how far along it we are.
float stream(vec3 p, out float lag, out float width, out float s) {
  float height = dot(p, POLE);
  vec3 flatP = p - POLE * height;
  float r = max(length(flatP), 1e-4);
  vec3 side = cross(POLE, planet); // the direction of motion
  lag = atan(dot(flatP, side), dot(flatP, planet)); // positive ahead of the planet
  s = lag > 0.0 ? lag / ${WASP121.leading} : -lag / ${WASP121.trailing};
  float path = lag > 0.0 ? 1.0 - 0.045 * smoothstep(0.0, 0.10, s) - 0.36 * pow(s, 1.6)
    : 1.0 + 0.045 * smoothstep(0.0, 0.05, s) + 0.13 * s;
  width = lag > 0.0 ? mix(0.036, 0.058, min(s, 1.0)) : mix(0.036, 0.085, min(s, 1.0));
  return length(vec2((r - path) * (lag > 0.0 ? 0.86 : 0.98), height * 1.15));
}
vec3 starLight(vec3 normal, vec3 ray, float footprint) {
  float facing = max(0.0, -dot(normal, ray));
  // Fine, shallow cells. A star this hot shows no large texture.
  float cells = layered(normal * 46.0 + vec3(0.0, clock * 1.5, 0.0), footprint * 46.0, 4);
  float limb = 0.36 + 0.64 * pow(facing, 0.62);
  return vec3(0.98, 0.86, 0.71) * vec3(limb, pow(limb, 1.25), pow(limb, 1.60)) * (1.0 + 0.75 * cells * facing);
}
vec3 planetLight(vec3 normal, vec3 ray, float footprint) {
  float sun = dot(normal, normalize(-planet));
  float facing = max(0.0, -dot(normal, ray));
  // Winds carry the heat a little past noon. The night side is far cooler but still glows.
  float heat = smoothstep(-0.45, 1.0, sun + 0.16 * dot(normal, cross(POLE, planet)));
  float flow = layered(normal * 3.0 + vec3(0.0, dot(normal, POLE) * 8.0, 0.0), footprint * 9.0, 5);
  heat = clamp(heat + 0.22 * flow * (1.0 - 0.5 * heat), 0.0, 1.0);
  vec3 glow = mix(vec3(0.050, 0.010, 0.007), vec3(0.42, 0.085, 0.030), smoothstep(0.0, 0.35, heat));
  glow = mix(glow, vec3(1.25, 0.56, 0.23), smoothstep(0.25, 1.0, heat));
  return glow * (0.40 + 0.60 * pow(facing, 0.6));
}
void trace(vec3 eye, vec3 ray) {
  vec3 starNormal, planetNormal; float starShare, planetShare;
  float starAt = ball(eye, ray, vec3(0.0), STAR, starNormal, starShare);
  // The planet is stretched toward its star. Trace a sphere in a squeezed frame.
  vec3 axis = normalize(planet);
  const float SQUEEZE = 1.0 / 1.075;
  vec3 eye2 = eye - planet; eye2 += axis * dot(eye2, axis) * (SQUEEZE - 1.0);
  vec3 ray2 = ray + axis * dot(ray, axis) * (SQUEEZE - 1.0);
  float scale = length(ray2);
  float planetAt = ball(eye2, ray2 / scale, vec3(0.0), PLANET, planetNormal, planetShare) / scale;
  planetNormal = normalize(planetNormal + axis * dot(planetNormal, axis) * (SQUEEZE - 1.0));
  vec4 starThing = vec4(starLight(starNormal, ray, starAt / pxPerRad / STAR / max(0.2, -dot(starNormal, ray))) * starShare, starShare);
  starThing.rgb += vec3(1.0, 0.82, 0.60) * 0.075 * glare(eye, ray, vec3(0.0), STAR * 0.55) * (1.0 - starShare);
  vec4 planetThing = vec4(planetLight(planetNormal, ray, planetAt / pxPerRad / PLANET / max(0.2, -dot(planetNormal, ray))) * planetShare, planetShare);
  bool starDone = false, planetDone = false;
  float near, far;
  if (within(eye, ray, 1.42, near, far)) {
    float t = near, jitter = dither();
    for (int i = 0; i < 110; i++) {
      if (!starDone && t > starAt) { cover(starThing); starDone = true; }
      if (!planetDone && t > planetAt) { cover(planetThing); planetDone = true; }
      if (t > far || open < 0.015) break;
      vec3 p = eye + ray * t;
      float lag, width, s;
      float away = stream(p, lag, width, s);
      float fromPlanet = length(p - planet);
      float gap = min(away - 2.7 * width, fromPlanet - 0.12);
      float dt = gap > 0.0 ? max(gap * 0.8, 0.012) : 0.012;
      if (gap < 0.0) {
        // Wisps stretch along each stream and flow away from the planet.
        float height = dot(p, POLE);
        float flow = lag > 0.0 ? lag - clock * 0.55 : lag + clock * 0.35;
        vec3 q = vec3(flow * 4.2, (length(p - POLE * height) - 1.0) * 26.0, height * 26.0);
        q.yz += 0.7 * vec2(noise(q * 0.6 + 4.0), noise(q * 0.6 + 13.0));
        float wisp = layered(q, t / pxPerRad * 26.0, 6);
        float rim = away / width;
        float body = exp(-0.5 * rim * rim) * max(0.0, 0.85 + 4.6 * wisp);
        // Nearly constant along each stream, as the long plateaus require.
        body *= (1.0 - smoothstep(0.55, 1.03, s)) * (lag > 0.0 ? 1.0 : 0.72);
        float shroud = 2.6 * exp(-(fromPlanet - PLANET) / 0.017) * smoothstep(0.0, 0.004, fromPlanet - PLANET);
        float density = body * 5.2 + shroud * 3.6;
        // The gas glows in false colour. It also removes light from whatever is behind it.
        float lit = 0.30 / max(dot(p, p), 0.09) + 0.35;
        vec3 tint = mix(vec3(0.36, 0.25, 1.0), vec3(0.92, 0.34, 0.80), exp(-fromPlanet / 0.16));
        light += open * tint * lit * (1.0 - exp(-density * dt)) * 0.62;
        open *= exp(-density * dt * 1.15);
      }
      t += dt * (i == 0 ? 0.35 + 0.65 * jitter : 1.0);
    }
  }
  if (!starDone && !planetDone && planetAt < starAt) { cover(planetThing); planetDone = true; }
  if (!starDone) cover(starThing);
  if (!planetDone) cover(planetThing);
}` + main;

// ---------------------------------------------------------------------------------------------- Scene assembly
const shaders: Record<ReachV17Stage2Encounter, { fragment: string; radius: number; uniforms(): Record<string, IUniform> }> = {
  luhman16: { fragment: luhmanShader, radius: 4.5, uniforms: () => ({ spin: { value: [new Matrix3(), new Matrix3()] } }) },
  hr8799: { fragment: hrShader, radius: 4.6, uniforms: () => ({ planets: { value: Array.from({ length: 4 }, () => new Vector3()) } }) },
  wasp121: { fragment: waspShader, radius: 4.2, uniforms: () => ({ planet: { value: new Vector3() } }) },
  pds70: { fragment: discShaders.pds70, radius: 1.36, uniforms: () => ({}) },
  gworionis: { fragment: discShaders.gworionis, radius: 1.36,
    uniforms: () => ({ stars: { value: Array.from({ length: 3 }, () => new Vector3()) } }) },
};

/** Random values on a repeating 32-cell lattice. */
export function grainTexture(): Data3DTexture {
  const rng = new Rng(0x17020522);
  const texture = new Data3DTexture(Uint8Array.from({ length: 32 ** 3 }, () => Math.floor(rng.next() * 256)), 32, 32, 32);
  texture.format = RedFormat;
  texture.type = UnsignedByteType;
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.wrapS = texture.wrapT = texture.wrapR = RepeatWrapping;
  texture.unpackAlignment = 1;
  texture.needsUpdate = true;
  return texture;
}

export function makeReachV17Stage2Materials(id: ReachV17Stage2Encounter, shared: FrameUniforms): ShaderMaterial[] {
  const { fragment, uniforms } = shaders[id];
  const grain = grainTexture();
  const material = new ShaderMaterial({
    vertexShader: traceVertex, fragmentShader: fragment,
    uniforms: { ...shared, ...uniforms(), grain: { value: grain }, clock: { value: 0 } },
    side: BackSide, transparent: true, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation,
    blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor,
  });
  material.addEventListener('dispose', () => grain.dispose());
  return [material];
}

export function makeReachV17Stage2Meshes(id: ReachV17Stage2Encounter, materials: readonly ShaderMaterial[]): Mesh[] {
  const sphere = new SphereGeometry(shaders[id].radius, 48, 32);
  // Unused attributes would select a different program from the one prepared during cruise.
  sphere.deleteAttribute('normal');
  sphere.deleteAttribute('uv');
  const mesh = new Mesh(sphere, materials[0]);
  mesh.frustumCulled = false;
  mesh.renderOrder = -9;
  return [mesh];
}

/** Everything that moves is a function of progress, so every display and every restart agree. */
export function updateReachV17Stage2Materials(id: ReachV17Stage2Encounter, [material]: readonly ShaderMaterial[], progress: number): void {
  const { uniforms } = material;
  uniforms.clock.value = progress;
  if (id === 'luhman16') for (let i = 0; i < 2; i++) {
    const angle = tau * progress * LUHMAN.hours / LUHMAN.periods[i] + (i ? 1.1 : 2.6);
    const axis = spinAxes[i];
    const x = new Vector3(0, 0, 1).cross(axis).normalize(), y = new Vector3().crossVectors(axis, x);
    const east = x.multiplyScalar(Math.cos(angle)).addScaledVector(y, Math.sin(angle));
    const north = new Vector3().crossVectors(axis, east);
    // Rows are the globe's own axes.
    (uniforms.spin.value as Matrix3[])[i].set(east.x, east.y, east.z, north.x, north.y, north.z, axis.x, axis.y, axis.z);
  }
  if (id === 'hr8799') (uniforms.planets.value as Vector3[]).forEach((planet, i) =>
    hr8799Planet(i, HR8799.start + HR8799.years * progress, planet).divideScalar(HR8799.unit));
  if (id === 'wasp121') wasp121Planet(progress, uniforms.planet.value as Vector3);
  if (id === 'gworionis') gwStars(GWORI.years * progress, orbitPoint)
    .forEach((star, i) => (uniforms.stars.value as Vector3[])[i].copy(star));
}

type Append = (x: number, y: number, z: number, size: number, weight: number,
  red: number, green: number, blue: number, channel: number) => void;
/** The point layer needs at least one sample. Only HR 8799 uses it, for grains with real parallax. */
const placeholder = (add: Append) => add(0, 0, 0, .0001, 0, 0, 0, 0, 0);
function hr8799Grains(add: Append, rng: Rng): void {
  const gauss = () => (rng.next() + rng.next() + rng.next() - 1.5) * 1.35;
  const grain = (radius: number, height: number, size: number, weight: number, color: readonly [number, number, number]) => {
    const angle = rng.range(0, tau);
    const p = new Vector3().addScaledVector(hrNode, radius * Math.cos(angle)).addScaledVector(hrQuarter, radius * Math.sin(angle))
      .addScaledVector(hrPole, height).divideScalar(HR8799.unit);
    add(p.x, p.y, p.z, size, weight, ...color, 0);
  };
  for (let i = 0; i < 15_000; i++) {
    const g = gauss(), radius = 190 + (g < 0 ? 37 : 98) * g;
    if (radius > 90) grain(radius, radius * .055 * gauss(), rng.range(.0018, .0052), rng.range(.04, .34) * rng.next(), [.80, .76, 1]);
  }
  for (let i = 0; i < 1400; i++) {
    const radius = rng.range(6, 14.5);
    grain(radius, radius * .05 * gauss(), rng.range(.0006, .0014), rng.range(.05, .40) * rng.next(), [1, .72, .45]);
  }
}
export const reachV17Stage2Samples: Record<ReachV17Stage2Encounter, (add: Append, rng: Rng) => void> = {
  luhman16: placeholder, hr8799: hr8799Grains, wasp121: placeholder, pds70: placeholder, gworionis: placeholder,
};
