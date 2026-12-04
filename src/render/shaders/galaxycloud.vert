#include <common>
#include <logdepthbuf_pars_vertex>
// Far-tier galaxy point cloud. `position` is galaxy-local (pc); each point is an unresolved
// blob of stars with radius uBlobRadius (pc). Surface brightness is kept distance-independent.
attribute vec3 color;
attribute float weight;
uniform mat3 uBasis;        // galaxy-local → scene
uniform vec3 uCenterRel;    // galaxy centre − camera (pc)
uniform float uPixelRatio;
uniform float uSkyRadius;   // km
uniform float uPxPerRad;
uniform float uBlobRadius;  // pc
uniform float uAlpha;       // per-blob alpha at unit weight when unclamped
uniform float uFade;        // global fade (LOD crossfade with the sprite)
uniform float uMaxPx;
uniform float uExtinction;  // 1/pc – dust extinction along the line of sight when inside the disc
#ifdef REACH_OPTICAL_DUST
uniform vec3 uOpticalCamera; // local coordinates in disc radii
uniform float uOpticalRadius;
float opticalDepth(vec3 star) {
  // Integrate only the segment between each stellar sample and the camera
  // that intersects the thin slab. Foreground populations keep their light.
  vec3 ray = normalize(uOpticalCamera - star);
  float distance = length(uOpticalCamera - star);
  float vertical = abs(ray.y) > 0.00001 ? ray.y : 0.00001;
#if REACH_OPTICAL_DUST == 2
  const float halfHeight = 0.038;
#else
  const float halfHeight = 0.032;
#endif
  vec2 intercept = (vec2(-halfHeight, halfHeight) - star.y) / vertical;
  float start = max(0.0, min(intercept.x, intercept.y));
  float end = min(distance, max(intercept.x, intercept.y));
  float stepSize = max(0.0, end - start) / 8.0;
  float depth = 0.0;
  for (int i = 0; i < 8; i++) {
    vec3 p = star + ray * (start + (float(i) + 0.5) * stepSize);
    float r = length(p.xz);
    float edge = 1.0 - smoothstep(0.83, 1.09, r);
    float irregularity = 0.82 + 0.18 * sin(23.0*p.x + 17.0*p.z) * cos(30.0*p.z);
#if REACH_OPTICAL_DUST == 2
    float density = edge * (0.10 + 1.29 * exp(-pow((r - 0.72) / 0.24, 2.0)));
    float height = exp(-pow(p.y / 0.020,2.0));
#else
    float density = edge * (0.56 + 0.43 * exp(-r * 2.0));
    float height = exp(-pow((p.y + 0.003*sin(19.0*p.x)) / 0.016,2.0));
#endif
    depth += density * height * irregularity;
  }
  return min(5.0, depth * stepSize * 14.0);
}
#endif
varying vec3 vColor;
varying float vAlpha;
varying float vStarSize;

void main() {
  vec3 rel = uBasis * position + uCenterRel;
  float d = max(length(rel), 1e-4);
  vec3 dir = rel / d;
  vec4 mv = modelViewMatrix * vec4(dir * uSkyRadius, 1.0);
  gl_Position = projectionMatrix * mv;
  float physPx = uPxPerRad * uBlobRadius / d;
  // nearby blobs shrink (grainy star clouds instead of huge soft discs); only half of the
  // flux is conserved so they don't turn into bright fake stars
  float shrink = mix(0.12, 1.0, smoothstep(6.0 * uBlobRadius, 80.0 * uBlobRadius, d));
  float drawPx = physPx * shrink;
  float px = clamp(drawPx, 1.5, uMaxPx);
  // conserve total flux when the sprite is clamped (far: bigger than physical → dimmer; near: smaller → brighter)
  float a = uAlpha * weight * (drawPx * drawPx) / (px * px) / shrink;
  // inside the blob's neighbourhood the procedural stars take over
  a *= smoothstep(uBlobRadius * 3.0, uBlobRadius * 10.0, d);
  a *= uFade * exp(-d * uExtinction);
  // dust reddening of distant light seen through the disc
  vec3 col = color * mix(vec3(1.0), vec3(1.0, 0.82, 0.62), clamp(d * uExtinction * 0.5, 0.0, 1.0));
#ifdef REACH_OPTICAL_DUST
  float tau = opticalDepth(position / uOpticalRadius);
  a *= exp(-tau);
  col *= mix(vec3(1.0), vec3(1.0,0.82,0.66), smoothstep(0.0,2.1,tau));
#endif
  if (a < 0.0005) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    px = 0.0;
  }
  vStarSize = px * uPixelRatio;
  // At reduced render scale, subpixel blobs use the steadier quadratic footprint.
  gl_PointSize = vStarSize < 1.0 ? 3.0 : max(vStarSize, 2.0);
  vColor = col;
  vAlpha = min(a, 1.0);
  #include <logdepthbuf_vertex>
}
