import { Mesh, ShaderMaterial, SphereGeometry } from 'three';

// The phase and inclination are shared by the opaque surface and its wind points.
export const reachContactRotation = `
vec3 contactRotation(vec3 p, float progress) {
  float phase = -0.40 + 2.63 * progress;
  float c = cos(phase);
  float s = sin(phase);
  p.xz = mat2(c,s,-s,c) * p.xz;
  p.yz = mat2(0.84805,0.52992,-0.52992,0.84805) * p.yz;
  return p;
}`;

// Almeida et al. Table 1 gives Omega=3.584. Use q=1 with origin at mid-separation.
// In these coordinates the equal-mass Roche potential is (Omega + 0.25) / 2.
const surfacePotential = (3.584 + 0.25) / 2;
const potential = (x: number, y: number, z: number) =>
  0.5 / Math.hypot(x - 0.5, y, z) + 0.5 / Math.hypot(x + 0.5, y, z) + 0.5 * (x * x + y * y);

function firstSurface(maximum: number, value: (radius: number) => number): number {
  let inner = 0;
  let outer = maximum;
  for (let i = 0; i < 20; i++) {
    const mid = (inner + outer) / 2;
    if (value(mid) > surfacePotential) inner = mid;
    else outer = mid;
  }
  return (inner + outer) / 2;
}

function contactGeometry(): SphereGeometry {
  // Start outside the right star centre to find the outer tip within L2.
  const tip = 0.5 + firstSurface(0.63, r => potential(0.5 + r, 0, 0));
  const mesh = new SphereGeometry(1, 72, 48);
  mesh.rotateZ(Math.PI / 2);
  const points = mesh.attributes.position;
  for (let i = 0; i < points.count; i++) {
    const axial = points.getX(i);
    const x = axial * tip;
    const angle = Math.atan2(points.getZ(i), points.getY(i));
    const y = Math.cos(angle);
    const z = Math.sin(angle);
    const r = Math.abs(axial) > 0.999999 ? 0 : firstSurface(0.65, d => potential(x, d * y, d * z));
    points.setXYZ(i, x, r * y, r * z);
  }
  // Use analytic potential-gradient normals to keep the poles and wrapped seam smooth.
  const normals = mesh.attributes.normal;
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i), y = points.getY(i), z = points.getZ(i);
    const a = 0.5 / Math.hypot(x - 0.5, y, z) ** 3;
    const b = 0.5 / Math.hypot(x + 0.5, y, z) ** 3;
    const nx = (x - 0.5) * a + (x + 0.5) * b - x;
    const ny = y * (a + b - 1);
    const nz = z * (a + b);
    const norm = Math.hypot(nx, ny, nz);
    normals.setXYZ(i, nx / norm, ny / norm, nz / norm);
  }
  return mesh;
}

export function makeReachContactSurface(points: ShaderMaterial, depthProjection: string) {
  const { basis, center, skyRadius, motionProgress: progress, opacity } = points.uniforms;
  const material = new ShaderMaterial({
    uniforms: { basis, center, skyRadius, progress, opacity },
    vertexShader: `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      uniform mat3 basis;
      uniform vec3 center;
      uniform float skyRadius;
      uniform float progress;
      varying vec3 sourceSurface;
      varying vec3 surfaceNormal;
      varying vec3 towardsCamera;
      ${depthProjection}
      ${reachContactRotation}
      void main() {
        vec3 rel = basis * contactRotation(position,progress) + center;
        float d = length(rel);
        sourceSurface = position;
        surfaceNormal = basis * contactRotation(normal,progress);
        towardsCamera = -rel;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(
          normalize(rel) * skyRadius * binaryDepth(d,length(center)), 1.0);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: `
      #include <logdepthbuf_pars_fragment>
      uniform float opacity;
      varying vec3 sourceSurface;
      varying vec3 surfaceNormal;
      varying vec3 towardsCamera;
      void main() {
        float coverage = fract(dot(floor(gl_FragCoord.xy),vec2(0.75487766,0.56984029)));
        if (coverage > opacity) discard;
        #include <logdepthbuf_fragment>
        float mu = max(0.0,dot(normalize(surfaceNormal),normalize(towardsCamera)));
        float limb = 0.19 + 0.81 * pow(mu,0.58);
        vec3 p = sourceSurface;
        float ripple = sin(19.0*p.x + 16.0*p.y + sin(p.z*21.0)) *
          sin(17.0*p.z - 14.0*p.y + sin(p.x*23.0));
        float grain = cos(94.0*p.y + sin(138.0*p.x)) * sin(108.0*p.z + p.x*33.0);
        float waist = mix(0.55,1.0,smoothstep(0.05,0.39,abs(p.x)));
        float tint = smoothstep(-0.2,0.2,p.x);
        vec3 middle = mix(vec3(0.20,0.43,0.86),vec3(0.24,0.48,0.90),tint);
        vec3 shade = mix(vec3(0.015,0.040,0.15),middle,limb) *
          waist * (1.0 + 0.10 * ripple + 0.040 * grain);
        gl_FragColor = vec4(shade,1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    depthTest: true, depthWrite: true,
  });
  const surface = new Mesh(contactGeometry(), material);
  surface.frustumCulled = false;
  return surface;
}
