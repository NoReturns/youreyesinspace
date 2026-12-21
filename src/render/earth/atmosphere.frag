#include <logdepthbuf_pars_fragment>

uniform vec3 uSunPos;
uniform float uSunRadius;
uniform vec3 uSunColor;
uniform vec3 uBodyPos;
uniform float uOuterRadius;
uniform vec4 uOccluders[4];
uniform float uInside;
uniform float uAlpha;

varying vec3 vWorldPos;

void main() {
  #include <logdepthbuf_fragment>

  vec3 rd = normalize(vWorldPos);
  vec3 o = roundOut(-uBodyPos);
  vec3 d = roundOut(rd);
  float len = length(d);
  d /= len;
  // Closest approach to the centre. This keeps its precision far from the planet.
  float mid = -dot(o, d);
  float low = length(o + d * mid);
  if (low >= uOuterRadius) discard;
  float halfOuter = sqrt(uOuterRadius * uOuterRadius - low * low);
  float t0 = max(mid - halfOuter, 0.0);
  float t1 = mid + halfOuter;
  if (t1 <= 0.0) discard;
  bool ground = low < uEquator && mid > 0.0;
  if (ground) t1 = max(mid - sqrt(uEquator * uEquator - low * low), t0);

  #if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
  if (uInside > 0.5) {
    float viewDepth = (t0 + t1) * 0.5 / len * (vFragDepth - 1.0) / length(vWorldPos);
    gl_FragDepth = log2(1.0 + viewDepth) * logDepthBufFC * 0.5;
  }
  #endif

  vec3 L = normalize(uSunPos - uBodyPos);
  vec3 Lr = normalize(roundOut(L));
  float cosView = dot(rd, L);
  float phaseAir = 0.1875 * (1.0 + cosView * cosView);
  float g = 0.72;
  float phaseHaze = 0.25 * (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * cosView, 1.5);
  float sunAng = uSunRadius / max(length(uSunPos - uBodyPos), 1.0);

  // Samples gather where the air is dense: at the ground, or at the lowest point of a ray through the limb.
  // A ray that ends on the ground is shorter and smoother, so it needs fewer.
  const int STEPS = 14;
  float count = ground ? 7.0 : float(STEPS);
  float dense = clamp(ground ? t1 : mid, t0, t1);
  float before = dense - t0;
  float after = t1 - dense;
  float share = before / max(before + after, 1e-3);
  vec3 light = vec3(0.0);
  vec3 through = vec3(1.0);
  for (int i = 0; i < STEPS; i++) {
    if (float(i) >= count) break;
    float u = (float(i) + 0.5) / count;
    float t, dt;
    if (u < share) {
      float s = 1.0 - u / share;
      t = dense - before * s * s;
      dt = 2.0 * before * s / (share * count);
    } else {
      float s = (u - share) / max(1.0 - share, 1e-4);
      t = dense + after * s * s;
      dt = 2.0 * after * s / ((1.0 - share) * count);
    }
    vec3 q = o + d * t;
    float r = length(q);
    float h = max(r - uEquator, 0.0);
    float mu = dot(q, Lr) / r;
    float air = exp(-h / AIR_H);
    float haze = exp(-h / HAZE_H);
    vec3 sun = sunThrough(h, mu);
    // Light scattered more than once fills the twilight with blue.
    vec3 again = vec3(0.040, 0.062, 0.085) * smoothstep(-0.14, 0.30, mu);
    vec3 scatter = AIR * air * (phaseAir * sun + again) + HAZE * haze * (phaseHaze * sun + again);
    vec3 loss = exp(-(AIR * air + HAZE * 1.1 * haze) * dt);
    light += through * scatter * dt * sqrt(loss);
    through *= loss;
  }
  // An eclipse shadow is far wider than the air is deep: one test where the air is densest.
  for (int k = 0; k < 4; k++) {
    if (uOccluders[k].w <= 0.0) continue;
    light *= sphereShadow(rd * (dense / len), L, uOccluders[k].xyz, uOccluders[k].w, sunAng);
  }
  light *= uSunColor;

  // Air adds its own light and dims what is behind it (premultiplied blending).
  float veil = 1.0 - dot(through, vec3(0.25, 0.60, 0.15));
  gl_FragColor = vec4(light * uAlpha, veil);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
