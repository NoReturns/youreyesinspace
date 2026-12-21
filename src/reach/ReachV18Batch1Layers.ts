import {
  AddEquation, BackSide, CustomBlending, Data3DTexture, LinearFilter, Mesh, OneFactor, OneMinusSrcAlphaFactor,
  RepeatWrapping, RGBAFormat, ShaderMaterial, SphereGeometry, UnsignedByteType, Vector3, Vector4, ZeroFactor,
  type IUniform, type Matrix3,
} from 'three';
import { starLightColor } from '../astro/stellar';
import { Rng } from '../gen/SystemGenerator';
import { traceVertex } from './ReachV17Stage2Layers';
import { common, main } from './ReachV17Trace';
import { REACH_V18_BATCH1_INFO, V18_SYSTEMS, v18Positions, type ReachV18Batch1Encounter, type StellarSystem } from './ReachV18Batch1';
import { lensPower, visibleShare, type Orbit, type Sphere } from './ReachV18Systems';

type FrameUniforms = Record<'basis' | 'center' | 'pxPerRad' | 'skyRadius' | 'opacity', IUniform>;

interface StarLook { readonly temperature: number; readonly brightness: number; readonly glow: number; readonly grain: number; readonly spots: number; readonly turn: number }
interface SceneLook {
  readonly stars: readonly StarLook[];
  /** Light at one scene unit from each star, relative to the home planet's mean light. */
  readonly power: readonly number[];
  /** Exponent that fits faint and strong light on one screen. It never changes the direction of the light. */
  readonly curve: number;
  /** Surface number in the shader for every planet, in body order. */
  readonly planets: readonly number[];
  /** Brightness of an unresolved planet's point of light. */
  readonly glint: number;
  /** Turns of the home planet per day, or 0 when one side always faces the star. */
  readonly spin: number;
}
const AU = 149597870.7;
const reach = (id: ReachV18Batch1Encounter, au: number) => (au * AU / V18_SYSTEMS[id].unit) ** 2;
const looks: Record<ReachV18Batch1Encounter, SceneLook> = {
  wd1856: { stars: [{ temperature: 4920, brightness: 9, glow: .34, grain: 0, spots: 0, turn: 0 }],
    power: [.75 * reach('wd1856', .02085)], curve: 1, planets: [0, 7], glint: .5, spin: 0 },
  trappist1: { stars: [{ temperature: 2566, brightness: .85, glow: .13, grain: .6, spots: .6, turn: 1 / 3.3 }],
    power: [reach('trappist1', .02227)], curve: .5, planets: [0, 1, 2, 3, 4, 5, 6, 0], glint: 2.2, spin: 0 },
  // Star B's share is its measured brightness beside star A in Kepler's band, 1.55 percent.
  kepler16: { stars: [{ temperature: 4450, brightness: 3.2, glow: .55, grain: .2, spots: .3, turn: 1 / 35 },
    { temperature: 3200, brightness: 2.0, glow: .55, grain: .2, spots: .3, turn: 1 / 35 }],
    power: [.7 * reach('kepler16', .7048), .7 * .0155 * reach('kepler16', .7048)], curve: .5, planets: [0, 0, 8], glint: 1.6, spin: 2.2 },
};

const f = (x: number) => x.toFixed(6);
const v3 = (c: readonly number[]) => `vec3(${c.map(f).join(', ')})`;

/** The plane of an orbit as seen from Earth: the node, and the direction a quarter turn later. */
const orbitPlane = (o: Orbit) => {
  const i = o.inclination * Math.PI / 180, node = new Vector3(-1, 0, 0), quarter = new Vector3(0, -Math.cos(i), Math.sin(i));
  return { node, quarter, pole: node.clone().cross(quarter) };
};
/** Faint light trails along the orbits of the first `orbits.length` bodies, brightest just behind each body. */
function arcShader(orbits: readonly Orbit[], colors: readonly (readonly number[])[]): string {
  return `
uniform float arcs;
uniform vec3 hub; // the barycentre
uniform float turned[${orbits.length}];
vec3 trail(vec3 eye, vec3 ray, vec3 node, vec3 quarter, vec3 pole, vec3 shape, float now) {
  float climb = dot(ray, pole);
  float t = -dot(eye, pole) / (abs(climb) > 1e-5 ? climb : 1e-5);
  vec3 hit = eye + ray * t;
  vec2 flatHit = vec2(dot(hit, node), dot(hit, quarter));
  float r = length(flatHit), angle = atan(flatHit.y, flatHit.x);
  float across = max(length(vec2(dFdx(r), dFdy(r))), 1e-6);
  float off = (r - shape.x * (1.0 - shape.y * shape.y) / (1.0 + shape.y * cos(angle - shape.z))) / across;
  float tail = 0.16 + 0.84 * exp(-mod(now - angle, 6.2831853) / 1.15);
  return vec3(t > 0.0 ? exp(-off * off / 1.5) * tail * smoothstep(0.02, 0.12, abs(climb)) : 0.0);
}
vec3 trails(vec3 eye, vec3 ray) {
  return ${orbits.map((o, i) => {
    const { node, quarter, pole } = orbitPlane(o);
    const shape = [o.a / V18_SYSTEMS.kepler16.unit, o.e, o.pericentre * Math.PI / 180];
    return `${v3(colors[i])} * trail(eye, ray, ${[node, quarter, pole].map(v => v3(v.toArray())).join(', ')}, ${v3(shape)}, turned[${i}])`;
  }).join('\n    + ')};
}
`;
}

/** The common code with a magnifier. The footprint of a pixel shrinks by the same factor, so edges stay sharp. */
const magnified = common.replace('uniform float pxPerRad;', `uniform float pxPerRad;
uniform float lens;
#define pxPerRad (pxPerRad * lens)`) + `
// Narrows the view about the scene centre. The sky behind is not magnified.
vec3 magnify(vec3 eye, vec3 ray) {
  if (lens <= 1.0) return ray;
  vec3 axis = -normalize(eye), side = cross(axis, ray);
  float off = length(side);
  if (off < 1e-7) return ray;
  float angle = atan(off, dot(axis, ray)) / lens;
  return axis * cos(angle) + cross(side / off, axis) * sin(angle);
}
`;

/** Planets and stars at true size, lit by every star, with eclipses, nearest first. */
function systemShader(id: ReachV18Batch1Encounter): string {
  const { stars, power, curve } = looks[id];
  const { bodies, arcs, path }: StellarSystem = V18_SYSTEMS[id], count = bodies.length;
  return (path.lens ? magnified : common) + (arcs ? arcShader(arcs.orbits, [[.44, .28, .15], [.44, .15, .08], [.22, .28, .36]]) : '') + `
#define N ${count}
#define STARS ${stars.length}
const float GLINT = ${f(looks[id].glint)};
uniform vec4 body[N];   // nearest first
uniform vec4 state[N];  // surface number (negative for stars), facing angle, light from each star
uniform vec4 star[STARS];
uniform float seen[STARS];
const vec3 HUE[STARS] = vec3[STARS](${stars.map(s => v3(starLightColor(s.temperature))).join(', ')});
const vec4 STAR[STARS] = vec4[STARS](${stars.map(s => `vec4(${f(s.brightness)}, ${f(s.glow)}, ${f(s.grain)}, ${f(s.spots)})`).join(', ')});
const float POWER[STARS] = float[STARS](${power.map(f).join(', ')});

vec4 cell(vec3 id) { return textureLod(grain, (id + 0.5) / 32.0, 0.0); }
// Bowls with raised rims, cut from spheres scattered through space.
float craters(vec3 p, float density) {
  vec3 base = floor(p - 0.5);
  float h = 0.0;
  for (int i = 0; i < 8; i++) {
    vec3 id = base + vec3(i & 1, (i >> 1) & 1, i >> 2);
    vec4 g = cell(id);
    if (fract(g.w * 7.31 + g.y * 3.7) > density) continue;
    float r = 0.10 + 0.38 * g.w * g.w;
    float d = length(p - id - 0.5 - (g.xyz - 0.5) * 0.5) / r;
    if (d > 1.7) continue;
    float rim = (d - 1.0) / (d < 1.0 ? 0.17 : 0.30);
    h += r * (0.30 * exp(-rim * rim) - 0.42 * max(0.0, 1.0 - d * d * d * d));
  }
  return h;
}
// Each surface: craters, craters' coarsest size, rolling ground, sharp ridges.
const vec4 GROUND[7] = vec4[7](
  vec4(0.62, 7.0, 0.55, 0.15), vec4(0.22, 5.0, 0.50, 0.10), vec4(0.78, 3.6, 0.70, 0.10), vec4(0.48, 4.2, 0.85, 0.55),
  vec4(0.34, 3.2, 0.75, 0.30), vec4(0.07, 5.0, 0.42, 1.15), vec4(0.16, 4.6, 0.60, 0.75));
const vec3 DARK[7] = vec3[7](
  vec3(0.300, 0.300, 0.310), vec3(0.060, 0.054, 0.052), vec3(0.150, 0.128, 0.112), vec3(0.205, 0.155, 0.118),
  vec3(0.165, 0.145, 0.130), vec3(0.150, 0.125, 0.115), vec3(0.150, 0.140, 0.145));
const vec3 PALE[7] = vec3[7](
  vec3(0.620, 0.640, 0.660), vec3(0.165, 0.140, 0.125), vec3(0.330, 0.292, 0.262), vec3(0.455, 0.368, 0.290),
  vec3(0.385, 0.345, 0.310), vec3(0.520, 0.530, 0.550), vec3(0.400, 0.385, 0.380));
float fade(float foot) { return 1.0 - smoothstep(0.18, 0.55, foot); }
float relief(vec3 q, float foot, int k) {
  vec4 g = GROUND[k];
  vec3 seed = q + float(k) * 3.17;
  float h = g.z * 0.085 * layered(seed * 2.6, foot * 2.6, 7);
  if (g.w > 0.0) {
    float crease = layered(seed * 3.4 + 7.0, foot * 3.4, 5);
    h += g.w * 0.030 * (exp(-abs(crease) * 34.0) - 0.15);
  }
  float size = g.y;
  for (int i = 0; i < 4; i++) {
    float keep = fade(foot * size * 2.6);
    if (keep <= 0.0) break;
    h += keep * craters(seed * size, g.x) / size * (i == 0 ? 0.55 : 0.75);
    size *= 2.35;
  }
  return h;
}
vec3 ground(vec3 q, float foot, int k, float day) {
  float broad = layered(q * 1.5 + float(k) * 5.1, foot * 1.5, 5);
  float fine = layered(q * 9.0 + float(k) * 2.3, foot * 9.0, 6);
  float tone = smoothstep(-0.16, 0.17, broad + 0.22 * fine);
  vec3 c = mix(DARK[k], PALE[k], tone) * (1.0 + 0.55 * fine);
  // Bright ice gathers away from the star on the colder worlds.
  float cold = k == 0 ? 0.75 : k == 5 ? 0.55 : k == 6 ? 0.40 : 0.0;
  if (cold > 0.0) c = mix(c, vec3(0.60, 0.62, 0.65), cold * smoothstep(0.45, -0.30, day + 0.9 * broad + 0.35 * fine));
  return c;
}
// Quiet bands for the two cold giants. Nobody has seen their clouds.
vec3 clouds(vec3 q, float foot, bool saturn) {
  float lat = q.y;
  float stir = layered(vec3(q.x, lat * 3.5, q.z) * 2.6 + 9.0, foot * 5.0, 5);
  float y = lat + 0.030 * stir;
  float band = saturn ? 0.5 * sin(y * 17.0) + 0.3 * sin(y * 31.0 + 1.0) + 0.2 * sin(y * 53.0)
    : 0.6 * sin(y * 9.0 + 0.6) + 0.4 * sin(y * 21.0);
  float thread = layered(vec3(q.x * 2.0, y * 30.0, q.z * 2.0), foot * 30.0, 4);
  float tone = clamp(0.5 + 0.36 * band + 0.9 * thread, 0.0, 1.0);
  return saturn ? mix(vec3(0.44, 0.36, 0.265), vec3(0.67, 0.595, 0.48), tone)
    : mix(vec3(0.165, 0.205, 0.275), vec3(0.470, 0.425, 0.355), tone * 0.8 + 0.1);
}
vec3 around(vec3 v, float angle) {
  float c = cos(angle), s = sin(angle);
  return vec3(c * v.x - s * v.z, v.y, s * v.x + c * v.z);
}
vec3 planetLight(vec4 b, vec4 s, vec3 normal, vec3 ray, float away) {
  int k = int(s.x + 0.5);
  float facing = max(0.0, -dot(normal, ray));
  float foot = away / pxPerRad / b.w / max(0.06, facing);
  vec3 q = around(normal, s.y);
  bool giant = k >= 7;
  float base = giant ? 0.0 : relief(q, foot, k);
  vec3 sum = vec3(0.0);
  float step0 = max(0.0016, foot);
  float day = 0.0;
  for (int i = 0; i < STARS; i++) {
    vec3 to = star[i].xyz - b.xyz - normal * b.w;
    float d = length(to); to /= d;
    float high = dot(normal, to);
    if (i == 0) day = high;
    // A star is a disc, so its light fails gradually across the line between day and night.
    float edge = star[i].w / d + (giant ? 0.035 : 0.004);
    float lit = high > edge ? high : high < -edge ? 0.0 : (high + edge) * (high + edge) / (4.0 * edge);
    if (lit <= 0.0 && !giant) continue;
    if (!giant) {
      vec3 along = to - normal * high;
      float slant = length(along);
      vec3 q2 = normalize(q + around(along / max(slant, 1e-4), s.y) * step0);
      float slope = (relief(q2, foot, k) - base) / step0;
      lit = max(0.0, lit * (1.0 - 0.15 * slope) - slope * slant * smoothstep(-edge, 0.10, high));
      lit = min(lit, 1.4);
    }
    float strength = pow(POWER[i] / (d * d), ${f(curve)});
    float glint = 0.0;
    if (giant) {
      // Thin haze lights up where the star stands behind the edge of the disc.
      float behind = max(0.0, dot(ray, to));
      glint = pow(1.0 - facing, 5.0) * pow(behind, 14.0) * smoothstep(-0.22, 0.06, high) * 3.6;
    }
    sum += HUE[i] * strength * (i == 0 ? s.z : s.w) * (lit * (giant ? 0.62 + 0.38 * pow(facing, 0.5) : 1.0) + glint);
  }
  vec3 c = giant ? clouds(q, foot, k == 8) : ground(q, foot, k, day);
  // A trace of starlight keeps the night side readable against the sky.
  return c * (sum * 2.1 + vec3(0.0035, 0.0040, 0.0050));
}
vec3 starLight(int i, vec3 normal, vec3 ray, float foot, float angle) {
  float facing = max(0.0, -dot(normal, ray));
  float limb = 0.34 + 0.66 * pow(facing, 0.60);
  vec3 q = around(normal, angle);
  float cells = STAR[i].z * layered(q * 24.0 + vec3(0.0, clock * 0.01, 0.0), foot * 24.0, 4);
  float spot = STAR[i].w * smoothstep(0.17, 0.30, layered(q * 2.4 + 3.0, foot * 2.4, 4));
  return HUE[i] * HUE[i] * HUE[i] * vec3(limb, pow(limb, 1.22), pow(limb, 1.5)) * STAR[i].x * (1.0 + cells) * (1.0 - 0.65 * spot);
}
void trace(vec3 eye, vec3 ray) {${path.lens ? '\n  ray = magnify(eye, ray);' : ''}
  for (int i = 0; i < N; i++) {
    vec4 b = body[i];
    vec3 normal; float share;
    float away = ball(eye, ray, b.xyz, b.w, normal, share);
    if (state[i].x < 0.0) {
      int k = int(-state[i].x - 0.5);
      vec3 c = vec3(0.0);
      if (share > 0.0) c = starLight(k, normal, ray, away / pxPerRad / b.w / max(0.2, -dot(normal, ray)), state[i].y) * share;
      c += HUE[k] * HUE[k] * STAR[k].y * seen[k] * glare(eye, ray, b.xyz, b.w) * (1.0 - share);
      cover(vec4(c, share));
    } else {
      if (share > 0.0) cover(vec4(planetLight(b, state[i], normal, ray, away) * share, share));
      // A sunlit world too small to resolve still shines as a bright point, as Venus does in our sky.
      vec3 toward = b.xyz - eye;
      float along = dot(toward, ray), size = b.w * pxPerRad / length(toward);
      float point = 1.0 - smoothstep(1.2, 7.0, size);
      if (along > 0.0 && point > 0.0) {
        float miss = length(toward - ray * along) * pxPerRad / along / 1.25;
        vec3 sun = star[0].xyz - b.xyz;
        float d2 = dot(sun, sun), phase = 0.5 - 0.5 * dot(normalize(sun), normalize(toward));
        cover(vec4(HUE[0] * point * state[i].z * phase * pow(POWER[0] / d2, 0.25) * GLINT / pow(1.0 + miss * miss, 1.8), 0.0));
      }
    }
    if (open < 0.002) break;
  }${arcs ? '\n  if (arcs > 0.0) light += open * arcs * trails(eye - hub, ray);' : ''}${path.lens ? `
  // A magnified view is exposed for the star's own disc, so glare cannot hide the edge of the planet.
  if (lens > 1.0) light *= pow(lens, -0.55);` : ''}
}` + main;
}

/** Four independent random values in every cell of a repeating 32-cell lattice. */
function grainTexture(): Data3DTexture {
  const rng = new Rng(0x18010a01);
  const texture = new Data3DTexture(Uint8Array.from({ length: 4 * 32 ** 3 }, () => Math.floor(rng.next() * 256)), 32, 32, 32);
  texture.format = RGBAFormat;
  texture.type = UnsignedByteType;
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.wrapS = texture.wrapT = texture.wrapR = RepeatWrapping;
  texture.needsUpdate = true;
  return texture;
}

export function makeReachV18Batch1Materials(id: ReachV18Batch1Encounter, shared: FrameUniforms): ShaderMaterial[] {
  const count = V18_SYSTEMS[id].bodies.length, stars = looks[id].stars.length;
  const grain = grainTexture();
  const material = new ShaderMaterial({
    vertexShader: traceVertex, fragmentShader: systemShader(id),
    uniforms: { ...shared, grain: { value: grain }, clock: { value: 0 },
      body: { value: Array.from({ length: count }, () => new Vector4()) },
      state: { value: Array.from({ length: count }, () => new Vector4()) },
      star: { value: Array.from({ length: stars }, () => new Vector4()) }, seen: { value: new Float32Array(stars) },
      lens: { value: 1 }, arcs: { value: 0 }, hub: { value: new Vector3() }, turned: { value: new Float32Array(3) } },
    side: BackSide, transparent: true, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation,
    blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor,
  });
  material.addEventListener('dispose', () => grain.dispose());
  return [material];
}
export function makeReachV18Batch1Meshes(id: ReachV18Batch1Encounter, materials: readonly ShaderMaterial[]): Mesh[] {
  // The sphere always surrounds the camera, so the glare of a distant star is never cut off.
  const sphere = new SphereGeometry(REACH_V18_BATCH1_INFO[id].visibility * 1.2, 48, 32);
  // Unused attributes would select a different program from the one prepared during cruise.
  sphere.deleteAttribute('normal');
  sphere.deleteAttribute('uv');
  const mesh = new Mesh(sphere, materials[0]);
  mesh.frustumCulled = false;
  mesh.renderOrder = -9;
  return [mesh];
}

/** Places every body `seconds` into the visit. All motion and every eclipse follows from this one number. */
export function updateReachV18Batch1Materials(id: ReachV18Batch1Encounter, [material]: readonly ShaderMaterial[], seconds: number): void {
  const system: StellarSystem = V18_SYSTEMS[id], look = looks[id];
  const { uniforms } = material;
  uniforms.clock.value = seconds;
  const positions = v18Positions(id, seconds), days = system.rate * seconds;
  const spheres: Sphere[] = system.bodies.map((b, i) => ({ at: positions[i], radius: b.radius / system.unit }));
  const stars = spheres.slice(0, look.stars.length);
  const eye = (uniforms.center.value as Vector3).clone().negate().applyMatrix3((uniforms.basis.value as Matrix3).clone().transpose());
  uniforms.lens.value = lensPower(system.path.lens, seconds, eye.length());
  stars.forEach((s, i) => {
    (uniforms.star.value as Vector4[])[i].set(s.at.x, s.at.y, s.at.z, s.radius);
    (uniforms.seen.value as Float32Array)[i] = visibleShare(eye, s, spheres);
  });
  const order = spheres.map((_, i) => i).sort((a, b) => spheres[a].at.distanceToSquared(eye) - spheres[b].at.distanceToSquared(eye));
  if (system.arcs) {
    const { orbits, until: [whole, gone] } = system.arcs;
    uniforms.arcs.value = Math.min(1, Math.max(0, (gone - seconds) / (gone - whole)));
    const hub = (uniforms.hub.value as Vector3).copy(positions[spheres.length]);
    orbits.forEach((o, i) => {
      const { node, quarter } = orbitPlane(o);
      (uniforms.turned.value as Float32Array)[i] = Math.atan2(positions[i].dot(quarter) - hub.dot(quarter), positions[i].dot(node) - hub.dot(node));
    });
  }
  order.forEach((k, slot) => {
    const { at, radius } = spheres[k];
    (uniforms.body.value as Vector4[])[slot].set(at.x, at.y, at.z, radius);
    const state = (uniforms.state.value as Vector4[])[slot];
    if (k < stars.length) {
      state.set(-1 - k, 2 * Math.PI * (look.stars[k].turn * days % 1), 1, 1);
      return;
    }
    // A locked planet keeps one meridian toward its star. `around` turns that meridian onto the shader's x axis.
    const toStar = stars[0].at.clone().sub(at);
    const angle = look.spin ? 2 * Math.PI * (look.spin * days % 1) : -Math.atan2(toStar.z, toStar.x);
    const light = stars.map(s => visibleShare(at, s, spheres, spheres[k]));
    state.set(look.planets[k], angle, light[0], light[1] ?? 0);
  });
}
