import { Shaders } from '../../src/render/shaders/index.ts';

// Prototype-only experiment. The production shader remains the control.
// The original uses the view-space xy components of the galaxy axes, which is
// a correct differential projection only on the sector camera's optical axis.
// Apply the derivative of perspective divide at the galaxy center instead.
const oldAxes = `  // screen-space axes (view rotation only)
  mat3 R = mat3(modelViewMatrix);
  vec3 a = R * gmajor;
  vec3 n = R * gnormal;
  vec3 c = R * cross(gmajor, gnormal);
  // for a sphere-ish elliptical, thickness = axisRatio along the normal; discs: thin
  float t = gtype < 0.5 ? axisRatio : max(axisRatio, 0.06);
  // 2x2 covariance of the projected ellipsoid
  vec2 A = a.xy, N = n.xy * t, C = c.xy;`;
const newAxes = `  // Project the same world-space 3D disc through each sector's perspective.
  // d(view.xy / -view.z) at the galaxy center includes the off-axis divide.
  mat3 R = mat3(modelViewMatrix);
  vec3 a = R * gmajor;
  vec3 n = R * gnormal;
  vec3 c = R * cross(gmajor, gnormal);
  vec3 centerView = normalize(mv.xyz);
  float invForward = 1.0 / max(-centerView.z, 1e-4);
  vec2 A = (a.xy + centerView.xy * a.z * invForward) * invForward;
  vec2 projectedN = (n.xy + centerView.xy * n.z * invForward) * invForward;
  vec2 C = (c.xy + centerView.xy * c.z * invForward) * invForward;
  // for a sphere-ish elliptical, thickness = axisRatio along the normal; discs: thin
  float t = gtype < 0.5 ? axisRatio : max(axisRatio, 0.06);
  vec2 N = projectedN * t;
  float footprintScale = max(1.0, max(length(A), max(length(N), length(C))));`;

const original = Shaders.galaxyVert.replace(/\r\n/g, '\n');
let corrected = original.replace(oldAxes, newAxes);
if (corrected === original) throw new Error('Production galaxy axis anchor changed');
corrected = corrected.replace(
  'vEdge = smoothstep(0.08, 0.45, abs(ddet));',
  'vEdge = smoothstep(0.08, 0.45, abs(dot(normalize(gnormal), dir)));',
).replace(
  'float spritePx = min(pxDraw * 2.1, uMaxPx);',
  'float spritePx = min(pxDraw * 2.1 * footprintScale, uMaxPx);',
);
if (!corrected.includes('pxDraw * 2.1 * footprintScale') || !corrected.includes('abs(dot(normalize(gnormal), dir))'))
  throw new Error('Production galaxy footprint anchor changed');

export function installGalaxyCorrection(points) {
  const material = points.material;
  if (material.vertexShader !== Shaders.galaxyVert) throw new Error('Unexpected galaxy shader control');
  return mode => {
    const next = mode === 'corrected' ? corrected : Shaders.galaxyVert;
    if (material.vertexShader !== next) {
      material.vertexShader = next;
      material.needsUpdate = true;
    }
  };
}
