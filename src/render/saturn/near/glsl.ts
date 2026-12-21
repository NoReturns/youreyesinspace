/**
 * GLSL of the S2 traversal corridor. Built on the S1 chunks (CHUNK, LIGHT) so the profile tables, lighting and Saturn's
 * shadow are the accepted S1 ones. Positions are in the corridor's local frame (km): x radially outward from the anchor,
 * y prograde, z along the pole. The anchor co-orbits at the Keplerian rate of its radius. Everything near the camera is
 * computed relative to the camera in that frame, so metre-scale particles keep full float precision.
 */
import { CHUNK, LIGHT, WAKE_CANT } from '../SaturnRings';
import { PULL_PERIODS, SHAPE_AREA } from './treatments';

const WN = `vec2(${Math.cos(WAKE_CANT).toFixed(6)}, ${Math.sin(WAKE_CANT).toFixed(6)})`;

export const NEAR = CHUNK + LIGHT + /* glsl */`
precision highp int;
uniform sampler2D uSatColour;
uniform sampler2D uSatDust;
uniform vec3 uAnchor;     // anchor relative to the camera (world, km)
uniform mat3 uBasis;      // world <- local
uniform vec3 uCamL;       // camera in the local frame (km)
uniform vec3 uFwdL;       // camera forward in the local frame
uniform vec3 uSunL;       // unit direction to the Sun in the local frame
uniform float uR0;        // anchor radius (km)
uniform float uH;         // layer thickness (km)
uniform vec4 uDyn;        // local dynamics rate (rad/s), presentation time (s), wake renewal period (s), reference time (s)
uniform vec4 uWake;       // wake wavelength (km), contrast, warp, illustrative clumping amplitude
uniform float uFbmTop;    // largest illustrative clumping octave (km)
uniform float uPixel;     // radians per pixel of this view (filtering)
uniform float uTau0;      // optical depth at the anchor (particle density reference)
uniform float uKmTexel;   // table resolution (km per texel)
uniform int uBinCount;
uniform vec4 uBinA[6];    // a_lo, a_hi (km), share of optical depth, L2 draw distance (km)
uniform vec4 uBinB[6];    // cell edge (km), layers, cell height (km), slot occupancy at uTau0
uniform vec4 uBinC[6];    // L3 distance (km), power-law index, unused, unused
uniform int uCellCount;
uniform vec4 uCells[4];   // L1 cells: r_in, r_out (km), azimuth min, max (rad, relative to the anchor)
uniform vec4 uCellRamp[4];
uniform vec2 uUpper;      // L1 hand-over to finer structure: swarm size in pixels where the swarms start and finish fading
uniform vec4 uClear;      // clearance line: a point (local km), camera clearance radius (km)
uniform vec4 uClearDir;   // line direction, enabled
uniform float uShadowScale;
uniform float uSpin;      // particle tumbling rate in units of uDyn.x
uniform vec4 uForce;      // development: x 1 = all unresolved (no L2/L3), y 1 = no fine structure, z thick override (-1 = off), w 1 = no L1
uniform float uSectorRel; // the S1 B-ring sector's centre azimuth relative to the anchor (rad)
uniform vec4 uDev;        // development: x 1 = particles lit by mean sunlight (no shadow pattern), y diffuse scale, z direct scale
uniform vec4 uBlk[6];     // particle draw blocks per bin: half x, half y (cells), layers drawn, first instance

vec3 toWorld(vec3 p) { return uAnchor + uBasis * p; }
vec2 polarOf(vec2 xy) { return vec2(length(vec2(uR0 + xy.x, xy.y)), atan(xy.y, uR0 + xy.x)); }

float cellW(vec4 b, vec4 w, float r, float az) {
  return smoothstep(b.x, b.x + w.x, r) * (1.0 - smoothstep(b.y - w.y, b.y, r))
    * smoothstep(b.z, b.z + w.z, az) * (1.0 - smoothstep(b.w - w.w, b.w, az));
}
float clusterW(float r, float az) {
  float s = 0.0;
  for (int i = 0; i < 4; i++) { if (i >= uCellCount) break; s += cellW(uCells[i], uCellRamp[i], r, az); }
  return min(s, 1.0);
}
// Swarms hand their share to finer structure once they span many pixels (the S1 swarms are illustrative 7 km clumps).
float upperW(float pixelKm) { return 1.0 - smoothstep(uUpper.x, uUpper.y, uL1.y / max(pixelKm, 1e-12)); }
float l1Weight(float r, float az, float pixelKm) {
  return uForce.w > 0.5 ? 0.0 : clusterW(r, az) * scaleWeight(pixelKm) * upperW(pixelKm);
}

// Self-gravity wakes: canted density crests with a warped phase, advected by the (accelerated) shear and renewed every
// period with a fresh pattern; two overlapping generations crossfade so nothing jumps. The same field displaces the
// particles (pull) and modulates the unresolved layer (returned density, mean one).
float wakePhase(vec2 q, vec2 off) {
  float lam = uWake.x;
  float warp = uWake.z * ((grainNoise(q / (2.7 * lam) + off) - 0.5) + 0.5 * (grainNoise(q / (1.6 * lam) + off.yx) - 0.5));
  return 6.2831853 * (dot(q, ${WN}) / lam + warp);
}
float wakeOne(vec2 xy, float age, float cycle, out vec2 pull) {
  vec2 q = vec2(xy.x, xy.y + 1.5 * uDyn.x * xy.x * age);
  vec2 off = vec2(grainHash(vec2(cycle, 1.7)), grainHash(vec2(3.1, cycle))) * 97.0;
  float psi = wakePhase(q, off), e = 0.05 * uWake.x;
  // Phase gradient in xy (through the sheared coordinates), so the displacement follows the local wavelength and never folds:
  // along the gradient, ds'/ds = 1 - k cos(psi), the same density profile as the unresolved layer's.
  vec2 gq = vec2(wakePhase(q + vec2(e, 0.0), off) - psi, wakePhase(q + vec2(0.0, e), off) - psi) / e;
  vec2 g = vec2(gq.x + gq.y * 1.5 * uDyn.x * age, gq.y);
  float k = uWake.y;
  pull = -k * sin(psi) * g / max(dot(g, g), 1e-6);
  return sqrt(1.0 - k * k) / (1.0 - k * cos(psi));
}
// Two generations of period P crossfade. eased: smoothstep weights, so a particle carried by the pull has no velocity kink
// when a generation peaks or vanishes.
float wakeGenerations(vec2 xy, float P, bool eased, out vec2 pull) {
  float t = uDyn.y;
  float a0 = mod(t, P), a1 = mod(t + 0.5 * P, P);
  float c0 = floor(t / P), c1 = floor((t + 0.5 * P) / P) + 0.5;
  float w0 = 1.0 - abs(2.0 * a0 / P - 1.0);
  if (eased) w0 = w0 * w0 * (3.0 - 2.0 * w0);
  vec2 p0, p1;
  float d0 = wakeOne(xy, a0 - 0.5 * P, c0, p0), d1 = wakeOne(xy, a1 - 0.5 * P, c1, p1);
  pull = w0 * p0 + (1.0 - w0) * p1;
  return w0 * d0 + (1.0 - w0) * d1;
}
float wakeDensity(vec2 xy, out vec2 pull) { return wakeGenerations(xy, uDyn.z, false, pull); }
// Density of the layer relative to its mean, seen with a footprint of foot km: illustrative intermediate clumping octaves
// from uFbmTop down to two wake wavelengths, then the wakes. Each component fades as it becomes smaller than the footprint.
float clumpDensity(vec2 xy, float foot) {
  if (uForce.y > 0.5) return 1.0;
  float m = 1.0, s = uFbmTop;
  for (int i = 0; i < 7; i++) {
    if (s < 2.0 * uWake.x) break;
    float f = 1.0 - smoothstep(0.25 * s, 0.5 * s, foot);
    if (f > 0.0) m *= 1.0 + uWake.w * f * 2.0 * (grainNoise(xy / s + float(i) * 7.31) - 0.5);
    s *= 0.5;
  }
  return m;
}
float fineDensity(vec2 xy, float foot) {
  if (uForce.y > 0.5) return 1.0;
  float m = clumpDensity(xy, foot);
  float fw = 1.0 - smoothstep(0.2 * uWake.x, 0.45 * uWake.x, foot);
  if (fw > 0.0) { vec2 pull; m *= mix(1.0, wakeDensity(xy, pull), fw); }
  return m;
}
// Share of optical depth drawn as individual particles at distance d (L2 and L3 together).
float binWeight(int b, float d) { return 1.0 - smoothstep(0.6 * uBinA[b].w, uBinA[b].w, d); }
float resolvedShare(float d) {
  if (uForce.x > 0.5) return 0.0;
  float s = 0.0;
  for (int b = 0; b < 6; b++) { if (b >= uBinCount) break; s += uBinA[b].z * binWeight(b, d); }
  return s;
}
float icyPhase(float cosA) {
  float alpha = acos(clamp(cosA, -1.0, 1.0));
  return 0.55 + 0.9 * pow(0.5 + 0.5 * cosA, 2.0) + 0.45 * exp(-alpha / 0.05);
}
float dustPhase(float cosA) { float g = 0.7; return (1.0 - g * g) / pow(1.0 + g * g + 2.0 * g * cosA, 1.5); }
// The S1 multiple-scattering term per unit extinction of the layer: what the thin sheet adds per unit of the light it
// blocks, on the lit side (litSide 1) and the unlit side (0). Shared by the slab, the haze in front of particles and the
// particles' diffuse light, so all three average to the S1 sheet.
float diffuseM(float albedo, float mu0, float Ts, float litSide) {
  return 0.34 * albedo * mu0 * mix(2.0 * Ts * (1.0 - Ts), 1.0 - Ts, litSide);
}

// The unresolved part of the layer along a ray from c (local) in direction d, between distances ta and tb, in n steps
// spaced finer near ta. Single scattering with the Sun attenuated through the layer above each point, plus the S1
// multiple-scattering term spread through the thickness. Returns radiance (premultiplied) and transmission.
vec4 hazeMarch(vec3 c, vec3 d, float ta, float tb, int n, bool detail) {
  vec4 acc = vec4(0.0, 0.0, 0.0, 1.0);
  // Only the part of the segment inside the layer.
  float h = 0.5 * uH;
  if (abs(d.z) > 1e-9) { float sa = (h - c.z) / d.z, sb = (-h - c.z) / d.z; ta = max(ta, min(sa, sb)); tb = min(tb, max(sa, sb)); }
  else if (abs(c.z) > h) return acc;
  if (tb <= ta) return acc;
  float mu0 = max(abs(uSunL.z), 1e-3), side = uSunL.z >= 0.0 ? 1.0 : -1.0;
  float cosA = dot(uSunL, -d), icy = icyPhase(cosA), hg = dustPhase(cosA);
  float litSide = smoothstep(-0.05, 0.05, -d.z * side);
  float span = tb - ta, ts = max(0.03 * uH, 2e-3 * span);
  float k = log(1.0 + span / ts), prev = ta;
  for (int i = 1; i <= 40; i++) {
    if (i > n) break;
    float t = ta + ts * (exp(k * float(i) / float(n)) - 1.0);
    float tm = 0.5 * (prev + t), dt = t - prev; prev = t;
    vec3 p = c + d * tm;
    vec2 pa = polarOf(p.xy);
    vec2 at = vec2(satU(pa.x), 0.5);
    if (at.x <= 0.0 || at.x >= 1.0) continue;
    float foot = tm * uPixel;
    // Horizontal span this sample stands for: its pixel footprint or its step along the ray, whichever is larger. Structure
    // finer than that fades to its mean, so sparse samples of the wakes cannot alias into moving moire (Stage 03D, SAT-01).
    float sampleKm = max(foot, dt * length(d.xy));
    float lod = log2(max(sampleKm / uKmTexel, 1.0));
    vec4 ta4 = textureLod(uSatT0, at, lod), tb4 = textureLod(uSatT1, at, lod);
    float tau = -satLogT(ta4, tb4, 1.0);
    float keep = 1.0 - uL1.x * l1Weight(pa.x, pa.y, foot);
    float tauL = tau * keep * (detail ? fineDensity(p.xy, sampleKm) : 1.0);
    float kappa = tauL / uH * (1.0 - resolvedShare(tm));
    float depthSun = clamp((0.5 * uH - p.z * side) / uH, 0.0, 1.0);
    float Tsun = exp(-tauL * depthSun / mu0);
    vec4 colour = textureLod(uSatColour, at, lod);
    float dust = textureLod(uSatDust, at, lod).r;
    float sat = 1.0 - exp(-0.45 * tau);
    float resp = mix(1.0, mix(0.3, 1.0, sat), litSide);
    float TsFull = exp(-tau * keep / mu0);
    float M = diffuseM(colour.a, mu0, TsFull, litSide) * (1.0 - dust);
    vec3 Pw = toWorld(p);
    vec3 S = uGain * colour.rgb * resp * (colour.a * mix(icy, hg, dust) * 0.25 * Tsun * globeShade(Pw, normalize(uSunPos - Pw)) + M);
    float od = kappa * dt;
    acc.rgb += acc.a * S * (1.0 - exp(-od));
    acc.a *= exp(-od);
    if (acc.a < 1e-4) break;
  }
  acc.rgb *= uSunColor;
  return acc;
}

// Particle identity and motion (L2, L3 and the clearance probe evaluate the same function).
uint pstate;
float pdraw() {
  pstate = pstate * 747796405u + 2891336453u;
  uint word = ((pstate >> ((pstate >> 28) + 4u)) ^ pstate) * 277803737u;
  return float(((word >> 22) ^ word) >> 8) / 16777216.0;
}
struct Particle {
  vec3 p;        // centre, local km
  float a;       // equivalent radius (km)
  vec3 axes;     // semi-axes (km)
  mat3 rot;      // body -> local
  float exists;
  float bin;
  float dist;    // from the camera (km)
  float w;       // L2/L3 weight (resolved share of this particle)
  float tone;
  vec2 seed;
  float bound;   // radius of a sphere containing the particle and its L3 irregularity (km)
};
mat3 quatMat(vec4 q) {
  float x = q.x, y = q.y, z = q.z, w = q.w;
  return mat3(1.0 - 2.0 * (y * y + z * z), 2.0 * (x * y + z * w), 2.0 * (x * z - y * w),
              2.0 * (x * y - z * w), 1.0 - 2.0 * (x * x + z * z), 2.0 * (y * z + x * w),
              2.0 * (x * z + y * w), 2.0 * (y * z - x * w), 1.0 - 2.0 * (x * x + y * y));
}
mat3 axisAngle(vec3 u, float a) {
  float c = cos(a), s = sin(a), t = 1.0 - c;
  return mat3(t * u.x * u.x + c, t * u.x * u.y + s * u.z, t * u.x * u.z - s * u.y,
              t * u.x * u.y - s * u.z, t * u.y * u.y + c, t * u.y * u.z + s * u.x,
              t * u.x * u.z + s * u.y, t * u.y * u.z - s * u.x, t * u.z * u.z + c);
}
// Decode an instance of a draw whose per-bin blocks are blk[b] = (half x, half y, layers drawn, first instance).
Particle particleAt(int id) {
  Particle P;
  P.p = vec3(0.0); P.a = 0.0; P.axes = vec3(1.0); P.rot = mat3(1.0); P.exists = 0.0; P.bin = 0.0; P.dist = 1e9; P.w = 0.0;
  P.tone = 0.5; P.seed = vec2(0.0); P.bound = 0.0;
  int b = -1;
  for (int i = 0; i < 6; i++) { if (i >= uBinCount) break; if (float(id) >= uBlk[i].w - 0.5) b = i; }
  if (b < 0) return P;
  ivec4 k = ivec4(uBlk[b] + 0.5);
  int local = id - k.w, nx = 2 * k.x + 1, ny = 2 * k.y + 1, nz = k.z;
  int slot = local % 16, c = local / 16;
  int oz = c % nz; c /= nz;
  int oy = c % ny, ox = c / ny;
  if (ox >= nx) return P;
  vec4 A = uBinA[b], B = uBinB[b];
  float cell = B.x, layers = B.y, ch = B.z;
  float tt = uDyn.y - uDyn.w, Om = uDyn.x;
  int ix = int(floor(uCamL.x / cell)) - k.x + ox;
  float xc = (float(ix) + 0.5) * cell;
  int iy = int(floor((uCamL.y + 1.5 * Om * xc * tt) / cell)) - k.y + oy;
  int iz = 0;
  if (layers > 1.5) {
    int L = int(layers + 0.5);
    int cz = clamp(int(floor((uCamL.z + 0.5 * uH) / ch)), 0, L - 1);
    iz = clamp(cz - (nz - 1) / 2, 0, L - nz) + oz;
  }
  pstate = uint(ix + 1048576) * 2654435761u ^ uint(iy + 1048576) * 2246822519u ^ uint(iz) * 3266489917u ^ uint(b * 16 + slot) * 668265263u ^ 0x9e3779b9u;
  pdraw(); pdraw();
  float u1 = pdraw(), u2 = pdraw(), u3 = pdraw(), occ = pdraw();
  float x0 = (float(ix) + u1) * cell, y0 = (float(iy) + u2) * cell;
  float tauHere = -satLogT(textureLod(uSatT0, vec2(satU(uR0 + x0), 0.5), 0.0), textureLod(uSatT1, vec2(satU(uR0 + x0), 0.5), 0.0), 1.0);
  if (occ >= B.w * tauHere / uTau0 * clumpDensity(vec2(x0, y0), 0.0)) return P;
  // Size from the bin's power law; a triaxial shape of the same volume.
  float q = uBinC[b].y, e1 = 1.0 - q, ua = pdraw();
  float a = pow(pow(A.x, e1) + ua * (pow(A.y, e1) - pow(A.x, e1)), 1.0 / e1);
  float sb = 0.68 + 0.27 * pdraw(), sc = 0.46 + 0.3 * pdraw();
  vec3 axes = vec3(1.0, sb, sc) * a / pow(sb * sc, 1.0 / 3.0);
  // Epicycle and vertical oscillation (Hill's equations), on the accelerated local clock. Larger particles are dynamically
  // cooler (smaller random velocities, as in the rings' near-equipartition), so their epicycles shrink with size: on the 60x
  // clock a full-size epicycle reads as a large fragment orbiting a point (Stage 03D, SAT-02). cool is 1 for the smallest
  // drawn sizes and falls as 1/sqrt(a) above 2 m, to about a quarter at 29 m.
  float cool = min(1.0, sqrt(0.002 / max(a, 1e-6)));
  float e = 0.25 * uH * cool * pdraw(), pe = 6.2831853 * pdraw(), pz = 6.2831853 * pdraw();
  float z0, amp;
  // Nearly uniform through the thickness, as the unresolved layer (and the S1 sheet) assume: mean heights spread over
  // +-0.4 H and a vertical oscillation of 0.1 H.
  if (layers > 1.5) { z0 = -0.4 * uH + (float(iz) + u3) * ch * 0.8; amp = min(0.1 * uH, 0.4 * ch) * cool; }
  else { z0 = (u3 - 0.5) * 0.8 * uH; amp = 0.1 * uH * cool; }
  // Guiding centre (Keplerian shear relative to the co-orbiting anchor) and the peculiar motion about it.
  vec3 gc = vec3(x0, y0 - 1.5 * Om * x0 * tt, z0);
  vec3 pec = vec3(e * cos(pe + Om * tt), -2.0 * e * sin(pe + Om * tt), amp * sin(pz + Om * tt));
  // The wakes gather particles of every size (softened on the largest, SAT-02). Stage 03D-R1: the particles follow the wake
  // generations on a period PULL_PERIODS times the unresolved layer's, with eased weights. On the layer's 29 s renewal, with
  // a linear crossfade, the pull carried each particle around a small loop with a kink twice a period: a rock circling an
  // empty point. Displacement amplitude (the wake contrast) is unchanged; its rate falls to the random-velocity scale.
  vec2 pull; wakeGenerations(gc.xy + pec.xy, ${PULL_PERIODS.toFixed(1)} * uDyn.z, true, pull);
  float pullScale = mix(0.4, 1.0, cool);
  pec.xy += pull * pullScale;
  // Orientation: a random rotation, tumbling slowly about a random axis. Stage 03D-R1: spin follows near-equipartition of
  // rotational energy, so it falls with size (rate ~ 1/a): the smallest drawn particles tumble at uSpin times the orbital
  // rate, the largest blocks at about the orbital rate, as ring-particle spin models give for metre-to-decametre bodies.
  vec4 q0 = normalize(vec4(pdraw() - 0.5, pdraw() - 0.5, pdraw() - 0.5, pdraw() - 0.5) + 1e-4);
  float sz = 2.0 * pdraw() - 1.0, sa = 6.2831853 * pdraw();
  vec3 spinAxis = vec3(sqrt(1.0 - sz * sz) * cos(sa), sqrt(1.0 - sz * sz) * sin(sa), sz);
  float spin = (1.0 + (uSpin - 1.0) * cool * cool) * Om * (0.5 + pdraw()) * (pdraw() < 0.5 ? -1.0 : 1.0);
  P.rot = axisAngle(spinAxis, spin * tt) * quatMat(q0);
  P.tone = pdraw();
  P.seed = vec2(pdraw(), pdraw()) * 113.0;
  float side = pdraw();
  P.bound = 1.3 * max(axes.x, max(axes.y, axes.z));
  vec3 p = gc + pec;
  // Clearance (illustrative): particles near the camera's straight path through the layer are deflected out of a tube around
  // it. Stage 03D-R1: the deflection is across the shear flow only. In the plane normal to the path, u follows the
  // Keplerian shear (along which guiding centres move) and v is normal to it, so a guiding centre's v never changes and the
  // side it passes on is fixed: rocks stream past above or below the path. The former radial push swung a rock around the
  // path whenever it sheared past the axis (the second "orbit about an empty point").
  if (uClearDir.w > 0.5) {
    vec3 D = uClearDir.xyz;
    vec3 U = normalize(vec3(0.0, 1.0, 0.0) - D * D.y), V = cross(D, U);
    float need = uClear.w + P.bound, R = 3.0 * need, core = 0.5 * need;
    float vg = dot(gc - uClear.xyz, V);
    // Peculiar motion across the flow is limited near the path so that it cannot carry a particle past the axis: v keeps
    // the sign of its guiding centre's beyond the core, and inside the core it is the guiding centre's.
    float pecMax = length(V.xy) * (e * 2.0 + length(pull) * pullScale) + abs(V.z) * amp + 1e-9;
    float pv = dot(pec, V);
    p -= V * pv * (1.0 - min(1.0, max(0.0, abs(vg) - core) / pecMax));
    vec3 rel = p - uClear.xyz;
    float u = dot(rel, U), v = dot(rel, V);
    float s = abs(vg) < core ? (side < 0.5 ? -1.0 : 1.0) : sign(vg);
    float t = s * v;                                         // at least -core
    float lifted = t < R ? need + (t + core) * (R - need) / (R + core) : t;
    p += V * ((s * lifted - v) * (1.0 - smoothstep(need, R, abs(u))));
  }
  P.p = p; P.a = a; P.axes = axes; P.exists = 1.0; P.bin = float(b);
  P.dist = length(p - uCamL);
  P.w = uForce.x > 0.5 ? 0.0 : binWeight(b, P.dist);
  return P;
}

// Light on a particle: direct sunlight through the layer above it (with coherent shadows of the particles above, a
// statistical field projected along the Sun direction), Saturn's shadow, and the diffuse light of the layer.
// x: direct gain (radiance per unit n.L), y: diffuse radiance, z: Sun-side sign, w: unused. Colour in rgb of the second.
void particleLight(Particle P, out vec4 light, out vec3 tint) {
  vec2 pa = polarOf(P.p.xy);
  vec2 at = vec2(satU(pa.x), 0.5);
  float tau = -satLogT(textureLod(uSatT0, at, 0.0), textureLod(uSatT1, at, 0.0), 1.0);
  vec4 colour = textureLod(uSatColour, at, 0.0);
  float mu0 = max(abs(uSunL.z), 1e-3), side = uSunL.z >= 0.0 ? 1.0 : -1.0;
  vec2 pull;
  float m = wakeDensity(P.p.xy, pull);
  float depthSun = clamp((0.5 * uH - P.p.z * side) / uH, 0.0, 1.0);
  float Tsun = exp(-tau * m * depthSun / mu0);
  float s = (side * 0.5 * uH - P.p.z) / (abs(uSunL.z) > 1e-3 ? uSunL.z : side * 1e-3);
  vec2 q = P.p.xy + uSunL.xy * max(s, 0.0);
  float n = 0.6 * grainNoise(q / uShadowScale) + 0.4 * grainNoise(q / (0.43 * uShadowScale) + 31.0);
  n = smoothstep(0.18, 0.82, n);
  float lit = uDev.x > 0.5 ? Tsun : 1.0 - smoothstep(Tsun - 0.12, Tsun + 0.12, n);
  vec3 V = normalize(uCamL - P.p);
  float cosA = dot(uSunL, V);
  float alpha = acos(clamp(cosA, -1.0, 1.0));
  // Disc-integrated Lambert phase, so a particle's mean brightness follows the layer's (S1) phase function.
  float lambert = (sin(alpha) + (3.14159265 - alpha) * cosA) / 3.14159265;
  float litSide = smoothstep(-0.05, 0.05, V.z * side);
  float resp = mix(1.0, mix(0.3, 1.0, 1.0 - exp(-0.45 * tau)), litSide);
  float norm = min(0.25 * icyPhase(cosA) / max(2.0 / 3.0 * lambert, 1e-3), 2.2);
  vec3 Pw = toWorld(P.p);
  float shade = globeShade(Pw, normalize(uSunPos - Pw));
  float TsFull = exp(-tau / mu0);
  float M = diffuseM(colour.a, mu0, TsFull, litSide) * (1.0 - textureLod(uSatDust, at, 0.0).r);
  float tone = 0.88 + 0.24 * P.tone;
  tint = colour.rgb * tone * uSunColor;
  // Diffuse light varies as (0.55 + 0.45 n.z) toward the Sun's side; divided by its mean over the disc seen from here, so a
  // particle averages to the haze it replaces.
  float seen = 0.55 + 0.3 * V.z * side;
  // SHAPE_AREA: slots are filled less often by the shapes' extra projected area, and each particle is lit that much more (SAT-04).
  light = vec4(uGain * resp * colour.a * norm * lit * shade * uDev.z, uGain * resp * M / seen * uDev.y, side, 0.0) * vec4(vec2(${SHAPE_AREA.toFixed(4)}), 1.0, 1.0);
}
// Shade a surface point with normal n (local), including the haze between it and the camera (fog: rgb radiance, a transmission).
vec3 particleColour(vec3 n, vec4 light, vec3 tint, vec4 fog) {
  float direct = light.x * max(dot(n, uSunL), 0.0);
  float diffuse = light.y * (0.55 + 0.45 * n.z * light.z);
  return tint * (direct + diffuse) * fog.a + fog.rgb;
}
// Cheap 3D value noise for surface relief. Lattice values from an integer hash: the earlier fract-of-products hash was
// quasi-periodic, so the same blocky pattern recurred on every fragment's relief and shape (Stage 03D, SAT-01).
float h3(vec3 p) {
  uvec3 q = uvec3(ivec3(floor(p)) + 32768);
  uint h = q.x * 1597334677u ^ q.y * 3812015801u ^ q.z * 2798796415u;
  h = (h ^ (h >> 16)) * 2246822519u; h ^= h >> 13; h *= 3266489917u; h ^= h >> 16;
  return float(h >> 8) / 16777216.0;
}
float n3(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
// Irregularity of an L3 fragment on the unit sphere (body frame), amplitude about 0.22.
float irregular(vec3 s, vec2 seed) {
  vec3 o = vec3(seed, seed.x + seed.y);
  return 0.32 * (n3(s * 1.6 + o) - 0.5) + 0.16 * (n3(s * 3.4 + o.yzx) - 0.5) + 0.08 * (n3(s * 7.1 + o.zxy) - 0.5);
}
// Fine surface relief: a perturbed normal (body frame) from regolith-scale bumps.
vec3 bumped(vec3 nb, vec3 sb, vec2 seed, float amount) {
  if (amount <= 0.0) return nb;
  vec3 o = vec3(seed.yx, seed.x * 0.37) + 11.0;
  float e = 0.04, f = 9.0;
  float h0 = n3(sb * f + o), hx = n3((sb + vec3(e, 0, 0)) * f + o), hy = n3((sb + vec3(0, e, 0)) * f + o), hz = n3((sb + vec3(0, 0, e)) * f + o);
  vec3 g = vec3(hx - h0, hy - h0, hz - h0) / e;
  g -= nb * dot(g, nb);
  return normalize(nb - amount * 0.08 * g);
}
// Shading of the L3 irregularity on a smooth surface (body frame): the normal tilted by the gradient of irregular() along the
// surface. Used fully by L2 impostors and fading out on L3 meshes as their real displacement grows, so both read the same.
vec3 shapeNormal(vec3 nb, vec3 s, vec2 seed, float amount) {
  if (amount <= 0.0) return nb;
  vec3 t1 = normalize(cross(s, abs(s.z) < 0.9 ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0))), t2 = cross(s, t1);
  float e = 0.06, h0 = irregular(s, seed);
  vec2 g = vec2(irregular(normalize(s + e * t1), seed) - h0, irregular(normalize(s + e * t2), seed) - h0) / e;
  return normalize(nb - amount * (g.x * t1 + g.y * t2));
}
`;

// ---------------------------------------------------------------------------------------------------------------------
// L0: the ring layer for every pixel. Far away it is the S1 sheet (same tables, light, keep and surrogate texture);
// near the layer it is a slab of the given thickness, integrated along each ray. uThick blends the two per ray.

export const fieldVertex = /* glsl */`
varying vec2 vNdc;
void main() { vNdc = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

export const fieldFragment = NEAR + /* glsl */`
uniform mat4 uProjInv;
uniform mat3 uCamRot;     // world <- view
uniform float uThick;
uniform float logDepthBufFC;
varying vec2 vNdc;
void main() {
  // Through the near plane: the far plane (1e13 km) loses all precision in the inverse projection.
  vec4 vv = uProjInv * vec4(vNdc, -1.0, 1.0);
  vec3 dv = normalize(vv.xyz / vv.w);
  vec3 dW = normalize(uCamRot * dv);
  vec3 d = normalize(transpose(uBasis) * dW);
  vec3 c = uCamL;
  float h = 0.5 * uH;
  // Thin estimate: the S1 sheet at the mid-plane crossing.
  float tp = abs(d.z) > 1e-12 ? -c.z / d.z : -1.0;
  vec3 P = c + d * max(tp, 0.0);
  float r = length(vec2(uR0 + P.x, P.y));
  float u = tp > 0.0 ? satU(r) : -1.0;
  vec2 g = vec2(dFdx(u), dFdy(u));
  float thick = uForce.z >= 0.0 ? uForce.z : uThick;
  vec4 thin = vec4(0.0, 0.0, 0.0, 1.0);
  float entry = -1.0;
  if (thick < 1.0 && tp > 0.0 && u > 0.0 && u < 1.0) {
    entry = tp;
    vec2 at = vec2(u, 0.5);
    vec4 a = textureGrad(uSatT0, at, vec2(g.x, 0.0), vec2(g.y, 0.0));
    vec4 b = textureGrad(uSatT1, at, vec2(g.x, 0.0), vec2(g.y, 0.0));
    vec4 colour = textureGrad(uSatColour, at, vec2(g.x, 0.0), vec2(g.y, 0.0));
    float dust = textureGrad(uSatDust, at, vec2(g.x, 0.0), vec2(g.y, 0.0)).r;
    vec3 Pw = dW * tp;
    vec3 V = -dW, L = normalize(uSunPos - Pw);
    float nv = dot(uPole, V), nl = dot(uPole, L);
    float mu = max(abs(nv), 1e-3), mu0 = max(abs(nl), 1e-3);
    float az = atan(P.y, uR0 + P.x), pixelKm = tp * perPixel;
    float l1 = l1Weight(r, az, pixelKm);
    float inS1 = sectorWeight(r, wrapAngle(az - uSectorRel)) * scaleWeight(pixelKm);
    // Fine structure is filtered over the pixel's whole slanted footprint, down to grazing views (Stage 03D, SAT-01).
    float keep = (1.0 - uL1.x * (inS1 + l1)) * fineDensity(P.xy, tp * uPixel / max(abs(d.z), 1e-4));
    vec2 gd = vec2(r, r * az) / uL1.y;
    vec2 gp = vec2(dot(gd, vec2(${Math.sin(WAKE_CANT).toFixed(4)}, ${(-Math.cos(WAKE_CANT)).toFixed(4)})) / 1.15, dot(gd, vec2(${Math.cos(WAKE_CANT).toFixed(4)}, ${Math.sin(WAKE_CANT).toFixed(4)})) / 0.62);
    float grain = (grainNoise(gp * 0.9) - 0.5) + 0.6 * (grainNoise(gp * 2.1 + 17.0) - 0.5);
    float inside = min(1.0, (uForce.w > 0.5 ? 0.0 : clusterW(r, az)) + sectorWeight(r, wrapAngle(az - uSectorRel)));
    float surrogate = 1.0 + (uL1.x > 0.0 ? 0.55 : 0.0) * grain * scaleWeight(pixelKm) * upperW(pixelKm) * (1.0 - inside);
    float Tv = exp(keep * satLogT(a, b, 1.0 / mu)), Ts = exp(keep * satLogT(a, b, 1.0 / mu0));
    float Tp = exp(keep * satLogT(a, b, 1.0 / mu + 1.0 / mu0));
    // Individually drawn particles take their share of the view extinction; the haze keeps the rest.
    float rs = resolvedShare(tp);
    float Tvh = exp(log(max(Tv, 1e-12)) * (1.0 - rs));
    float sat = 1.0 - exp(satLogT(a, b, 0.45));
    vec3 light = layerLight(colour.rgb, colour.a, dust, mu, mu0, nv * nl > 0.0, Tv, Ts, Tp, dot(L, V), sat);
    light *= (1.0 - Tvh) / max(1.0 - Tv, 1e-6);
    light *= globeShade(Pw, L) * uSunColor * surrogate;
    thin = vec4(light, Tvh);
  }
  vec4 slab = vec4(0.0, 0.0, 0.0, 1.0);
  if (thick > 0.0) {
    float t0, t1;
    if (abs(d.z) < 1e-9) { t0 = abs(c.z) <= h ? 0.0 : 1e9; t1 = abs(c.z) <= h ? 1e9 : -1.0; }
    else { float ta = (h - c.z) / d.z, tb = (-h - c.z) / d.z; t0 = max(min(ta, tb), 0.0); t1 = max(ta, tb); }
    if (t1 > t0) {
      float ell = uH / max(uTau0, 0.02);
      float tEnd = min(t1, t0 + 60.0 * ell);
      slab = hazeMarch(c, d, t0, tEnd, 36, true);
      entry = entry < 0.0 ? t0 : min(entry, t0);
      if (t1 > tEnd && slab.a > 1e-4) {
        // Beyond the march the ray stays in the layer: close it with the last source, as a deep layer.
        vec4 tail = hazeMarch(c, d, tEnd, tEnd + ell * 3.0, 4, false);
        slab.rgb += slab.a * tail.rgb / max(1.0 - tail.a, 1e-4);
        slab.a = 0.0;
      }
    }
  }
  vec4 o = mix(thin, slab, thick);
  if (o.a > 0.99999 || entry < 0.0) discard;
  // Depth of where the ray meets the layer, so Saturn's globe hides the rings behind it.
  float w = max(entry * dot(dW, uCamRot * vec3(0.0, 0.0, -1.0)), 1e-9);
  gl_FragDepth = log2(1.0 + w) * logDepthBufFC * 0.5;
  if (uDebug > 0.5) { gl_FragColor = vec4(o.a, thick, resolvedShare(entry), 1.0); return; }
  float cover = 1.0 - o.a;
  gl_FragColor = vec4(o.rgb / max(cover, 1e-6), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * cover, cover);
}`;

// ---------------------------------------------------------------------------------------------------------------------
// L1: the S1 swarms in a cluster of A-ring cells around the corridor (partition-of-unity weights between cells), handing
// over to finer structure once they are large on screen, and attenuated by the layer when the camera is inside it.

export const swarmVertex = NEAR + /* glsl */`
#include <common>
#include <logdepthbuf_pars_vertex>
uniform sampler2D uLanes;      // row per cell: per lane, phase within one slot and identity of slot 0
uniform vec4 uCellLane[4];     // inner radius, lane width (km), lanes, slots per lane
uniform vec4 uCellSlot[4];     // slot angle (rad), particles around a lane, area per swarm (km^2), window start azimuth
uniform int uPerCell;
uniform float uContent;
uniform float uSwarmLight;
uniform float uTone;
varying vec2 vQ;
varying float vPeak;
varying vec3 vColour;
varying vec2 vSun;
varying vec3 vDetail;
uint state;
float draw() {
  state = state * 747796405u + 2891336453u;
  uint word = ((state >> ((state >> 28) + 4u)) ^ state) * 277803737u;
  return float(((word >> 22) ^ word) >> 8) / 16777216.0;
}
float gauss() { return sqrt(-2.0 * log(1.0 - 0.9999 * draw())) * cos(6.2831853 * draw()); }
void main() {
  int cellIndex = gl_InstanceID / uPerCell, rest = gl_InstanceID - cellIndex * uPerCell;
  vec4 lg = uCellLane[cellIndex], sl = uCellSlot[cellIndex];
  int slots = int(lg.w);
  int lane = rest / slots, slot = rest - lane * slots;
  if (lane >= int(lg.z)) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec2 ld = texelFetch(uLanes, ivec2(lane, cellIndex), 0).xy;
  float u = float(slot) + ld.x;
  uint id = uint(mod(ld.y + float(slot), sl.y));
  state = id * 2654435761u + uint(lane) * 2246822519u + uint(cellIndex) * 3266489917u + 1013904223u; draw(); draw();
  float radial = draw(), along = draw(), sized = gauss(), tone = draw(), height = gauss(), stretch = draw();
  float r = lg.x + (float(lane) + radial) * lg.y;
  float azSlot = sl.w + u * sl.x, az = sl.w + (u + along - 0.5) * sl.x;
  float size = uL1.y * exp(0.38 * sized - 0.072);
  vec3 radialL = vec3(cos(az), sin(az), 0.0), aheadL = vec3(-sin(az), cos(az), 0.0);
  vec3 local = vec3(r * cos(az) - uR0, r * sin(az), 0.12 * size * height);
  vec3 rel = local - uCamL;
  vec3 world = uAnchor + uBasis * local;
  float far = length(rel), pixel = far * perPixel;
  float w = (uForce.w > 0.5 ? 0.0 : cellW(uCells[cellIndex], uCellRamp[cellIndex], r, azSlot)) * scaleWeight(pixel) * upperW(pixel);
  float tauN = -satLogT(textureLod(uSatT0, vec2(satU(r), 0.5), 0.0), textureLod(uSatT1, vec2(satU(r), 0.5), 0.0), 1.0);
  float content = uContent * uL1.x * w * tauN * sl.z * exp(2.0 * 0.38 * sized - 2.0 * 0.38 * 0.38);
  if (content < 1e-4 * sl.z) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec3 a1 = uBasis * normalize(-cos(${WAKE_CANT.toFixed(4)}) * aheadL + sin(${WAKE_CANT.toFixed(4)}) * radialL);
  vec3 n = uPole, a2 = cross(n, a1);
  float l1 = size * (0.95 + 0.4 * stretch), l2 = size * 0.62, hh = size * 0.12;
  vec3 V = -world / length(world), L = normalize(uSunPos - world);
  vec3 e1 = normalize(abs(dot(V, n)) < 0.999 ? cross(V, n) : cross(V, a1)), e2 = cross(V, e1);
  float p11 = dot(e1, a1), p12 = dot(e1, a2), p13 = dot(e1, n), p21 = dot(e2, a1), p22 = dot(e2, a2), p23 = dot(e2, n);
  float blur = 0.5 * pixel;
  float c11 = l1 * l1 * p11 * p11 + l2 * l2 * p12 * p12 + hh * hh * p13 * p13 + blur * blur;
  float c22 = l1 * l1 * p21 * p21 + l2 * l2 * p22 * p22 + hh * hh * p23 * p23 + blur * blur;
  float c12 = l1 * l1 * p11 * p21 + l2 * l2 * p12 * p22 + hh * hh * p13 * p23;
  float mid = 0.5 * (c11 + c22), dev = sqrt(max(0.25 * (c11 - c22) * (c11 - c22) + c12 * c12, 0.0));
  float k1 = mid + dev, k2 = max(mid - dev, 1e-6);
  float angle = 0.5 * atan(2.0 * c12, c11 - c22);
  vec3 v1 = cos(angle) * e1 + sin(angle) * e2, v2 = -sin(angle) * e1 + cos(angle) * e2;
  vPeak = content / (6.2831853 * sqrt(k1 * k2));
  float nv = dot(n, V), nl = dot(n, L), mu = max(abs(nv), 1e-3), mu0 = max(abs(nl), 1e-3);
  vec2 at = vec2(satU(r), 0.5);
  vec4 ta = textureLod(uSatT0, at, 0.0), tb = textureLod(uSatT1, at, 0.0);
  float keep = 1.0 - uL1.x * w;
  float behind = height * nv < 0.0 ? exp(keep * satLogT(ta, tb, 1.0 / mu)) : 1.0;
  // Seen from inside or just above the layer, the layer between camera and swarm (beyond the swarm's own half) hides it.
  float dz = local.z - uCamL.z;
  float lin = 0.0;
  if (abs(dz) > 1e-9) {
    float sa = (0.5 * uH - uCamL.z) / dz, sb = (-0.5 * uH - uCamL.z) / dz;
    lin = max(0.0, min(max(sa, sb), 1.0) - max(min(sa, sb), 0.0)) * far;
  } else if (abs(uCamL.z) <= 0.5 * uH) lin = far;
  float own = 0.5 * uH / max(abs(rel.z) / far, 1e-3);
  float front = exp(-tauN / uH * max(0.0, lin - own));
  float Tv = exp(satLogT(ta, tb, 1.0 / mu)), Ts = exp(satLogT(ta, tb, 1.0 / mu0)), Tp = exp(satLogT(ta, tb, 1.0 / mu + 1.0 / mu0));
  vec4 colour = textureLod(uSatColour, at, 0.0);
  float dust = textureLod(uSatDust, at, 0.0).r;
  float sat = 1.0 - exp(satLogT(ta, tb, 0.45));
  vec3 light = layerLight(colour.rgb, colour.a, dust, mu, mu0, nv * nl > 0.0, Tv, Ts, Tp, dot(L, V), sat) / max(1.0 - Tv, 1e-4);
  vColour = (1.0 + (uSwarmLight - 1.0) * w) * light * (1.0 + 2.0 * uTone * (tone - 0.5)) * behind * globeShade(world, L) * uSunColor;
  vPeak *= behind * front;
  vec2 s = vec2(dot(L, v1), dot(L, v2));
  vSun = length(s) > 1e-4 ? normalize(s) * min(1.0, length(s) * 1.6) : vec2(0.0);
  vQ = position.xy * 3.0;
  vDetail = vec3(draw() * 61.0, draw() * 47.0, smoothstep(10.0, 40.0, sqrt(k2) / pixel));
  gl_Position = projectionMatrix * viewMatrix * vec4(world + (v1 * sqrt(k1) * position.x + v2 * sqrt(k2) * position.y) * 3.0, 1.0);
  #include <logdepthbuf_vertex>
}`;

// ---------------------------------------------------------------------------------------------------------------------
// L2: each particle as a ray-cast triaxial ellipsoid on a camera-facing quad, with true depth.

export const particleVertex = NEAR + /* glsl */`
varying vec3 vCen;        // centre relative to the camera (local km)
varying vec3 vRay;        // quad point relative to the camera (local km)
varying vec3 vR0; varying vec3 vR1; varying vec3 vR2;   // body -> local rotation
varying vec3 vAxes;
varying vec4 vLight;
varying vec3 vTint;
varying vec4 vFog;
varying vec3 vMisc;       // coverage weight, pixel size in body units, relief amount
varying vec2 vSeed;
void main() {
  Particle P = particleAt(gl_InstanceID);
  if (P.exists < 0.5 || P.w <= 0.0 || P.dist < uBinC[int(P.bin)].x) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec3 rel = P.p - uCamL;
  // Behind the camera: nothing to draw.
  if (dot(rel, uFwdL) < -P.bound) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float maxAx = max(P.axes.x, max(P.axes.y, P.axes.z)), minAx = min(P.axes.x, min(P.axes.y, P.axes.z));
  float pix = uPixel * P.dist;
  float bound = maxAx * 1.04 + 2.0 * pix;
  vec3 V = -rel / P.dist;
  vec3 right = normalize(cross(abs(V.z) < 0.99 ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0), V)), up = cross(V, right);
  // Push the quad toward the camera by the bound so its plane is never behind the ellipsoid's front surface.
  vec3 corner = rel + V * bound + (right * position.x + up * position.y) * bound * (P.dist + bound) / P.dist;
  vCen = rel; vRay = corner;
  vR0 = P.rot[0]; vR1 = P.rot[1]; vR2 = P.rot[2];
  vAxes = P.axes;
  vec4 light; vec3 tint;
  particleLight(P, light, tint);
  vLight = light; vTint = tint;
  vFog = hazeMarch(uCamL, rel / P.dist, 0.0, P.dist, 6, false);
  vMisc = vec3(P.w, pix / minAx, smoothstep(6.0, 30.0, minAx / pix));
  vSeed = P.seed;
  gl_Position = projectionMatrix * viewMatrix * vec4(uBasis * corner, 1.0);
}`;

export const particleFragment = NEAR + /* glsl */`
uniform float logDepthBufFC;
varying vec3 vCen; varying vec3 vRay;
varying vec3 vR0; varying vec3 vR1; varying vec3 vR2;
varying vec3 vAxes; varying vec4 vLight; varying vec3 vTint; varying vec4 vFog; varying vec3 vMisc; varying vec2 vSeed;
void main() {
  mat3 R = mat3(vR0, vR1, vR2);
  vec3 dir = normalize(vRay);
  // Ray from the camera in the particle's body frame, scaled to a unit sphere.
  vec3 o = (transpose(R) * (-vCen)) / vAxes, db = (transpose(R) * dir) / vAxes;
  float dl = length(db);
  vec3 dn = db / dl;
  float bproj = dot(o, dn), c = dot(o, o) - 1.0;
  float closest = sqrt(max(dot(o, o) - bproj * bproj, 0.0));
  // Coverage of the particle's disc blurred by about a pixel (vMisc.y: pixel size in body units). Below a few pixels the blur
  // spreads the same projected area over more pixels, so a particle's total opacity is kept as it shrinks.
  float soft = max(vMisc.y, 1e-4);
  // Normalised by the integral of the blurred disc (fitted, within 0.5% for soft up to 4), so coverage sums to the disc's area.
  float sc = min(soft, 4.0);
  float area = 1.00499 + sc * (-0.0388 + sc * (0.26426 + sc * (-0.03125 + sc * 0.00228)));
  float cover = (1.0 - smoothstep(1.0 - soft, 1.0 + soft, closest)) / area * vMisc.x;
  if (cover <= 0.002) discard;
  float disc = bproj * bproj - c;
  float tb = disc > 0.0 ? (-bproj - sqrt(disc)) : -bproj;
  vec3 sb = o + dn * tb;
  sb = sb / max(length(sb), 1e-6) * min(length(sb), 1.0);
  if (length(sb) < 0.999) sb = normalize(sb);
  vec3 nb = normalize(sb / vAxes);
  nb = bumped(shapeNormal(nb, sb, vSeed, smoothstep(1.5, 5.0, 1.0 / soft)), sb, vSeed, vMisc.z);
  vec3 n = normalize(R * nb);
  vec3 col = particleColour(n, vLight, vTint, vFog);
  vec3 hitL = R * (sb * vAxes) + vCen;
  float w = max(dot(hitL, uFwdL), 1e-9);
  // Only well-covered pixels occlude: a soft edge written into depth would hide particles drawn after it behind a halo.
  gl_FragDepth = cover > 0.5 ? log2(1.0 + w) * logDepthBufFC * 0.5 : 1.0;
  if (uDebug > 0.5) { gl_FragColor = vec4(cover, vMisc.x, 0.0, cover); return; }
  gl_FragColor = vec4(col * cover, cover);
}`;

// ---------------------------------------------------------------------------------------------------------------------
// L3: the nearest particles as irregular meshes. At the hand-over distance the irregularity is zero and the mesh is the
// same ellipsoid as the L2 impostor (same normals, same relief), so the swap is not visible; it grows as the camera nears.

export const meshVertex = NEAR + /* glsl */`
#include <common>
#include <logdepthbuf_pars_vertex>
varying vec3 vN;          // body-frame normal and unit-sphere point for relief
varying vec3 vSb;
varying vec3 vR0; varying vec3 vR1; varying vec3 vR2;
varying vec4 vLight; varying vec3 vTint; varying vec4 vFog; varying vec2 vSeed; varying float vRelief; varying float vShape;
void main() {
  Particle P = particleAt(gl_InstanceID);
  float D3 = P.exists > 0.5 ? uBinC[int(P.bin)].x : 0.0;
  if (P.exists < 0.5 || P.dist >= D3 || P.w <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec3 rel = P.p - uCamL;
  float m = smoothstep(D3, 0.55 * D3, P.dist);
  vec3 s = normalize(position);
  // Displaced surface and its normal from two neighbouring points.
  vec3 t1 = normalize(cross(s, abs(s.z) < 0.9 ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0))), t2 = cross(s, t1);
  float e = 0.02;
  vec3 sa = normalize(s + e * t1), sc = normalize(s + e * t2);
  vec3 p0 = s * (1.0 + m * irregular(s, P.seed)) * P.axes;
  vec3 pa = sa * (1.0 + m * irregular(sa, P.seed)) * P.axes;
  vec3 pc = sc * (1.0 + m * irregular(sc, P.seed)) * P.axes;
  vec3 nb = normalize(cross(pa - p0, pc - p0));
  if (dot(nb, s) < 0.0) nb = -nb;
  vN = nb; vSb = s;
  vR0 = P.rot[0]; vR1 = P.rot[1]; vR2 = P.rot[2];
  vec4 light; vec3 tint;
  particleLight(P, light, tint);
  vLight = light; vTint = tint;
  vec3 pl = rel + P.rot * p0;
  vFog = hazeMarch(uCamL, normalize(pl), 0.0, length(pl), 6, false);
  vSeed = P.seed;
  float minAx = min(P.axes.x, min(P.axes.y, P.axes.z));
  vRelief = smoothstep(6.0, 30.0, minAx / (uPixel * P.dist));
  vShape = 1.0 - m;
  gl_Position = projectionMatrix * viewMatrix * vec4(uBasis * pl, 1.0);
  #include <logdepthbuf_vertex>
}`;

export const meshFragment = NEAR + /* glsl */`
#include <logdepthbuf_pars_fragment>
varying vec3 vN; varying vec3 vSb;
varying vec3 vR0; varying vec3 vR1; varying vec3 vR2;
varying vec4 vLight; varying vec3 vTint; varying vec4 vFog; varying vec2 vSeed; varying float vRelief; varying float vShape;
void main() {
  #include <logdepthbuf_fragment>
  mat3 R = mat3(vR0, vR1, vR2);
  vec3 sb = normalize(vSb);
  vec3 nb = bumped(shapeNormal(normalize(vN), sb, vSeed, vShape), sb, vSeed, vRelief);
  vec3 n = normalize(R * nb);
  vec3 col = particleColour(n, vLight, vTint, vFog);
  if (uDebug > 0.5) { gl_FragColor = vec4(0.0, 1.0, 0.0, 1.0); return; }
  gl_FragColor = vec4(col, 1.0);
}`;

// ---------------------------------------------------------------------------------------------------------------------
// Clearance probe: every particle near the camera writes (distance to camera - its bound) into one pixel with MIN blending.

export const probeVertex = NEAR + /* glsl */`
varying float vClear;
void main() {
  Particle P = particleAt(gl_InstanceID);
  gl_PointSize = 1.0;
  if (P.exists < 0.5) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vClear = 1e9; return; }
  vClear = (P.dist - P.bound) * 1000.0;
  gl_Position = vec4(0.0, 0.0, 0.0, 1.0);
}`;

export const probeFragment = /* glsl */`
varying float vClear;
void main() { gl_FragColor = vec4(vClear, 0.0, 0.0, 1.0); }`;
