import { Matrix3, ShaderMaterial, Vector2, Vector4 } from 'three';
import { Shaders } from '../../src/render/shaders/index.ts';

// Keep the production geodesic, disk, shadow, and weak-field code intact.
// Only the camera ray and background lookup are changed in this experiment.
const source = Shaders.blackholeFrag.replace(/\r\n/g, '\n');
const ray = `vec3 rayDir(vec2 uv) {
  vec2 p = uDisplayRect.xy + vec2(uv.x, 1.0 - uv.y) * uDisplayRect.zw;
  float theta = (p.x - uDesktop.x * 0.5 - uShift) / uFocal;
  float vertical = (uDesktop.y * 0.5 - p.y) / uFocal;
  return normalize(vec3(sin(theta), vertical, -cos(theta)));
}`;
const lookup = `vec4 sampleSource(int i, vec2 uv) {
  if (i == 0) return texture2D(uSources[0], uv);
  if (i == 1) return texture2D(uSources[1], uv);
  if (i == 2) return texture2D(uSources[2], uv);
  if (i == 3) return texture2D(uSources[3], uv);
  if (i == 4) return texture2D(uSources[4], uv);
  if (i == 5) return texture2D(uSources[5], uv);
  if (i == 6) return texture2D(uSources[6], uv);
  return texture2D(uSources[7], uv);
}
vec3 fallbackBackground(vec3 v, vec3 diagnostic) {
  vec3 world = normalize(uCameraRotation * v);
  vec3 a = abs(world);
  debugFace = a.x >= a.y && a.x >= a.z ? (world.x >= 0.0 ? 1.0 : 2.0)
    : a.y >= a.z ? (world.y >= 0.0 ? 3.0 : 4.0)
    : (world.z >= 0.0 ? 5.0 : 6.0);
  if (uDebugInvalid > 0.5) return diagnostic;
  return textureCube(uFallbackCube, world).rgb;
}
vec3 lookupDirection(vec3 v, int count, bool circular) {
  float theta = atan(v.x, -v.z);
  float vertical = v.y / max(length(v.xz), 1e-5);
  int chosen = 0;
  float best = 100.0;
  for (int i = 0; i < 8; i++) {
    if (i < count) {
      float raw = theta - uCenters[i];
      float delta = abs(circular ? atan(sin(raw), cos(raw)) : raw);
      if (delta < best) { best = delta; chosen = i; }
    }
  }
  float raw = theta - uCenters[chosen];
  float delta = circular ? atan(sin(raw), cos(raw)) : raw;
  vec2 uv = vec2(0.5 + tan(delta) / (2.0 * uTanHalfH),
                 0.5 + vertical / (cos(delta) * 2.0 * uTanHalfV));
  if (abs(delta) > 0.6108652382)
    return fallbackBackground(v, vec3(1.0, 0.0, 0.0));
  if (uv.x < 0.0 || uv.x > 1.0)
    return fallbackBackground(v, vec3(0.0, 1.0, 0.0));
  if (uv.y < 0.0 || uv.y > 1.0)
    return fallbackBackground(v, vec3(0.0, 0.0, 1.0));
  return sampleSource(chosen, uv).rgb;
}
vec3 background(vec3 v) { return lookupDirection(v, uCount, true); }
vec3 baseBackground(vec3 v) { return lookupDirection(v, min(uCount, 4), false); }
`;
let changed = source.replace('uniform sampler2D tDiffuse;', `uniform sampler2D tDiffuse;
uniform sampler2D uSources[8];
uniform samplerCube uFallbackCube;
uniform mat3 uCameraRotation;
uniform float uCenters[8];
uniform int uCount;
uniform vec2 uDesktop;
uniform float uShift;
uniform float uFocal;
uniform vec4 uDisplayRect;
uniform float uTanHalfH;
uniform float uTanHalfV;
uniform float uDebugInvalid;`);
changed = changed.replace('uniform float uDebugInvalid;',
  'uniform float uDebugInvalid; uniform float uDebugCubeFaces; float debugFace = 0.0;');
changed = changed.replace(/vec3 rayDir\(vec2 uv\) \{[\s\S]*?\n\}/, ray);
changed = changed.replace(/vec3 background\(vec3 v\) \{[\s\S]*?\n\}/, lookup);
changed = changed.replace('vec3 base = texture2D(tDiffuse, vUv).rgb;\n  vec3 d = rayDir(vUv);',
  'vec3 d = rayDir(vUv);\n  vec3 base = baseBackground(d);\n  debugFace = 0.0;');
changed = changed.replace('gl_FragColor = vec4(background(weakSrc), 1.0);',
  'vec3 sampled = background(weakSrc); gl_FragColor = uDebugCubeFaces > 0.5 ? vec4(debugFace / 7.0, 0.0, 0.0, 1.0) : vec4(sampled, 1.0);');
changed = changed.replace('gl_FragColor = vec4(col + trans * bg, 1.0);',
  'gl_FragColor = uDebugCubeFaces > 0.5 ? vec4(debugFace / 7.0, 0.0, 0.0, 1.0) : vec4(col + trans * bg, 1.0);');
if (!changed.includes('vec3 base = baseBackground(d);') || changed === source || changed.includes('return texture2D(tDiffuse, uv).rgb;'))
  throw new Error('Production black-hole shader anchors changed');

export function makeSectorDebugFragment() {
  const debug = source
    .replace('if (v.z >= -1e-4) return vec3(0.0);', 'if (v.z >= -1e-4) return vec3(1.0, 0.0, 0.0);')
    .replace('if (any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)))) return vec3(0.0);',
      'if (any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)))) return vec3(0.0, 0.0, 1.0);');
  if (debug === source || !debug.includes('return vec3(0.0, 0.0, 1.0);'))
    throw new Error('Production sector debug anchors changed');
  return debug;
}

export function makePanoramaLensMaterial(productionUniforms) {
  return new ShaderMaterial({
    uniforms: {
      ...productionUniforms,
      uSources: { value: Array(8).fill(null) },
      uFallbackCube: { value: null },
      uCameraRotation: { value: new Matrix3() },
      uCenters: { value: Array(8).fill(0) },
      uCount: { value: 0 },
      uDesktop: { value: new Vector2() },
      uShift: { value: 0 },
      uFocal: { value: 1 },
      uDisplayRect: { value: new Vector4() },
      uTanHalfH: { value: Math.tan(35 * Math.PI / 180) },
      uTanHalfV: { value: Math.tan(25 * Math.PI / 180) },
      uDebugInvalid: { value: 0 },
      uDebugCubeFaces: { value: 0 },
    },
    depthTest: false,
    depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position,1.0);}',
    fragmentShader: changed,
  });
}
