import { Vector3 } from 'three';
import { common, DEG, main, tau, vec } from './ReachV17Trace';

/** Unit vector normal to a disc and facing Earth, from its tilt and the position angle of its near edge. */
const discPole = (tilt: number, near: number) =>
  new Vector3(Math.sin(near * DEG) * Math.sin(tilt * DEG), -Math.cos(near * DEG) * Math.sin(tilt * DEG), Math.cos(tilt * DEG));
const planeAxes = (pole: Vector3, first = new Vector3(0, 1, 0).cross(pole).normalize()) =>
  [first, new Vector3().crossVectors(pole, first)] as const;

/** PDS 70. One unit is 100 au. Planet offsets are in milliarcseconds east and north for July 2019. */
const pdsPole = discPole(51.7, 250.4);
const onPds = (east: number, north: number) => {
  const x = -east * .1124 / 100, y = north * .1124 / 100;
  return new Vector3(x, y, -(pdsPole.x * x + pdsPole.y * y) / pdsPole.z);
};
export const PDS70 = { pole: pdsPole, b: onPds(102.61, -139.93), c: onPds(-214.95, 32.22), ring: 73.7, shoulder: 60 };
const [pdsU, pdsV] = planeAxes(pdsPole);
const pds70 = common + `
const vec3 POLE = ${vec(pdsPole)}, U = ${vec(pdsU)}, V = ${vec(pdsV)};
const vec3 B = ${vec(PDS70.b)}, C = ${vec(PDS70.c)};
const vec3 BRIGHT = ${vec(new Vector3(-Math.sin(327 * DEG), Math.cos(327 * DEG), 0))}; // toward the brighter north-western arc
float thickness(float r) { return 0.050 * r * pow(r + 0.05, 0.22); }
float amount(float r) {
  return 2.5 * (r < 0.737 ? bump(r, 0.737, 0.052) : bump(r, 0.737, 0.075)) + 1.15 * bump(r, 0.600, 0.046)
    + 0.16 * smoothstep(0.50, 0.62, r) * (1.0 - smoothstep(0.85, 1.30, r))
    + 0.34 * (1.0 - smoothstep(0.07, 0.19, r)) * smoothstep(0.012, 0.03, r);
}
vec3 ember(float heat) { return vec3(1.0, 0.335, 0.095) * heat + vec3(0.35, 0.42, 0.32) * heat * heat; }
// The compact dust at planet c, with the planet inside it.
vec4 nursery(vec3 eye, vec3 ray) {
  light = vec3(0.0); open = 1.0;
  vec3 from = eye - C;
  vec3 normal; float share;
  float planetAt = ball(from, ray, vec3(0.0), 0.00115, normal, share);
  float facing = max(0.0, -dot(normal, ray));
  float mottling = layered(normal * 5.0, planetAt / pxPerRad / 0.00115 * 5.0, 5);
  vec4 world = vec4(vec3(1.75, 0.47, 0.17) * (0.30 + 0.70 * facing) * (1.0 + 0.9 * mottling) * share
    + vec3(1.0, 0.20, 0.15) * 0.22 * glare(from, ray, vec3(0.0), 0.0011) * (1.0 - share), share);
  bool done = false;
  float near, far;
  if (within(from, ray, 0.0165, near, far)) {
    float t = near, jitter = dither();
    bool fresh = true;
    for (int i = 0; i < 72; i++) {
      if (!done && t > planetAt) { cover(world); done = true; }
      if (t > far || open < 0.01) break;
      vec3 p = from + ray * t;
      float r = length(p), h = dot(p, POLE), high = 0.030 * r + 0.00005;
      float gap = abs(h) - 3.0 * high;
      float dt = gap > 0.0 ? max(gap * 0.85, 0.00009) : 0.00009 + 0.34 * high;
      if (gap > 0.0) fresh = true;
      else if (fresh) { fresh = false; t += dt * jitter; continue; } // enter between steps, so they leave no contours
      if (gap < 0.0) {
        float angle = atan(dot(p, V), dot(p, U)) + 1.6 * log(r + 0.001);
        float streak = layered(vec3(cos(angle) * 2.6, sin(angle) * 2.6, r * 1300.0 + h * 900.0), max(t / pxPerRad, 0.2 * dt) * 1300.0, 6);
        float dust = smoothstep(0.0022, 0.0036, r) * (1.0 - smoothstep(0.0078, 0.0122, r)) * max(0.0, 1.0 + 2.4 * streak);
        float density = dust * 3.2 / (high * 2.507) * exp(-0.5 * h * h / (high * high));
        float heat = (0.60 * pow(0.0035 / r, 1.2) + 0.05) * max(0.2, 1.0 + 1.6 * streak);
        float part = 1.0 - exp(-density * dt);
        light += open * ember(heat) * part;
        open *= 1.0 - part;
        dt = min(dt, 0.00004 + 0.4 / max(density, 1.0));
      }
      t += dt;
    }
  }
  if (!done) cover(world);
  vec4 result = vec4(light, 1.0 - open);
  light = vec3(0.0); open = 1.0;
  return result;
}
void trace(vec3 eye, vec3 ray) {
  vec4 thing[3];
  vec3 normal; float share;
  ball(eye, ray, vec3(0.0), 0.0040, normal, share);
  thing[0] = vec4(vec3(1.0, 0.70, 0.42) * (share * 2.6 + 0.50 * glare(eye, ray, vec3(0.0), 0.0040) * (1.0 - share)), share);
  ball(eye, ray, B, 0.00125, normal, share);
  thing[1] = vec4(vec3(1.45, 0.42, 0.18) * (share * (0.3 + 0.7 * max(0.0, -dot(normal, ray)))
    + 0.16 * glare(eye, ray, B, 0.00125) * (1.0 - share)), share);
  thing[2] = nursery(eye, ray);
  float depth[3] = float[3](dot(-eye, ray), dot(B - eye, ray), dot(C - eye, ray));
  int order[3] = int[3](0, 1, 2);
  for (int i = 0; i < 2; i++) for (int j = 0; j < 2 - i; j++)
    if (depth[order[j]] > depth[order[j + 1]]) { int k = order[j]; order[j] = order[j + 1]; order[j + 1] = k; }
  int next = 0;
  float near, far;
  if (within(eye, ray, 1.32, near, far)) {
    float t = near, jitter = dither(), thick = 1.0;
    bool fresh = true;
    for (int i = 0; i < 150; i++) {
      while (next < 3 && t > depth[order[next]]) { cover(thing[order[next]]); next++; }
      if (t > far || open < 0.012) break;
      vec3 p = eye + ray * t;
      float r = length(p), h = dot(p, POLE), high = thickness(r);
      float slab = (abs(h) - 3.3 * high) * 0.94;
      float hollow = min(r - 0.195, 0.415 - r);
      float gap = max(slab, hollow);
      float dt = gap > 0.0 ? max(gap, 0.0045) : max(0.0028, min(0.36 * high, 0.30 / thick));
      if (gap > 0.0) fresh = true;
      else if (fresh) { fresh = false; t += dt * jitter; continue; } // enter between steps, so they leave no contours
      if (gap <= 0.0) {
        float angle = atan(dot(p, V), dot(p, U)) + 1.6 * log(r);
        vec3 q = vec3(cos(angle) * 8.0, sin(angle) * 8.0, log(r) * 27.0 + h / r * 30.0);
        q.xy += 0.35 * vec2(noise(q * 1.3), noise(q * 1.3 + 9.0));
        float foot = max(t / pxPerRad, 0.2 * dt) / r;
        float fine = layered(q, foot * 27.0, 8);
        fine += 0.75 * layered(q * vec3(3.1, 3.1, 4.3) + 5.0, foot * 116.0, 5);
        // Texture lifts and lowers the surface.
        high *= max(0.45, 1.0 + 0.9 * fine);
        float dust = amount(r) * max(0.0, 1.0 + 1.6 * fine);
        float density = dust * 1.7 / (high * 2.507) * exp(-0.5 * h * h / (high * high));
        // The glow is thermal. Starlight on the inner wall adds relief.
        float arc = 1.0 + 0.24 * dot(p, BRIGHT) / r;
        float shade = 0.0;
        for (int j = 0; j < 3; j++) {
          float inner = mix(0.50, 0.97, (float(j) + 0.5) / 3.0) * r;
          float lift = h / r / (thickness(inner) / inner);
          shade += amount(inner) * 1.7 / (thickness(inner) * 2.507) * exp(-0.5 * lift * lift) * r * 0.157;
        }
        float wall = exp(-0.55 * shade) * pow(0.5 / r, 1.4);
        float heat = (0.30 * pow(0.74 / r, 0.65)) * arc * max(0.15, 0.86 + 1.5 * fine);
        heat = 0.62 * (1.0 - exp(-heat / 0.62));
        thick = max(1.0, density);
        float part = 1.0 - exp(-density * dt);
        light += open * part * (ember(heat) * (r < 0.3 ? 0.80 : 1.0) + vec3(0.85, 0.50, 0.30) * 0.30 * min(wall, 1.3) * (1.0 + 1.4 * fine));
        open *= 1.0 - part;
      }
      t += dt;
    }
  }
  while (next < 3) { cover(thing[order[next]]); next++; }
}` + main;

/** GW Orionis. One unit is 400 au. Geometry from Kraus et al. 2020, table S6. */
const gwPole = discPole(38, 90);
/** The ring's node lies at position angle 285 and its southern side is nearer. */
const gwRingPole = discPole(25, 195);
const gwBreakPole = gwPole.clone().multiplyScalar(.42).addScaledVector(gwRingPole, .58).normalize();
export const GWORI = { pole: gwPole, ringPole: gwRingPole, rings: [351, 182], ring: 47, eccentricity: .3, unit: 400, years: 4 };
const [gwU, gwV] = planeAxes(gwPole);
/** The ring's centre lies east of the stars. */
const gwFar = new Vector3(-26.2, -5.4, 0);
gwFar.addScaledVector(gwRingPole, -gwFar.dot(gwRingPole)).normalize();
const [gwRingU, gwRingV] = planeAxes(gwRingPole, gwFar);

type Orbit = (a: number, e: number, inclination: number, node: number, pericentre: number, anomaly: number) => Vector3;
/** Stars A, B and C about their common centre, from the orbits in table S5. */
export function gwStars(years: number, orbit: Orbit): [Vector3, Vector3, Vector3] {
  const pair = orbit(1.2, .069, 156 * DEG, 258.2 * DEG, 1 * DEG, tau * years * 365.25 / 241.619);
  const outer = orbit(8.89, .379, 149.6 * DEG, 230.9 * DEG, 105 * DEG, tau * (years * 365.25 / 4216.8 + .39));
  const shareB = 1.43 / 3.90, shareC = 1.36 / 5.26;
  const centre = outer.clone().multiplyScalar(-shareC);
  return [centre.clone().addScaledVector(pair, -shareB), centre.clone().addScaledVector(pair, 1 - shareB),
    outer.multiplyScalar(1 - shareC)].map(p => p.divideScalar(GWORI.unit)) as [Vector3, Vector3, Vector3];
}
const gworionis = common + `
uniform vec3 stars[3];
const vec3 POLE = ${vec(gwPole)}, U = ${vec(gwU)}, V = ${vec(gwV)}, BREAK = ${vec(gwBreakPole)};
const vec3 RING = ${vec(gwRingPole)}, RU = ${vec(gwRingU)}, RV = ${vec(gwRingV)};
// The plane of the dust turns between the middle ring and the break.
vec3 plane(float r) { return normalize(mix(BREAK, POLE, smoothstep(0.205, 0.46, r))); }
float thickness(float r) { return r * 0.043 * pow(max(r, 0.05) / 0.3, 0.40); }
float amount(float r) {
  return (0.62 + 1.9 * bump(r, 0.455, 0.055) + 1.7 * bump(r, 0.880, 0.082) - 0.25 * bump(r, 0.66, 0.07))
    * smoothstep(0.200, 0.245, r) * (1.0 - smoothstep(0.93, 1.27, r));
}
float tipped(vec3 p, out float off, out float high) {
  high = dot(p, RING);
  vec2 q = vec2(dot(p, RU), dot(p, RV));
  float radius = length(q);
  off = radius - 0.1175 * (1.0 - 0.09) / (1.0 - 0.3 * q.x / max(radius, 1e-5));
  return length(vec2(off, high));
}
float sunlight(vec3 p, float r) {
  vec3 away = p / r;
  // The tipped ring blocks starlight near its own plane.
  float s = dot(away, RING) / 0.052;
  float ringShade = r > 0.14 ? exp(-4.5 * exp(-0.5 * s * s * s * s)) : 1.0;
  float shade = 0.0, from = 0.205, span = max(0.0, 0.95 * r - from) / 5.0;
  for (int i = 0; i < 5; i++) {
    float q = from + (float(i) + 0.5) * span, high = thickness(q) / q;
    float h = dot(away, plane(q)) / high;
    shade += amount(q) / (high * q) * exp(-0.5 * h * h);
  }
  return ringShade * exp(-0.42 * shade * span);
}
void trace(vec3 eye, vec3 ray) {
  vec4 trio = vec4(0.0);
  vec3 tint[3] = vec3[3](vec3(1.0, 0.80, 0.56), vec3(1.0, 0.74, 0.48), vec3(1.0, 0.66, 0.40));
  for (int i = 0; i < 3; i++) {
    vec3 normal; float share;
    float size = i == 0 ? 0.00115 : 0.00090;
    ball(eye, ray, stars[i], size, normal, share);
    trio.rgb = trio.rgb * (1.0 - share) + tint[i] * (share * 3.2 + (i == 0 ? 0.75 : 0.5) * glare(eye, ray, stars[i], size) * (1.0 - share));
    trio.a = max(trio.a, share);
  }
  float starsAt = dot(-eye, ray);
  bool done = false;
  float near, far;
  if (within(eye, ray, 1.29, near, far)) {
    float t = near, jitter = dither(), thick = 1.0;
    bool fresh = true;
    for (int i = 0; i < 240; i++) {
      if (!done && t > starsAt) { cover(trio); done = true; }
      if (t > far || open < 0.012) break;
      vec3 p = eye + ray * t;
      float r = length(p);
      float h = dot(p, plane(r)), high = thickness(r);
      float slab = max((abs(h) - 3.7 * high) * 0.72, 0.198 - r);
      float off, ringHigh;
      float ringGap = tipped(p, off, ringHigh) - 0.040;
      float gap = min(slab, ringGap * 0.9);
      float sheet = slab > 0.0 ? max(slab, 0.45 * high) : min(0.36 * high, 0.30 / thick);
      float dt = max(min(sheet, max(ringGap * (off < 0.0 ? 0.35 : 0.9), 0.0036)), 0.0026 + 0.0012 * t);
      if (gap > 0.0) fresh = true;
      else if (fresh) { fresh = false; t += dt * jitter; continue; } // enter between steps, so they leave no contours
      if (gap <= 0.0) {
        float density = 0.0;
        vec3 color = vec3(0.0);
        float forward = dot(p / r, ray);
        if (slab <= 0.0) {
          float angle = atan(dot(p, V), dot(p, U)) + 1.1 * log(r);
          vec3 q = vec3(cos(angle) * 6.0, sin(angle) * 6.0, log(r) * 13.0 + h / r * 18.0);
          q += 0.55 * vec3(noise(q * 1.7), noise(q * 1.7 + 7.0), noise(q * 1.7 + 15.0));
          float fine = layered(q, max(t / pxPerRad, 0.2 * dt) / r * 13.0, 8);
          fine += 0.7 * layered(q * vec3(3.3, 3.3, 4.7) + 5.0, max(t / pxPerRad, 0.2 * dt) / r * 61.0, 5);
          // Texture also lifts and lowers the surface, so light catches it.
          float lifted = high * max(0.5, 1.0 + 0.75 * fine);
          density = amount(r) * 2.1 / (lifted * 2.507) * exp(-0.5 * h * h / (lifted * lifted)) * max(0.15, 1.0 + 1.1 * fine);
          float phase = 0.62 + 0.30 * forward + 0.34 * forward * forward;
          color = vec3(1.0, 0.63, 0.35) * sunlight(p, r) * phase * 0.62 * pow(r / 0.3, -1.25);
          // Faint warmth from the dust itself keeps the shadowed rings visible.
          color += vec3(0.060, 0.0190, 0.0090) * (0.35 + 0.65 * amount(r)) * pow(r / 0.45, -0.5) * max(0.1, 1.0 + 1.9 * fine);
        }
        if (ringGap < 0.0) {
          float angle = atan(dot(p, RV), dot(p, RU));
          float lumps = layered(vec3(cos(angle) * 5.0, sin(angle) * 5.0, off * 120.0 + ringHigh * 90.0), t / pxPerRad * 120.0, 5);
          float wide = 0.0125 * (1.0 + 0.4 * lumps), tall = 0.0056 * (1.0 + 0.8 * lumps);
          float layer = exp(-0.5 * ringHigh * ringHigh / (tall * tall));
          float ring = 5.0 / (0.0125 * 2.507) * exp(-0.5 * off * off / (wide * wide)) * layer;
          // The inner edge faces the stars.
          float inner = exp(-4.2 * (0.5 + 0.5 * tanh(off / 0.009)) * layer);
          vec3 ringColor = vec3(1.0, 0.71, 0.45) * inner * (0.66 + 0.34 * forward * forward) * 1.05 * (1.0 + 0.8 * lumps) + vec3(0.085, 0.030, 0.015);
          color = (color * density + ringColor * ring) / max(density + ring, 1e-5);
          density += ring;
        }
        thick = max(1.0, density);
        float part = 1.0 - exp(-density * dt);
        light += open * part * color;
        open *= 1.0 - part;
      }
      t += dt;
    }
  }
  if (!done) cover(trio);
}` + main;

export const discShaders = { pds70, gworionis };
