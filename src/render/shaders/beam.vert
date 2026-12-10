#include <common>
#include <logdepthbuf_pars_vertex>
// Pulsar beam cone (apex at the star, y = 0 … length)
varying vec2 vUv;
varying float vFacing;
void main() {
  vUv = uv;
  vec4 local = vec4(position, 1.0);
  vec3 objectNormal = normal;
  #ifdef USE_INSTANCING
  // rotation-averaged envelope: one instance per sampled spin phase (rotations only)
  local = instanceMatrix * local;
  objectNormal = mat3(instanceMatrix) * objectNormal;
  #endif
  vec4 mvPos = modelViewMatrix * local;
  vec3 n = normalize(normalMatrix * objectNormal);
  // 1 = surface facing the camera head-on (centre of the beam), 0 = silhouette
  vFacing = abs(dot(n, normalize(-mvPos.xyz)));
  gl_Position = projectionMatrix * mvPos;
  #include <logdepthbuf_vertex>
}
