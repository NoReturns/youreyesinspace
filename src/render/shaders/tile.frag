#include <logdepthbuf_pars_fragment>

// Surface imagery tile (Blue Marble / LRO / Viking ...). Lighting mirrors terrestrial.frag so
// the switch from the procedural globe is seamless.
uniform sampler2D uDay;
uniform vec3 uDayMap;        // xy = uv offset, z = uv scale into the (ancestor) day tile
uniform vec4 uDayLayout;     // full map: x = apply, yzw = centre longitude, bad left edge, seam balance (turns)
uniform sampler2D uNight;
uniform vec3 uNightMap;
uniform float uHasNight;
uniform float uOceanSpec;
uniform vec3 uAtmColor;
uniform float uAtmDensity;
uniform vec3 uSunsetColor;

varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec2 vUv;

// Full map with a declared layout (data/imagery.ts). Each side of the wrap join is sampled without crossing it
// and without its defective edge columns, at every mip level. The few texels either side stretch to cover them.
vec3 layoutAlbedo(vec2 uv) {
  vec2 dx = dFdx(uv), dy = dFdy(uv);             // before fract(), which is discontinuous at the join
  float u = fract(uv.x - uDayLayout.y);
  float texel = 1.0 / float(textureSize(uDay, 0).x);
  float block = clamp(2.0 * max(abs(dx.x), abs(dy.x)), texel, 0.005);   // widest texel the filter can read here
  float first = (ceil(uDayLayout.z / texel) + 0.5) * texel + 1.5 * (block - texel);
  float last = 0.5 * block;
  float band = 8.0 * max(first, last);
  float s = u < band ? first + u * (1.0 - first / band)
    : u > 1.0 - band ? 1.0 - last - (1.0 - u) * (1.0 - last / band) : u;
  vec3 c = textureGrad(uDay, vec2(s, uv.y), dx, dy).rgb;
  if (uDayLayout.w > 0.0) {
    // Even out the tone step: move each side half way to the other at the join, fading to nothing.
    float side = u < 0.5 ? u : u - 1.0;
    float k = 1.0 - smoothstep(0.0, uDayLayout.w, abs(side));
    if (k > 0.0) {
      float lod = log2(0.004 / texel);
      vec3 tone = vec3(0.0);
      for (int i = -2; i <= 2; i++) {
        float v = uv.y + 0.008 * float(i);
        tone += textureLod(uDay, vec2(0.994, v), lod).rgb - textureLod(uDay, vec2(0.007, v), lod).rgb;
      }
      c = max(c + tone / 10.0 * k * (side < 0.0 ? -1.0 : 1.0), 0.0);
    }
  }
  return c;
}

void main() {
  #include <logdepthbuf_fragment>

  vec2 uvDay = uDayMap.xy + vUv * uDayMap.z;
  // sRGB texture → sampled linear by the GPU
  vec3 albedo = uDayLayout.x > 0.0 ? layoutAlbedo(uvDay) : texture2D(uDay, uvDay).rgb;

  // Mild contrast/saturation compensation for the ACES tone mapper (as the procedural globe)
  {
    float lum = dot(albedo, vec3(0.299, 0.587, 0.114));
    albedo = mix(vec3(lum), albedo, 1.2);
    albedo = pow(max(albedo, 0.0), vec3(1.08));
  }

  vec3 Ngeo = normalize(vWorldNormal);
  vec3 P = vWorldPos;
  vec3 L = normalize(uSunPos - P);
  vec3 V = normalize(-P);
  float NdotLgeo = dot(Ngeo, L);
  float shadow = shadowAt(P, L);
  float terminator = smoothstep(-0.08, 0.15, NdotLgeo);
  float diffuse = fillLit(max(NdotLgeo, 0.0) * terminator * shadow);

  vec3 color = albedo * diffuse * uSunColor;

  // Water: Blue Marble oceans are very dark and blue-dominant; lift them toward a deep sea blue
  // and add sun glint
  if (uOceanSpec > 0.0) {
    float lum = dot(albedo, vec3(0.299, 0.587, 0.114));
    float water = smoothstep(0.01, 0.08, albedo.b - albedo.r) * (1.0 - smoothstep(0.12, 0.3, lum));
    albedo = mix(albedo, vec3(0.025, 0.09, 0.24), water * 0.55);
    color = albedo * diffuse * uSunColor;
    vec3 H = normalize(L + V);
    float spec = pow(max(dot(Ngeo, H), 0.0), 260.0) * 0.45 + pow(max(dot(Ngeo, H), 0.0), 24.0) * 0.05;
    color += vec3(1.0, 0.98, 0.9) * uSunColor * spec * terminator * shadow * water * uOceanSpec;
  }

  // Wrap-around ambient (starlight / planetshine)
  color += albedo * 0.0025;

  // Atmosphere on the surface: rim scattering + sunset tint near the terminator
  if (uAtmDensity > 0.0) {
    float NdotV = max(dot(Ngeo, V), 0.0);
    float rim = pow(1.0 - NdotV, 3.0);
    float dayFactor = smoothstep(-0.25, 0.35, NdotLgeo);
    vec3 scatter = uAtmColor * rim * dayFactor * uAtmDensity * 0.45;
    float sunset = smoothstep(0.35, -0.05, NdotLgeo) * smoothstep(-0.35, 0.0, NdotLgeo);
    scatter += uSunsetColor * sunset * rim * uAtmDensity * 0.4;
    float haze = uAtmDensity * 0.12 * (1.0 - NdotV * 0.7) * dayFactor;
    color = mix(color, color * 0.9 + uAtmColor * 0.08, haze);
    color += scatter * shadow * uSunColor;
  }

  // Night lights
  if (uHasNight > 0.0) {
    vec2 uvNight = uNightMap.xy + vUv * uNightMap.z;
    vec3 lights = texture2D(uNight, uvNight).rgb;
    float night = smoothstep(0.1, -0.1, NdotLgeo);
    color += lights * vec3(1.0, 0.9, 0.72) * night * 1.1;
  }

  gl_FragColor = vec4(color * uAlpha, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
