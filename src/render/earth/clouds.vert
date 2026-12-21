#include <common>
#include <logdepthbuf_pars_vertex>

uniform float uFlattening;
varying vec3 vObj;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec2 vUv;

void main() {
  vObj = position;
  vUv = uv;   // the sphere's own layout is the map's: west edge at 180 degrees, north at the top
  vec4 wp = modelMatrix * vec4(position.x, position.y * (1.0 - uFlattening), position.z, 1.0);
  vWorldPos = wp.xyz;
  vWorldNormal = normalize(mat3(modelMatrix) * vec3(position.x, position.y / (1.0 - uFlattening), position.z));
  gl_Position = projectionMatrix * viewMatrix * wp;
  #include <logdepthbuf_vertex>
}
