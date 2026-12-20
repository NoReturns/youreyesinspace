#include <logdepthbuf_pars_fragment>

// Earth from the Blue Marble map. The air above it is drawn by atmosphere.frag, not here.
uniform sampler2D uDay;
uniform vec3 uDayMap;
uniform sampler2D uLightMap;
uniform float uLightsReady;

varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec2 vUv;

const float CLOUD_KM = 9.0;

void main() {
  #include <logdepthbuf_fragment>

  vec3 albedo = texture2D(uDay, uDayMap.xy + vUv * uDayMap.z).rgb;
  vec3 up = normalize(vWorldNormal);
  vec3 L = normalize(uSunPos - vWorldPos);
  vec3 V = normalize(-vWorldPos);
  float mu = dot(up, L);
  float facing = max(dot(up, V), 0.0);

  float lum = dot(albedo, vec3(0.2126, 0.7152, 0.0722));
  // Water in the map has almost no red, from near-black open sea to turquoise shelves. Ground is never as dark.
  float most = max(albedo.g, albedo.b);
  float water = smoothstep(0.42, 0.66, (most - albedo.r) / (most + albedo.r + 0.0003));
  water = max(water, 1.0 - smoothstep(0.003, 0.006, lum)) * (1.0 - smoothstep(0.12, 0.30, lum));
  // Contrast and colour lost to the film curve.
  albedo = max(mix(vec3(lum), albedo, 1.16), 0.0);
  albedo = pow(albedo, vec3(1.14));

  float shadow = shadowAt(vWorldPos, L);
  if (mu > 0.0 && uCloudAmount > 0.0) {
    float over = texture2D(uCloudMap, vUv + towardSun(up, L, CLOUD_KM * min(sqrt(1.0 - mu * mu) / max(mu, 0.12), 6.0))).r;
    shadow *= 1.0 - 0.62 * over * uCloudAmount;
  }
  vec3 sun = sunThrough(0.0, mu) * shadow;
  vec3 sky = vec3(0.030, 0.045, 0.065) * smoothstep(-0.12, 0.35, mu);
  vec3 direct = sun * smoothstep(-0.006, 0.006, mu) * max(mu, 0.0);

  vec3 glint = vec3(0.0);
  if (water > 0.0) {
    float lon = vUv.x * 6.2831853;
    float lat = (vUv.y - 0.5) * 3.1415927;
    vec3 p = vec3(cos(lat) * cos(lon), sin(lat), cos(lat) * sin(lon));
    float patches = snoise(p * 5.0) * 0.6 + snoise(p * 17.0 + 4.0) * 0.4;
    // Open water: the map's own depth and shelf colours over a deep blue that varies a little.
    vec3 deep = vec3(0.0025, 0.0105, 0.0270) * (1.0 + 0.16 * patches);
    albedo = mix(albedo, deep + albedo * vec3(0.55, 0.75, 0.70), water);
    // Sunglint from wind-roughened water (Cox and Munk slopes, 3 to 9 m/s).
    vec3 H = normalize(L + V);
    float nh = max(dot(up, H), 1e-3);
    float slope = 0.030 + 0.012 * patches;
    float spread = exp(-(1.0 - nh * nh) / (nh * nh * slope)) / (slope * nh * nh * nh * nh);
    float fresnel = 0.02 + 0.98 * pow(1.0 - max(dot(H, V), 0.0), 5.0);
    glint = sun * smoothstep(0.0, 0.06, mu) * min(spread * fresnel / (4.0 * max(facing, 0.12)), 1.6) * water;
  }

  vec3 color = (albedo * (max(direct, vec3(uFill * 0.9)) + sky) + glint) * uSunColor;

  // City lights come on through dusk.
  float night = smoothstep(0.02, -0.12, mu) * uLightsReady;
  if (night > 0.0) {
    float city = texture2D(uLightMap, vUv).r;
    color += mix(vec3(1.0, 0.58, 0.26), vec3(1.0, 0.86, 0.66), city) * city * city * night * 1.5;
  }
  color += albedo * vec3(0.0035, 0.0045, 0.0070);

  gl_FragColor = vec4(color * uAlpha, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
