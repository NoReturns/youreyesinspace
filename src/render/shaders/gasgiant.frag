#include <logdepthbuf_pars_fragment>

uniform float uSeed;
uniform vec3 uAmbient;     // noise clock: x = t, y = t - period, z = wrap blend (AnimationClock)
uniform float uStormPhase; // storm drift, radians in [0, 2pi) (AnimationClock.cyclePhase)
uniform vec3 uBands[6];
uniform int uBandCount;
uniform float uBandFreq;
uniform float uTurbulence;
uniform vec4 uStorm;        // lat(rad), lon(rad), size, enabled
uniform vec3 uStormColor;
uniform vec3 uAtmColor;
uniform float uAtmDensity;
uniform sampler2D uCylindricalMap;
uniform float uUseCylindricalMap;
uniform float uFlattening;
uniform vec3 uIceGiant;      // enabled, paler pole, thin bright clouds

varying vec3 vObjPos;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;

vec3 bandColor(float k) {
  float n = float(uBandCount);
  float kk = mod(k, n);
  int i0 = int(floor(kk));
  int i1 = int(mod(floor(kk) + 1.0, n));
  float f = smoothstep(0.15, 0.85, fract(kk));
  vec3 c0 = uBands[0], c1 = uBands[0];
  for (int i = 0; i < 6; i++) {
    if (i == i0) c0 = uBands[i];
    if (i == i1) c1 = uBands[i];
  }
  return mix(c0, c1, f);
}

// Zonal warp (x) and swirl (y) noise for a latitude-scaled drift.
vec2 zonalFlow(vec3 p, float lat, float lon, float drift) {
  vec3 q = vec3(p.x, p.y * 4.0, p.z);
  return vec2(fbm(q * 1.5 + uSeed + vec3(drift, 0.0, 0.0), 4),
    fbm(vec3(lon * 2.0 + drift * 3.0, lat * 12.0, uSeed), 3));
}

float bandStreaks(float lat, float lon, float drift, float warp) {
  return snoise(vec3(lon * 2.0 + drift * 2.0, lat * 60.0 + warp * 6.0, uSeed * 3.0)) * 0.09
       + snoise(vec3(lon * 6.0 + drift * 4.0, lat * 180.0 + warp * 14.0, uSeed * 5.0)) * 0.03;
}

// Uranus and Neptune. Noise is sampled on the sphere, never by longitude, so it has no seam and no pinch at the poles.
vec3 iceGiant(vec3 p, float lat, float lon) {
  float t = uAmbient.x;
  vec3 q = vec3(p.x, p.y * 3.0, p.z) * 1.4 + uSeed;
  float wave = snoise(q + vec3(t * 0.3, 0.0, 0.0));
  if (uAmbient.z > 0.0) wave = ambientBlend(wave, snoise(q + vec3(uAmbient.y * 0.3, 0.0, 0.0)), uAmbient.z);
  float belt = 0.5 + 0.5 * sin(p.y * uBandFreq * 3.14159265 + wave * uTurbulence);
  vec3 color = mix(uBands[0], uBands[1], belt);
  color = mix(color, uBands[2], uIceGiant.y * smoothstep(0.62, 0.95, abs(p.y)));

  if (uStorm.w > 0.5) {
    float dLon = mod(lon - uStorm.y - uStormPhase + 3.14159265, 6.2831853) - 3.14159265;
    vec2 d = vec2(dLon * cos(uStorm.x) / 2.0, lat - uStorm.x) / uStorm.z;
    color = mix(color, uStormColor, 0.8 * smoothstep(1.25, 0.35, length(d) + wave * 0.06));
    // the bright cloud Voyager 2 saw along the spot's poleward edge
    float edge = exp(-pow((length(d) - 1.15) / 0.12, 2.0)) * smoothstep(0.55, 1.0, -d.y / max(length(d), 1e-3));
    color = mix(color, vec3(0.80, 0.88, 0.92), 0.45 * edge);
  }
  if (uIceGiant.z > 0.0) {
    // wisps drawn out along latitude
    float wisp = snoise(vec3(p.x * 2.0, p.y * 15.0, p.z * 2.0) + uSeed * 2.0);
    float patches = snoise(p * 2.1 + uSeed * 4.0);
    float belts = exp(-pow((abs(lat) - 0.56) / 0.16, 2.0));
    color = mix(color, vec3(0.80, 0.88, 0.92), uIceGiant.z * belts * smoothstep(0.2, 1.0, wisp) * smoothstep(0.1, 0.7, patches));
  }
  return color;
}

void main() {
  #include <logdepthbuf_fragment>

  vec3 p = normalize(vObjPos);
  float lat = asin(clamp(p.y, -1.0, 1.0));
  float lon = atan(p.z, p.x);

  vec3 albedo;
  if (uUseCylindricalMap > 0.5) {
    // PIA07782: north-up, 360-degree cylindrical map in planetocentric latitude.
    vec3 surface = normalize(vec3(p.x, p.y * (1.0 - uFlattening), p.z));
    float u = fract(atan(p.z, -p.x) / 6.2831853 + 1.0);
    float v = 0.5 + asin(clamp(surface.y, -1.0, 1.0)) / 3.14159265;
    albedo = texture2D(uCylindricalMap, vec2(u, v)).rgb;
  } else if (uIceGiant.x > 0.5) {
    albedo = iceGiant(p, lat, lon);
  } else {
  // Zonal flow: shear increases with latitude; time-animated drift
  float shear = 0.5 + cos(lat * 3.0);
  vec2 flow = zonalFlow(p, lat, lon, uAmbient.x * shear);
  if (uAmbient.z > 0.0) {
    vec2 next = zonalFlow(p, lat, lon, uAmbient.y * shear);
    flow = vec2(ambientBlend(flow.x, next.x, uAmbient.z), ambientBlend(flow.y, next.y, uAmbient.z));
  }
  float warp = flow.x * uTurbulence;
  float swirl = flow.y * uTurbulence * 0.35;

  float k = (p.y * 0.5 + 0.5) * uBandFreq + warp * 0.9 + swirl;
  albedo = bandColor(k);

  // Fine streaks stretched along longitude
  float streak = bandStreaks(lat, lon, uAmbient.x * shear, warp);
  if (uAmbient.z > 0.0) streak = ambientBlend(streak, bandStreaks(lat, lon, uAmbient.y * shear, warp), uAmbient.z);
  albedo *= 1.0 + streak;
  // Contrast & saturation so the palette doesn't wash out under tone mapping
  float lum = dot(albedo, vec3(0.299, 0.587, 0.114));
  albedo = mix(vec3(lum), albedo, 1.45);
  albedo = pow(max(albedo, 0.0), vec3(1.25));

  // Storm (Great Red Spot / Great Dark Spot)
  if (uStorm.w > 0.5) {
    float stormLon = uStorm.y + uStormPhase;
    float dLon = mod(lon - stormLon + 3.14159265, 6.2831853) - 3.14159265;
    float dLat = lat - uStorm.x;
    vec2 d = vec2(dLon * cos(uStorm.x) / 1.7, dLat) / uStorm.z;
    float r = length(d);
    float angle = atan(d.y, d.x);
    float spiral = fbm(vec3(r * 4.0 - uAmbient.x * 2.5, angle * 1.5, uSeed * 9.0), 3);
    if (uAmbient.z > 0.0)
      spiral = ambientBlend(spiral, fbm(vec3(r * 4.0 - uAmbient.y * 2.5, angle * 1.5, uSeed * 9.0), 3), uAmbient.z);
    float mask = smoothstep(1.15, 0.7, r + spiral * 0.25);
    vec3 stormCol = uStormColor * (0.85 + 0.3 * spiral);
    // darker collar around the storm, brighter eye
    stormCol *= 0.8 + 0.35 * smoothstep(0.8, 0.2, r);
    albedo = mix(albedo, stormCol, mask * 0.95);
    // turbulent wake
    float wake = smoothstep(2.4, 1.0, r) * (1.0 - mask) * smoothstep(0.0, 0.5, abs(spiral));
    albedo = mix(albedo, albedo * 0.85 + stormCol * 0.15, wake * 0.6);
  }
  }

  // Lighting
  vec3 P = vWorldPos;
  vec3 N = normalize(vWorldNormal);
  vec3 L = normalize(uSunPos - P);
  vec3 V = normalize(-P);
  float NdotL = dot(N, L);
  float shadow = shadowAt(P, L);
  float terminator = smoothstep(-0.05, 0.25, NdotL);
  float diffuse = max(NdotL, 0.0);
  // limb darkening typical for thick atmospheres
  float NdotV = max(dot(N, V), 0.0);
  float limb = 0.5 + 0.5 * pow(NdotV, 0.45);

  vec3 color = albedo * fillLit(diffuse * terminator * shadow) * limb;
  color += albedo * 0.002;

  // Rim haze
  float rim = pow(1.0 - NdotV, 4.0);
  float dayFactor = smoothstep(-0.2, 0.3, NdotL);
  color += uAtmColor * rim * dayFactor * uAtmDensity * 0.35 * shadow;
  color *= uSunColor;

  gl_FragColor = vec4(color * uAlpha, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
