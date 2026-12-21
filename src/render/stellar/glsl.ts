/**
 * REACH-V18-STELLAR-PHOTOSPHERE-S1 shaders. Composed after the shared common.glsl chunk (snoise, blackbody).
 *
 * Everything is evaluated in the star's body frame on the unit sphere, so the surface stays attached to the star
 * through camera motion and is identical in every panorama slice. No term is camera-facing.
 *
 * Structure, from large to small:
 *  - regions: slowly re-shaping brighter and dimmer areas (supergranulation and plage scale), plus fixed active regions;
 *  - plasma: a domain-warped field of thin bright filaments over darker mottling, carried along a smooth flow field by
 *    two staggered advection phases (see PhotosphereClock);
 *  - granulation: a fine network of dark lanes that boils in place and fades in only when it can be resolved.
 * Each octave is weighted by its on-screen footprint, so detail appears with approach instead of aliasing at distance.
 */

export const PHOTOSPHERE_FRAG = /* glsl */ `
#include <logdepthbuf_pars_fragment>
// S2: ACTIVE_COUNT (default 3, as S1), STARSPOTS (dark cores in active regions), RADIATIVE (soft plasma, no ridges or
// pools). With none defined the program is the S1 program.
#ifndef ACTIVE_COUNT
#define ACTIVE_COUNT 3
#endif

uniform float uTemperature;   // K
uniform vec3 uLimb;           // u1, u2, limb cooling
uniform vec4 uFlow;           // displacement A, displacement B, weight A, weight B
uniform vec3 uSeedA;
uniform vec3 uSeedB;
uniform vec3 uVelocityOffset;
uniform vec4 uMorph;          // cos/sin region morph, cos/sin granule morph
uniform vec4 uScales;         // filament, granulation, turbulence, region frequency
uniform vec4 uContrast;       // filament, granulation, region contrast, activity
uniform vec4 uTone;           // temperature response, emission, saturation, detail bias
uniform vec4 uActive[ACTIVE_COUNT]; // body-frame direction, strength
#ifdef STARSPOTS
uniform float uSpot[ACTIVE_COUNT]; // umbra depth per region
uniform float uSpotSize;      // spot radius, fraction of the region radius
#endif
uniform float uActiveSize;    // angular radius, radians
uniform float uWarp;          // domain-warp strength

varying vec3 vObjPos;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;

// Mean of the filament term; the phase blend preserves variance about it.
#ifdef RADIATIVE
const float FILAMENT_MEAN = 0.5;
#else
const float FILAMENT_MEAN = 0.24;
#endif

float footprint;

/** 1 while a noise of this frequency is well resolved, falling to 0 before it would alias. */
float resolved(float frequency) {
  return 1.0 - smoothstep(0.16, 0.40, frequency * footprint);
}

vec3 velocity(vec3 p) {
  vec3 q = p * uScales.z + uVelocityOffset;
  vec3 v = vec3(snoise(q), snoise(q + vec3(31.4, 7.7, 3.1)), snoise(q + vec3(5.3, 47.2, 19.9)));
  return v - dot(v, p) * p;
}

/** Filaments (x) and mottling (y) of one advection phase. */
vec2 plasma(vec3 p, vec3 seed, float act) {
  vec3 q = p * uScales.x + seed;
  vec3 qw = q * 0.43;
  vec3 w = vec3(snoise(qw + vec3(3.1, 0.0, 0.0)), snoise(qw + vec3(0.0, 17.7, 0.0)), snoise(qw + vec3(0.0, 0.0, 29.3)));
  vec3 r = q + w * uWarp * (1.0 + 0.45 * act);
#ifdef RADIATIVE
  // Soft, broad brightness variation with no ridges and no dark pools: a radiative surface.
  float s = 0.5 + 0.5 * snoise(r);
  float k2r = resolved(uScales.x * 2.1);
  if (k2r > 0.0) s += 0.30 * k2r * snoise(r * 2.1 + w * 0.5 + vec3(5.2, 1.3, 8.8));
  return vec2(s, -1.0);
#else
  float n1 = snoise(r);
  float f = pow(1.0 - abs(n1), 7.0);
  float k2 = resolved(uScales.x * 2.3);
  if (k2 > 0.0) f += 0.70 * k2 * pow(1.0 - abs(snoise(r * 2.3 + w * 0.7 + vec3(5.2, 1.3, 8.8))), 9.0);
  float k3 = resolved(uScales.x * 5.1);
  if (k3 > 0.0) f += 0.45 * k3 * pow(1.0 - abs(snoise(r * 5.1 + w * 1.3 + vec3(2.9, 7.4, 0.6))), 10.0);
  float mottle = snoise(q * 0.55 + w * 0.8 + vec3(9.0, 4.0, 1.0));
  return vec2(f, mottle);
#endif
}

void main() {
  #include <logdepthbuf_fragment>

  vec3 p = normalize(vObjPos);
  footprint = max(length(fwidth(p)), 1e-6) * uTone.w;
  vec3 N = normalize(vWorldNormal);
  vec3 V = normalize(-vWorldPos);
  float mu = clamp(dot(N, V), 0.0, 1.0);
  float activity = uContrast.w;

  // Fixed active regions, given ragged edges by a static anchored field.
  float edge = snoise(p * 7.0 + vec3(41.0, 13.0, 7.0));
  float act = 0.0;
#ifdef STARSPOTS
  float umbra = 0.0, penumbra = 0.0;
#endif
  for (int i = 0; i < ACTIVE_COUNT; i++) {
    float d = acos(clamp(dot(p, uActive[i].xyz), -1.0, 1.0)) / uActiveSize;
    act += uActive[i].w * (1.0 - smoothstep(0.35, 1.0, d + 0.25 * edge));
#ifdef STARSPOTS
    // A dark core and a lighter penumbra near the region's centre, with a ragged edge; fixed in the body frame.
    float ds = (d + 0.10 * edge) / uSpotSize;
    umbra = max(umbra, uSpot[i] * (1.0 - smoothstep(0.30, 0.55, ds)));
    penumbra = max(penumbra, uSpot[i] * (1.0 - smoothstep(0.55, 1.0, ds)));
#endif
  }
  act = clamp(act * activity, 0.0, 1.0);

  // Two staggered advection phases of the plasma field.
  vec3 v = velocity(p);
  vec2 a = plasma(normalize(p - v * uFlow.x), uSeedA, act);
  vec2 b = plasma(normalize(p - v * uFlow.y), uSeedB, act);
  float norm = inversesqrt(max(uFlow.z * uFlow.z + uFlow.w * uFlow.w, 1e-4));
  float filaments = ((a.x - FILAMENT_MEAN) * uFlow.z + (b.x - FILAMENT_MEAN) * uFlow.w) * norm;
  float mottle = (a.y * uFlow.z + b.y * uFlow.w) * norm;

  // Large-scale regions re-shape in place (variance-preserving morph of two anchored fields).
  vec3 g0 = p * uScales.w;
  float regions = snoise(g0 + vec3(2.0, 5.0, 7.0)) * uMorph.x + snoise(g0 + vec3(13.0, 3.0, 1.0)) * uMorph.y;

  // Fine granulation: a boiling network of dark lanes, present only where resolved.
  float lanes = 0.0;
  float kg = resolved(uScales.y);
  if (kg > 0.0) {
    vec3 g = p * uScales.y;
    float n = snoise(g + vec3(1.7, 9.2, 4.4)) * uMorph.z + snoise(g + vec3(8.1, 2.6, 6.3)) * uMorph.w;
    lanes = kg * pow(1.0 - abs(n), 9.0);
  }

  // Structure is foreshortened toward the limb; bright facular network stands out there instead.
  float fore = mix(0.45, 1.0, smoothstep(0.0, 0.55, mu));
  float structure = activity * fore * (1.0 + 0.9 * act);
  // Multiplicative layers: large regions set the level, darker plasma pools sit between them, and filaments are densest
  // and brightest where the region is bright.
  float level = 1.0 + structure * uContrast.z * 0.55 * regions;
  float pools = structure * uContrast.z * 0.60 * smoothstep(0.05, 0.85, mottle) * (0.8 - 0.4 * regions);
  float lift = structure * uContrast.x * filaments * (0.85 + 0.55 * regions);
  float I = level * (1.0 - pools) * (1.0 + lift) * (1.0 - activity * fore * uContrast.y * lanes)
    + act * (0.08 + 0.35 * (1.0 - mu));
  I = max(I, 0.42);
#ifdef STARSPOTS
  // Spots are foreshortened like the rest of the structure; a penumbra darkens by about a quarter, an umbra by about
  // two thirds. They are cooler as well: the hue below follows I.
  float spot = clamp(0.28 * penumbra + 0.42 * umbra, 0.0, 0.75) * mix(0.6, 1.0, fore);
  I *= 1.0 - spot;
#endif

  // Limb darkening (quadratic law) and cooling. Brighter material is drawn hotter (Stefan-Boltzmann, scaled by the
  // response), capped so the brightest filaments stay a warm colour instead of passing to white.
  float x = 1.0 - mu;
  float limb = max(1.0 - uLimb.x * x - uLimb.y * x * x, 0.0);
#ifndef HUE_COOL
#define HUE_COOL 0.72
#endif
#ifndef HUE_HOT
#define HUE_HOT 1.14
#endif
  float T = uTemperature * (1.0 - uLimb.z * x) * clamp(pow(I, 0.25 * uTone.x), HUE_COOL, HUE_HOT);

  // Hue from the blackbody colour of the local temperature (display-encoded approximation, linearised), luminance
  // normalised so brightness comes from I alone.
  vec3 hue = pow(blackbody(T), vec3(2.2));
  hue /= max(dot(hue, vec3(0.2126, 0.7152, 0.0722)), 1e-4);
  vec3 color = hue * I * limb * uTone.y;
  float lum = dot(color, vec3(0.2126, 0.7152, 0.0722));
  color = max(mix(vec3(lum), color, uTone.z), 0.0);

  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/**
 * Near-limb plasma fringe (illustrative). A shell a little larger than the star, ray-marched in the body frame: the
 * emission falls off with height above the photosphere, and the height of each fringe element varies with an anchored,
 * slowly re-shaping field, so the limb is ragged instead of a ring. Rays well inside the disc are discarded.
 */
export const LIMB_FRAG = /* glsl */ `
#include <logdepthbuf_pars_fragment>

uniform vec3 uCamObj;        // camera in shell units (shell radius 1)
uniform float uInner;        // star radius in shell units
uniform vec4 uPlasma;        // gain, mean height (stellar radii), lateral frequency, temperature
uniform vec4 uMorph;         // as the photosphere
uniform vec4 uTone;          // as the photosphere
uniform vec3 uLimb;

varying vec3 vObjPos;

void main() {
  #include <logdepthbuf_fragment>
  vec3 ro = uCamObj;
  vec3 rd = normalize(vObjPos - uCamObj);
  float tc = -dot(ro, rd);
  float b = length(ro + rd * tc);
  if (b < uInner * 0.90) discard;
  float halfChord = sqrt(max(1.0 - b * b, 0.0));
  float t0 = max(tc - halfChord, 0.0);
  float t1 = tc + halfChord;
  if (b < uInner) t1 = tc - sqrt(uInner * uInner - b * b);
  if (t1 <= t0) discard;

  const int STEPS = 6;
  float dt = (t1 - t0) / float(STEPS);
  float sum = 0.0;
  for (int i = 0; i < STEPS; i++) {
    vec3 x = ro + rd * (t0 + (float(i) + 0.5) * dt);
    float r = length(x);
    vec3 d = x / r;
    float alt = max(r - uInner, 0.0) / uInner;
    // Clumps (re-shaping) and fine elements (boiling): each sets how high the fringe reaches at that point of the limb,
    // so seen edge-on the limb breaks into short radial tongues of uneven height.
    vec3 q = d * uPlasma.z;
    float clump = 0.5 + 0.5 * (snoise(q + vec3(3.0, 8.0, 1.0)) * uMorph.z + snoise(q + vec3(9.0, 2.0, 6.0)) * uMorph.w);
    float fine = 0.5 + 0.5 * (snoise(q * 3.7 + vec3(1.0, 4.0, 7.0)) * uMorph.w - snoise(q * 3.7 + vec3(6.0, 5.0, 2.0)) * uMorph.z);
    float height = uPlasma.y * (0.3 + 1.5 * clump * clump) * (0.45 + 1.1 * fine * fine);
    sum += exp(-alt / height) * dt;
  }
  // Normalised so the fringe meets the darkened limb at about its own brightness.
  float edge = max(1.0 - uLimb.x - uLimb.y, 0.05);
  float e = uPlasma.x * edge * sum / (uInner * sqrt(2.0 * uPlasma.y)) ;
  vec3 hue = pow(blackbody(uPlasma.w), vec3(2.2));
  hue /= max(dot(hue, vec3(0.2126, 0.7152, 0.0722)), 1e-4);
  vec3 color = hue * e * uTone.y;
  float lum = dot(color, vec3(0.2126, 0.7152, 0.0722));
  color = max(mix(vec3(lum), color, uTone.z), 0.0);
  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/**
 * S2 candidate corona (STAR-02, STAR-03). Drawn on the production corona billboard (same geometry, placement, size and
 * distance-dependent intensity, all set by BodyView), in place of the production corona for the S2 stars only.
 *
 * - No angular coordinate: streamers are sampled on the body-frame unit direction of each billboard point, so there is no
 *   branch cut (the production atan seam), the pattern is attached to the star rather than to the screen, and every
 *   panorama slice (one shared camera) evaluates the same field.
 * - Brightness is a smooth sum of power laws in stellar radii, continuous at the limb: no ring, no detached band.
 * - Tint is the photosphere's own colour at the limb temperature (the white-light corona is scattered photospheric light),
 *   optionally whitened. Streamers morph on the presentation clock; nothing scrolls.
 */
export const CORONA_FRAG = /* glsl */ `
#include <logdepthbuf_pars_fragment>

uniform vec3 uColor;          // linear tint
uniform float uIntensity;     // production distance-dependent intensity (BodyView)
uniform float uCoreRadius;    // star radius as a fraction of the billboard half-size (BodyView)
uniform mat3 uToBody;         // billboard plane axes -> star body frame
uniform vec4 uMorph;          // cos/sin morph A, cos/sin morph B (presentation clock)
uniform vec4 uCorona;         // gain, streamer contrast, streamer frequency, falloff index

varying vec2 vUv;

void main() {
  #include <logdepthbuf_fragment>
  vec2 c = vUv * 2.0 - 1.0;
  float r = length(c);
  if (r > 1.0) discard;
  // Distance from the star's centre in stellar radii (>= 1 outside the disc).
  float s = max(r / max(uCoreRadius, 1e-4), 1.0);
  vec3 d = normalize(uToBody * vec3(c, 0.0) + vec3(1e-6, 0.0, 0.0));

  // Streamers: an angular field on the body-frame direction (radial rays), slowly varying with radius and re-shaping on
  // two incommensurate morphs. Only the outer corona carries them; the inner glow is smooth.
  vec3 q = d * uCorona.z;
  float a = snoise(q + vec3(4.1, 7.3, 1.9)) * uMorph.x + snoise(q + vec3(9.7, 2.2, 6.4)) * uMorph.y;
  float b = snoise(q * 2.3 + vec3(0.0, 0.0, s * 0.35) + vec3(3.3, 8.8, 5.5)) * uMorph.z
          + snoise(q * 2.3 + vec3(0.0, 0.0, s * 0.35) + vec3(7.1, 1.4, 2.6)) * uMorph.w;
  float field = 0.65 * a + 0.35 * b;
  float outer = smoothstep(1.05, 1.9, s);
  float streak = 1.0 + uCorona.y * outer * field;

  // Smooth power-law glow, continuous at the limb, fading at the billboard's edge.
  float glow = 0.55 * pow(s, -9.0) + 0.06 * pow(s, -uCorona.w) * streak;
  glow *= 1.0 - smoothstep(0.75, 1.0, r);

  vec3 col = uColor * glow * uIntensity * uCorona.x;
  gl_FragColor = vec4(max(col, 0.0), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;
