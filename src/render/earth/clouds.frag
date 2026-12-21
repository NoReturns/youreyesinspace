#include <logdepthbuf_pars_fragment>

uniform sampler2D uLightMap;
varying vec3 vObj;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec2 vUv;

const float DECK_KM = 8.0;

void main() {
  #include <logdepthbuf_fragment>

  vec3 up = normalize(vWorldNormal);
  vec3 L = normalize(uSunPos - vWorldPos);
  vec3 V = normalize(-vWorldPos);
  float mu = dot(up, L);
  float facing = max(dot(up, V), 0.0);

  float c = texture2D(uCloudMap, vUv).r;
  // Closer than the map resolves, break the edges and tops into smaller cells.
  vec3 p = normalize(vObj);
  float pixelKm = length(fwidth(p)) * uEquator;
  float near = 1.0 - smoothstep(1.5, 6.0, pixelKm);
  if (near > 0.0 && c > 0.01) {
    float cells = fbm(p * 210.0, 4);
    c = clamp(c + cells * near * 1.7 * c * (1.0 - c), 0.0, 1.0);
  }
  float seen = smoothstep(0.05, 0.95, c);
  // A slanted line of sight crosses more cloud.
  float alpha = (1.0 - pow(1.0 - 0.97 * seen, 1.0 / max(facing, 0.4))) * uCloudAmount;
  if (alpha < 0.004) discard;

  // Tops that rise toward the Sun are lit; cloud on the sunward side shades what is behind it.
  float reach = 14.0 / max(mu, 0.25);
  float ahead = texture2D(uCloudMap, vUv + towardSun(up, L, reach)).r;
  float relief = clamp((c - ahead) * 1.3, -0.50, 0.28);
  float sunlit = smoothstep(-0.045, 0.0, mu) * max(mu + 0.03, 0.0);
  float shadow = shadowAt(vWorldPos, L);
  vec3 sun = sunThrough(DECK_KM, mu) * fillLit(sunlit * shadow);
  float body = 0.40 + 0.29 * c * c;    // thick cloud scatters back more
  vec3 color = sun * body * (1.0 + relief);
  color += vec3(0.022, 0.034, 0.050) * smoothstep(-0.12, 0.35, mu) * shadow;
  color *= uSunColor;

  // City light caught by the cloud above it.
  float night = smoothstep(0.02, -0.12, mu);
  if (night > 0.0) {
    float city = texture2D(uLightMap, vUv, 3.5).r;
    color += vec3(1.0, 0.70, 0.40) * city * city * night * 0.22;
    color += vec3(0.0010, 0.0013, 0.0018) * c;
  }

  gl_FragColor = vec4(color, alpha * uAlpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
