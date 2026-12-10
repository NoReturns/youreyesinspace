#include <logdepthbuf_pars_fragment>

uniform float uSeed;
uniform vec3 uAmbient;   // noise clock: x = t, y = t - period, z = wrap blend (AnimationClock)
uniform float uTemperature;
uniform float uIntensity;
uniform vec3 uDrift;
uniform float uMotionStrength;
uniform float uColorWarmth;
#if defined(BETELGEUSE_CONVECTION) || defined(WOH_G64_CONVECTION)
uniform vec3 uConvectionPhase;
#endif

varying vec3 vObjPos;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;

#if !defined(BETELGEUSE_CONVECTION) && !defined(WOH_G64_CONVECTION)
// Granulation (x, y, z) and sunspot (w) noise at noise time t.
vec4 photosphereNoise(vec3 p, float t, vec3 drift) {
  return vec4(
    fbm(p * 12.0 + uSeed + vec3(t, -t * 0.7, t * 0.3) + drift, 4),
    fbm(p * 45.0 - uSeed + vec3(-t * 1.3, t, t * 0.5) - drift * 1.3, 3),
    snoise(p * 140.0 + vec3(t * 2.0) + drift * 2.0),
    fbm(p * 5.0 + uSeed * 3.0 + vec3(t * 0.15) + drift * 0.15, 3));
}
#endif

void main() {
  #include <logdepthbuf_fragment>

  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vWorldNormal);
  vec3 V = normalize(-vWorldPos);
  float NdotV = max(dot(N, V), 0.0);

  float cells;
  float gran;
#if defined(BETELGEUSE_CONVECTION) || defined(WOH_G64_CONVECTION)
#ifdef WOH_G64_CONVECTION
  // Large, slowly morphing cells. An anchored warp roughens their boundaries.
  vec3 warp = vec3(
    snoise(p * 3.6 + vec3(uSeed * 0.11, 2.3, 7.1)),
    snoise(p * 3.6 + vec3(5.7, uSeed * 0.09, 1.4)),
    snoise(p * 3.6 + vec3(8.2, 3.8, uSeed * 0.07)));
  vec3 q = normalize(p + 0.16 * warp);
  float broadA = snoise(q * 1.25 + vec3(uSeed * 0.13, 4.1, 9.7));
  float broadB = snoise(q * 1.25 + vec3(7.3, uSeed * 0.17, 15.1));
  float convection = broadA * uConvectionPhase.x + broadB * uConvectionPhase.y;
  float boundary = snoise(p * 6.8 + vec3(uConvectionPhase.xy * 0.24, uConvectionPhase.z * 0.3));
  float lanes = 1.0 - smoothstep(0.04, 0.26, abs(convection + boundary * 0.18));
  float fine = snoise(p * 8.0 + vec3(uConvectionPhase.xy * 0.35, uConvectionPhase.z * 0.3));
  float micro = snoise(p * 24.0 + uSeed * 0.31);
  cells = 0.5 + 0.5 * convection;
  gran = clamp(0.78 + 0.50 * convection - 0.25 * lanes + 0.09 * fine + 0.025 * micro, 0.25, 1.35);
#else
  // Two anchored, large-scale fields morph into one another; boundaries reshape
  // without dragging the entire photosphere across the sphere.
  float broadA = snoise(p * 2.4 + vec3(uSeed * 0.13, 4.1, 9.7));
  float broadB = snoise(p * 2.4 + vec3(7.3, uSeed * 0.17, 15.1));
  float convection = broadA * uConvectionPhase.x + broadB * uConvectionPhase.y;
  float lanes = 1.0 - smoothstep(0.06, 0.24, abs(convection));
  float fine = snoise(p * 12.0 + vec3(uConvectionPhase.xy * 0.65, uConvectionPhase.z * 0.4));
  float micro = snoise(p * 36.0 + uSeed * 0.31);
  cells = 0.5 + 0.5 * convection;
  gran = clamp(0.83 + 0.32 * convection - 0.19 * lanes + 0.08 * fine + 0.025 * micro, 0.34, 1.2);
#endif
#else
  // Granulation: multi-scale animated noise
  vec3 drift = uDrift * uMotionStrength;
  vec4 field = photosphereNoise(p, uAmbient.x, drift);
  if (uAmbient.z > 0.0) {
    vec4 next = photosphereNoise(p, uAmbient.y, drift);
    field = vec4(ambientBlend(field.x, next.x, uAmbient.z), ambientBlend(field.y, next.y, uAmbient.z),
      ambientBlend(field.z, next.z, uAmbient.z), ambientBlend(field.w, next.w, uAmbient.z));
  }
  float g1 = field.x;
  float g2 = field.y;
  float g3 = field.z;
  // Granulation cells: bright centres, dark inter-granular lanes
  cells = 1.0 - abs(g2) * 1.6;
  gran = 0.62 + 0.30 * g1 + 0.28 * cells + 0.06 * g3;
  gran = clamp(gran, 0.3, 1.25);

  // Sunspots: dark umbra + penumbra that slowly drift
  float spotField = field.w * 0.5 + 0.5;
  float spots = smoothstep(0.74, 0.86, spotField);
  float penumbra = smoothstep(0.66, 0.76, spotField) - spots;
  gran *= 1.0 - spots * 0.88;
  gran *= 1.0 - penumbra * 0.45;
#endif

  // Limb darkening
  float limb = 0.3 + 0.7 * pow(NdotV, 0.55);

  // Photosphere colour: blackbody with boosted saturation so it survives tone mapping
  // (G2V → warm yellow-white, M dwarfs → deep orange, A/B stars → blue-white)
  vec3 bb = blackbody(uTemperature);
  vec3 base = pow(bb, vec3(3.0));
  vec3 hot = mix(base, bb, 0.6);
  vec3 color = mix(base * 0.35, hot, gran) * limb;
  // bright faculae near the limb
  float faculae = smoothstep(0.55, 0.9, cells) * (1.0 - NdotV) * 0.5;
  color += hot * faculae;

  // Saturation boost: ACES + bloom pull bright surfaces toward white, so push hue back
  float lum = dot(color, vec3(0.299, 0.587, 0.114));
  color = max(mix(vec3(lum), color, 1.6), 0.0);
  color *= vec3(1.0, 1.0 - 0.6 * uColorWarmth, 1.0 - 0.7 * uColorWarmth);
#ifdef BETELGEUSE_CONVECTION
  color *= vec3(1.0, 0.72, 0.52);
#endif
#ifdef WOH_G64_CONVECTION
  // Cooler cell interiors and hotter edges change hue with the convection field.
  float warmth = smoothstep(-0.65, 0.65, convection + fine * 0.12);
  color *= mix(vec3(1.0, 0.43, 0.24), vec3(1.0, 0.78, 0.49), warmth);
#endif

  // Hotter photospheres are brighter per unit area (kept mild: tone mapping would clip anyway)
  color *= uIntensity * mix(0.85, 1.45, smoothstep(3000.0, 12000.0, uTemperature));

  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
