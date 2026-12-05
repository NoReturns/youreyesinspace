import {
  AddEquation, AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, CustomBlending, DoubleSide,
  InstancedBufferAttribute, InstancedBufferGeometry, MathUtils, Mesh, OneFactor, ShaderMaterial, SphereGeometry,
  SrcColorFactor, Vector3, ZeroFactor, type IUniform,
} from 'three';
import { Rng } from '../gen/SystemGenerator';
import { reachV17BandMix, type ReachV17Stage1Encounter } from './ReachV17Stage1';

/** Optional meshes drawn with the encounter points. They share the point material's frame uniforms. */
type FrameUniforms = Record<'basis' | 'center' | 'pxPerRad' | 'skyRadius' | 'opacity', IUniform>;

const tau = Math.PI * 2;
const ARCMIN = 1 / 7.5;

// All layers are drawn on the far sky sphere along their true directions, like the encounter points.
const frame = `
#include <common>
#include <logdepthbuf_pars_vertex>
uniform mat3 basis;
uniform vec3 center;
uniform float pxPerRad;
uniform float skyRadius;
`;

/**
 * Screen-width ribbons. A strand thinner than the minimum width is drawn at that width
 * with proportionally less light, so its brightness does not depend on pixel alignment.
 */
const strandVertex = frame + `
attribute vec3 tangent3;
attribute vec3 tint;
attribute vec3 strand; // side, half width, weight
varying vec3 vTint;
varying float vSide;
varying float vGain;
void main() {
  vec3 rel = basis * position + center;
  float distance = max(length(rel), 1e-4);
  vec3 ray = rel / distance;
  vec3 across = cross(basis * tangent3, ray);
  float lean = length(across);
  across = lean > 1e-4 ? across / lean : vec3(0.0);
  float rawPx = strand.y * pxPerRad / distance;
  float widthPx = clamp(rawPx, 1.05, 34.0);
  vSide = strand.x * 2.3;
  // Light per unit length is conserved. Close strands fade before they cross the eye.
  vGain = strand.z * min(1.0, rawPx / widthPx) * smoothstep(0.08, 0.42, distance) * smoothstep(0.02, 0.14, lean);
  vTint = tint;
  vec3 direction = ray + across * (vSide * widthPx / pxPerRad);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(direction * skyRadius, 1.0);
  #include <logdepthbuf_vertex>
}`;
const strandFragment = `
#include <logdepthbuf_pars_fragment>
uniform float opacity;
uniform float gain;
varying vec3 vTint;
varying float vSide;
varying float vGain;
void main() {
  #include <logdepthbuf_fragment>
  float profile = max(0.0, exp(-vSide * vSide) - 0.005);
  gl_FragColor = vec4(vTint * (profile * vGain * gain * opacity), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/**
 * Optically thin sheets. Brightness is the column through the sheet, softened at the limb by its thickness.
 * The scene has no multisampling, so a fold narrower than a pixel would break into dots. Each sheet is drawn
 * four times with a quarter of the light and offsets inside one pixel. Additive light makes that exact
 * supersampling. The softening also grows with the turn of the surface per pixel.
 */
const subpixel = `
  gl_Position.xy += jitter * gl_Position.w * vec2(projectionMatrix[0][0], projectionMatrix[1][1]) / pxPerRad;`;
const SUBPIXELS = [[-.375, -.125], [.125, -.375], [.375, .125], [-.125, .375]] as const;
const sheetFragment = `
#include <logdepthbuf_pars_fragment>
uniform float opacity;
uniform float gain;
varying float vLimb;
varying vec3 vTint;
varying vec3 vNormal3;
varying vec3 vView;
varying float vColumn;
void main() {
  #include <logdepthbuf_fragment>
  float facing = dot(normalize(vNormal3), normalize(vView));
  float turn = length(vec2(dFdx(facing), dFdy(facing)));
  float soft = max(vLimb, 1.6 * turn);
  float column = vColumn / sqrt(facing * facing + soft * soft) * smoothstep(0.0, 1.5 * turn + 1e-5, abs(facing));
  gl_FragColor = vec4(vTint * (0.25 * column * gain * opacity), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const spiralVertex = frame + `
attribute vec3 normal3;
attribute vec3 tint;
attribute float column;
attribute vec2 jitter;
uniform float limb;
varying float vLimb;
varying vec3 vTint;
varying vec3 vNormal3;
varying vec3 vView;
varying float vColumn;
void main() {
  vec3 rel = basis * position + center;
  float distance = max(length(rel), 1e-4);
  vNormal3 = basis * normal3;
  vView = rel / distance;
  vTint = tint;
  vColumn = column * smoothstep(0.05, 0.45, distance);
  vLimb = limb;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(vView * skyRadius, 1.0);${subpixel}
  #include <logdepthbuf_vertex>
}`;
// One surface from one periastron, repeated once per orbit. Every copy has the same
// directions and a radius set by its age, so the normal is rebuilt from two parts.
const shellVertex = frame + `
attribute float startRadius;
attribute vec3 normalAge;
attribute vec3 normalRound;
attribute float rate;
attribute float shell;
attribute vec2 jitter;
uniform float clock;
uniform float spacing;
uniform float limb;
varying float vLimb;
varying vec3 vTint;
varying vec3 vNormal3;
varying vec3 vView;
varying float vColumn;
void main() {
  float radius = startRadius + (shell + clock) * spacing;
  if (radius <= 0.002) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    vTint = vNormal3 = vView = vec3(0.0, 0.0, 1.0);
    vColumn = 0.0;
    vLimb = 1.0;
    return;
  }
  vec3 rel = basis * (position * radius) + center;
  float distance = max(length(rel), 1e-4);
  vec3 area = normalAge + radius * normalRound;
  vNormal3 = basis * area;
  vView = rel / distance;
  vLimb = mix(limb, 0.22, smoothstep(2.0, 7.0, distance));
  // Compressed brightness falloff keeps distant shells readable.
  float density = min(rate / (length(area) / max(radius, 0.02) + 0.09), 5.0);
  vColumn = density * pow(0.06 / (radius + 0.05), 0.72) * (1.0 - smoothstep(0.90, 1.04, radius))
    * smoothstep(0.05, 0.40, distance);
  vTint = mix(vec3(1.0, 0.70, 0.36), vec3(0.86, 0.33, 0.13), smoothstep(0.03, 0.60, radius));
  gl_Position = projectionMatrix * modelViewMatrix * vec4(vView * skyRadius, 1.0);${subpixel}
  #include <logdepthbuf_vertex>
}`;

/**
 * Barnard 68's transmission screen. It multiplies the light already drawn behind the
 * cloud: catalogue stars, Milky Way glow and the scene's own star field. It adds no light.
 */
const cloudVertex = frame + `
varying vec3 vRay;
void main() {
  vec3 rel = basis * position + center;
  float distance = max(length(rel), 1e-4);
  vRay = transpose(basis) * (rel / distance);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(rel / distance * skyRadius, 1.0);
  #include <logdepthbuf_vertex>
}`;
const cloudFragment = `
#include <logdepthbuf_pars_fragment>
uniform mat3 basis;
uniform vec3 center;
uniform float opacity;
uniform float infrared;
uniform vec4 clumps[CLUMPS];   // centre, flat core radius
uniform float extinction[CLUMPS];
varying vec3 vRay;
void main() {
  #include <logdepthbuf_fragment>
  vec3 ray = normalize(vRay);
  vec3 observer = -(transpose(basis) * center);
  float magnitudes = 0.0;
  for (int i = 0; i < CLUMPS; i++) {
    // Column through a density profile that is flat inside and falls as r^-4 outside.
    vec3 toward = clumps[i].xyz - observer;
    vec3 nearest = toward - ray * dot(toward, ray);
    float scaled = 1.0 + dot(nearest, nearest) / (clumps[i].w * clumps[i].w);
    magnitudes += extinction[i] / (scaled * sqrt(scaled));
  }
  magnitudes = max(0.0, magnitudes - 0.45);
  // Extinction relative to V for red, green and blue light, then for K, H and J. The infrared
  // magnitudes are compressed to 60%, like the stretch used to display telescope images.
  vec3 law = mix(vec3(0.78, 1.0, 1.30), 0.6 * vec3(0.11, 0.18, 0.28), infrared);
  gl_FragColor = vec4(mix(vec3(1.0), pow(vec3(10.0), -0.4 * magnitudes * law), opacity), 1.0);
}`;

// Centre in units of 100 arcsec, flat core radius, and peak visual extinction. The main clump uses
// the published 35 arcsec core. The smaller clumps follow the outline in the ESO images.
const CLOUD: readonly (readonly [x: number, y: number, z: number, core: number, magnitudes: number])[] = [
  [0, 0, 0, .35, 25], [.30, .04, .05, .25, 8], [-.20, .42, -.06, .24, 9], [-.36, -.24, .04, .24, 8],
  [.10, -.40, -.05, .22, 7], [.16, .46, .05, .20, 5], [-.42, .14, 0, .18, 5],
  [-.64, -.64, .03, .16, 8], [-.96, -.84, .05, .15, 11],
];

const additive = { transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide } as const;

function strandMaterial(shared: FrameUniforms): ShaderMaterial {
  return new ShaderMaterial({ ...additive, vertexShader: strandVertex, fragmentShader: strandFragment,
    uniforms: { ...shared, gain: { value: 1 } } });
}

export function makeReachV17Materials(id: ReachV17Stage1Encounter, shared: FrameUniforms): ShaderMaterial[] {
  const { basis, center, pxPerRad, skyRadius, opacity } = shared;
  const uniforms = { basis, center, pxPerRad, skyRadius, opacity };
  if (id === 'barnard68') return [new ShaderMaterial({
    vertexShader: cloudVertex, fragmentShader: cloudFragment, defines: { CLUMPS: CLOUD.length },
    uniforms: { ...uniforms, infrared: { value: 0 },
      clumps: { value: CLOUD.flatMap(([x, y, z, core]) => [x, y, z, core]) },
      extinction: { value: CLOUD.map(clump => clump[4]) } },
    side: BackSide, transparent: true, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation,
    blendSrc: ZeroFactor, blendDst: SrcColorFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor,
  })];
  if (id === 'wr140') return [new ShaderMaterial({ ...additive, vertexShader: shellVertex, fragmentShader: sheetFragment,
    uniforms: { ...uniforms, gain: { value: .155 }, limb: { value: .10 },
      clock: { value: 0 }, spacing: { value: WR140.spacing } } })];
  if (id === 'llpegasi') return [new ShaderMaterial({ ...additive, vertexShader: spiralVertex, fragmentShader: sheetFragment,
    uniforms: { ...uniforms, gain: { value: .050 }, limb: { value: .10 } } }), strandMaterial(uniforms)];
  return [strandMaterial(uniforms)];
}

export function makeReachV17Meshes(id: ReachV17Stage1Encounter, materials: readonly ShaderMaterial[]): Mesh[] {
  const geometries = id === 'barnard68' ? [new SphereGeometry(4.2, 48, 32)]
    : id === 'wr140' ? [wr140Shells()]
    : id === 'llpegasi' ? [llPegasiShell(), strands(llPegasiStrands())]
    : [strands(id === 'pa30' ? pa30Strands() : radioArcStrands())];
  return geometries.map((geometry, i) => {
    const mesh = new Mesh<BufferGeometry, ShaderMaterial>(geometry, materials[i]);
    mesh.frustumCulled = false;
    // After every sky layer, so that Barnard 68 covers them all.
    mesh.renderOrder = -9;
    return mesh;
  });
}

export function updateReachV17Materials(id: ReachV17Stage1Encounter, materials: readonly ShaderMaterial[],
  progress: number, earthward: number): void {
  const mix = reachV17BandMix(id, progress);
  if (id === 'barnard68') materials[0].uniforms.infrared.value = mix;
  if (id === 'radioarc') materials[0].uniforms.gain.value = 1 - mix;
  if (id === 'llpegasi') materials[1].uniforms.gain.value = MathUtils.smoothstep(earthward, .80, .985);
  // Webb's 2022 view was at orbital phase 0.71. One orbit passes during the hold.
  if (id === 'wr140') materials[0].uniforms.clock.value = progress;
}

export interface Strand {
  points: readonly Vector3[];
  width: number;
  color: readonly [number, number, number];
  /** Light along the strand, from 0 to 1. */
  weight(t: number): number;
}

function strands(list: readonly Strand[]): BufferGeometry {
  const vertices = list.reduce((sum, strand) => sum + 2 * strand.points.length, 0);
  const position = new Float32Array(vertices * 3), tangent = new Float32Array(vertices * 3);
  const tint = new Float32Array(vertices * 3), params = new Float32Array(vertices * 3);
  const index: number[] = [];
  const direction = new Vector3();
  let v = 0;
  for (const { points, width, color, weight } of list) {
    for (let i = 0; i < points.length; i++) {
      direction.subVectors(points[Math.min(points.length - 1, i + 1)], points[Math.max(0, i - 1)]).normalize();
      const light = weight(i / (points.length - 1));
      for (const side of [-1, 1]) {
        points[i].toArray(position, v * 3);
        direction.toArray(tangent, v * 3);
        tint.set(color, v * 3);
        params.set([side, width, light], v * 3);
        v++;
      }
      if (i) index.push(v - 4, v - 3, v - 2, v - 3, v - 1, v - 2);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(position, 3));
  geometry.setAttribute('tangent3', new BufferAttribute(tangent, 3));
  geometry.setAttribute('tint', new BufferAttribute(tint, 3));
  geometry.setAttribute('strand', new BufferAttribute(params, 3));
  geometry.setIndex(index);
  return geometry;
}

function grid(columns: number, rows: number): number[] {
  const index: number[] = [];
  for (let i = 0; i < columns; i++) for (let j = 0; j < rows; j++) {
    const a = i * (rows + 1) + j, b = a + rows + 1;
    index.push(a, b, a + 1, b, b + 1, a + 1);
  }
  return index;
}

// LL Pegasi. Radii are in units of 10 arcsec. The angle on the sky runs from west through north.
const LL_NODE = Math.PI / 2 + 40 * Math.PI / 180;
const LL_TILT = 50 * Math.PI / 180;
const LL_START = .36 * Math.PI;
const LL_END = 8.6 * Math.PI;
/** Published slope of 9/(8 pi) arcsec per radian, plus the fitted offset of the innermost windings. */
export const llPegasiRadius = (angle: number) =>
  .1 * (.5 + 9 * angle / (8 * Math.PI) + .55 * Math.exp(-(angle - .7 * Math.PI) / tau));

const llNode = new Vector3(Math.cos(LL_NODE), Math.sin(LL_NODE), 0);
const llPole = new Vector3(0, 0, 1).applyAxisAngle(llNode, LL_TILT);
const llQuarter = new Vector3().crossVectors(llPole, llNode);
/** Direction on the shell. The arm seen in the plane of the sky has sky angle `angle`. */
function llDirection(angle: number, latitude: number): Vector3 {
  const turn = angle - LL_NODE;
  const azimuth = Math.atan2(Math.sin(turn) * Math.cos(LL_TILT), Math.cos(turn));
  return new Vector3().addScaledVector(llNode, Math.cos(latitude) * Math.cos(azimuth))
    .addScaledVector(llQuarter, Math.cos(latitude) * Math.sin(azimuth)).addScaledVector(llPole, Math.sin(latitude));
}

function llPegasiShell(): InstancedBufferGeometry {
  const columns = 520, rows = 72;
  const count = (columns + 1) * (rows + 1);
  const position = new Float32Array(count * 3), normal = new Float32Array(count * 3);
  const tint = new Float32Array(count * 3), column = new Float32Array(count);
  const at = (angle: number, latitude: number) => llDirection(angle, latitude).multiplyScalar(llPegasiRadius(angle));
  const along = new Vector3(), across = new Vector3();
  let v = 0;
  for (let i = 0; i <= columns; i++) {
    const t = i / columns, angle = LL_START + (LL_END - LL_START) * t;
    for (let j = 0; j <= rows; j++, v++) {
      const latitude = (j / rows - .5) * 2 * 1.36;
      at(angle, latitude).toArray(position, v * 3);
      along.subVectors(at(angle + .01, latitude), at(angle - .01, latitude));
      across.subVectors(at(angle, latitude + .01), at(angle, latitude - .01));
      across.cross(along).normalize().toArray(normal, v * 3);
      column[v] = Math.cos(latitude) ** 2.2 * Math.min(1, t / .05) * (1 - t) ** .9 * (.34 + .66 * Math.exp(-1.8 * t))
        // Mild clumps, like the uneven arm in the ALMA maps.
        * (1 + .16 * Math.sin(5.3 * angle + 2 * latitude) * Math.sin(2.7 * angle - 5 * latitude));
      const depth = Math.abs(latitude) / 1.36;
      tint.set([.20 + .05 * depth, .72 - .22 * depth, .80 + .02 * depth], v * 3);
    }
  }
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute('jitter', new InstancedBufferAttribute(new Float32Array(SUBPIXELS.flat()), 2));
  geometry.instanceCount = SUBPIXELS.length;
  geometry.setAttribute('position', new BufferAttribute(position, 3));
  geometry.setAttribute('normal3', new BufferAttribute(normal, 3));
  geometry.setAttribute('tint', new BufferAttribute(tint, 3));
  geometry.setAttribute('column', new BufferAttribute(column, 1));
  geometry.setIndex(grid(columns, rows));
  return geometry;
}

function llPegasiStrands(): Strand[] {
  const arm = (from: number, to: number, steps: number, radius: (angle: number) => number) =>
    Array.from({ length: steps + 1 }, (_, i) => {
      const angle = from + (to - from) * i / steps;
      const r = radius(angle);
      return new Vector3(r * Math.cos(angle), r * Math.sin(angle), 0);
    });
  // The gas moving across the line of sight is the spiral ALMA resolves. This slice exists only
  // for a viewer near Earth's direction, so it fades into the shell as the camera moves away.
  const main: Strand = { points: arm(LL_START, LL_END, 520, llPegasiRadius), width: .0115, color: [.46, .95, .92],
    weight: t => .62 * Math.min(1, t / .03) * (1 - t) ** .75 * (.24 + .76 * Math.exp(-2.6 * t)) };
  // Two forks descend toward the main arm in the north-east.
  const fork = (turns: number, outer: number, light: number): Strand => {
    const from = .40 * Math.PI, to = .84 * Math.PI;
    return { width: .0095, color: [.70, 1, .88],
      points: arm(from, to, 40, angle => {
        const t = (angle - from) / (to - from);
        const joined = llPegasiRadius(to + turns * tau);
        return (outer * .1) * (1 - t * t * (3 - 2 * t)) + joined * t * t * (3 - 2 * t);
      }),
      weight: t => light * Math.min(1, t / .22, (1 - t) / .30) };
  };
  return [main, fork(0, 2.35, .42), fork(1, 4.35, .36)];
}

// WR 140. Radii are in units of 45 arcsec. Orbit from Thomas et al. 2021, shells from Lau et al. 2022.
const WR140 = {
  eccentricity: .8993, inclination: 119.07 * Math.PI / 180, periastron: 227.44 * Math.PI / 180,
  node: 353.87 * Math.PI / 180, spacing: 2.67 / 45, phase: .71,
  opening: 40 * Math.PI / 180, anomaly: 135 * Math.PI / 180, shells: 17,
};

function wr140Axis(anomaly: number): Vector3 {
  const { periastron, node, inclination } = WR140;
  const angle = periastron + anomaly;
  const north = Math.cos(node) * Math.cos(angle) - Math.sin(node) * Math.sin(angle) * Math.cos(inclination);
  const east = Math.sin(node) * Math.cos(angle) + Math.cos(node) * Math.sin(angle) * Math.cos(inclination);
  // The dust cone opens from the Wolf-Rayet star toward its companion.
  return new Vector3(east, -north, Math.sin(angle) * Math.sin(inclination));
}

/** Time from periastron in orbits. */
function wr140Time(anomaly: number): number {
  const e = WR140.eccentricity;
  const eccentric = 2 * Math.atan2(Math.sqrt(1 - e) * Math.sin(anomaly / 2), Math.sqrt(1 + e) * Math.cos(anomaly / 2));
  return (eccentric - e * Math.sin(eccentric)) / tau;
}

function wr140Shells(): InstancedBufferGeometry {
  const columns = 84, rows = 104;
  const count = (columns + 1) * (rows + 1);
  const position = new Float32Array(count * 3), age = new Float32Array(count * 3), round = new Float32Array(count * 3);
  const start = new Float32Array(count), rate = new Float32Array(count);
  const { opening, anomaly: limit, spacing, phase, shells } = WR140;
  const orbitPole = new Vector3().crossVectors(wr140Axis(0), wr140Axis(.1)).normalize();
  const at = (anomaly: number, azimuth: number) => {
    const axis = wr140Axis(anomaly);
    const inPlane = new Vector3().crossVectors(orbitPole, axis);
    return axis.multiplyScalar(Math.cos(opening)).addScaledVector(inPlane, Math.sin(opening) * Math.cos(azimuth))
      .addScaledVector(orbitPole, Math.sin(opening) * Math.sin(azimuth));
  };
  const h = .002;
  let v = 0;
  for (let i = 0; i <= columns; i++) {
    // Cluster the grid at the two ends, where most of the dust forms.
    const anomaly = limit * Math.sin((i / columns - .5) * Math.PI);
    const speed = (wr140Time(anomaly + h) - wr140Time(anomaly - h)) / (2 * h);
    const radial = -spacing * speed;
    for (let j = 0; j <= rows; j++, v++) {
      const azimuth = j / rows * tau;
      const direction = at(anomaly, azimuth);
      const byAnomaly = at(anomaly + h, azimuth).sub(at(anomaly - h, azimuth)).divideScalar(2 * h);
      const byAzimuth = at(anomaly, azimuth + h).sub(at(anomaly, azimuth - h)).divideScalar(2 * h);
      direction.toArray(position, v * 3);
      direction.clone().cross(byAzimuth).multiplyScalar(radial).toArray(age, v * 3);
      byAnomaly.cross(byAzimuth).toArray(round, v * 3);
      start[v] = spacing * (phase - wr140Time(anomaly));
      // Dust favours the trailing side of the cone. The exponent is fitted by eye to Webb's dark sectors.
      const trailing = .5 + .5 * Math.cos(azimuth - .88 * Math.PI);
      // Feather the cut ends of the shell.
      const end = Math.min(1, Math.min(i, columns - i) / 5);
      rate[v] = speed * (.05 + .95 * trailing ** 1.6) * 6 * end;
    }
  }
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(position, 3));
  geometry.setAttribute('normalAge', new BufferAttribute(age, 3));
  geometry.setAttribute('normalRound', new BufferAttribute(round, 3));
  geometry.setAttribute('startRadius', new BufferAttribute(start, 1));
  geometry.setAttribute('rate', new BufferAttribute(rate, 1));
  // The extra innermost copy is the shell made during the visit.
  const copies = Array.from({ length: shells + 1 }, (_, i) => i - 1).flatMap(i => SUBPIXELS.map(offset => ({ i, offset })));
  geometry.setAttribute('shell', new InstancedBufferAttribute(Float32Array.from(copies, copy => copy.i), 1));
  geometry.setAttribute('jitter', new InstancedBufferAttribute(new Float32Array(copies.flatMap(copy => [...copy.offset])), 2));
  geometry.instanceCount = copies.length;
  geometry.setIndex(grid(columns, rows));
  return geometry;
}

/** Pa 30 filaments in units of 85 arcsec. */
export function pa30Strands(): Strand[] {
  const rng = new Rng(0x11810806);
  const list: Strand[] = [];
  for (let i = 0; i < 560; i++) {
    const z = 1 - 2 * (i + .5) / 560, azimuth = i * 2.399963 + rng.range(-.25, .25);
    const s = Math.sqrt(1 - z * z);
    const outward = new Vector3(s * Math.cos(azimuth), s * Math.sin(azimuth), z);
    // The 3D survey sampled more receding than approaching filaments.
    if (z > 0 && rng.next() < .16) continue;
    // Filaments converge near the star, with a published scatter of about 7 arcsec.
    const focus = new Vector3(rng.range(-1, 1), rng.range(-1, 1), rng.range(-1, 1)).multiplyScalar(.055);
    focus.addScaledVector(outward, -focus.dot(outward));
    const bright = rng.next() ** 3;
    let r = rng.range(.62, .74);
    // Lengths of 5 to 20 arcsec, sometimes two or three in line.
    for (let piece = 0; piece < 3 && r < .95; piece++) {
      const length = rng.range(.085, .235);
      const end = Math.min(1.07, r + length);
      const from = r, phase = rng.range(0, tau);
      const points = Array.from({ length: 9 }, (_, k) => {
        const radius = from + (end - from) * k / 8;
        return outward.clone().multiplyScalar(radius).addScaledVector(focus, 1 - radius);
      });
      const light = (.09 + .80 * bright) * rng.range(.65, 1);
      list.push({ points, width: rng.range(.0026, .0048), color: [1, .20 + .13 * bright, .12 + .07 * bright],
        weight: t => {
          const radius = from + (end - from) * t;
          return light * Math.sin(Math.PI * Math.min(1, Math.max(0, t))) ** 1.15
            * (.80 + .20 * Math.sin(7 * t + phase)) * Math.min(1, Math.max(0, (1.08 - radius) / .20));
        } });
      r = end + rng.range(.005, .10);
      if (rng.next() < .34) break;
    }
  }
  return list;
}

/** Centre line of the Radio Arc in arcminutes west and north of the anchor, from the 3 and 5 GHz maps. */
const ARC: readonly (readonly [number, number])[] = [[-7.25, -6.9], [-5.6, -4.85], [-4.0, -3.15], [-2.0, -1.45],
  [-.05, .18], [1.75, 1.62], [4.0, 3.30], [6.8, 5.15], [9.0, 6.45]];
function arcPoint(t: number, offset: number, out = new Vector3()): Vector3 {
  const u = Math.max(0, Math.min(1, t)) * (ARC.length - 1);
  const n = Math.min(ARC.length - 2, Math.floor(u)), f = u - n;
  const knot = (i: number) => ARC[Math.max(0, Math.min(ARC.length - 1, i))];
  const [a, b, c, d] = [knot(n - 1), knot(n), knot(n + 1), knot(n + 2)];
  const curve = (k: 0 | 1) => b[k] + .5 * f * (c[k] - a[k] + f * (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]
    + f * (3 * (b[k] - c[k]) + d[k] - a[k])));
  const slope = (k: 0 | 1) => .5 * (c[k] - a[k] + f * (2 * (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k])
    + 3 * f * (3 * (b[k] - c[k]) + d[k] - a[k])));
  const dx = slope(0), dy = slope(1), norm = Math.hypot(dx, dy);
  // Positive offsets lie on the north-eastern side.
  return out.set(curve(0) - offset * dy / norm, curve(1) + offset * dx / norm, 0);
}

export function radioArcStrands(): Strand[] {
  const rng = new Rng(0x0020BEAD);
  const list: Strand[] = [];
  const bundle = (offsets: readonly number[], light: number, from: number, to: number, brightest: number) => {
    for (const offset of offsets) {
      const depth = rng.range(-.085, .085), drift = rng.range(-.07, .07), bow = rng.range(-.05, .05);
      const start = Math.max(0, from + rng.range(-.06, .06)), end = Math.min(1, to + rng.range(-.06, .06));
      const strength = light * rng.range(.62, 1.05), phase = rng.range(0, tau);
      const points = Array.from({ length: 97 }, (_, i) => {
        const t = start + (end - start) * i / 96;
        const point = arcPoint(t, offset + drift * (t - .5) * 2 + bow * Math.sin(Math.PI * t));
        return point.multiplyScalar(ARCMIN).setZ(depth + .03 * Math.sin(2.1 * t + phase));
      });
      list.push({ points, width: rng.range(.0036, .0054), color: light > .6 ? [.50, .46, 1] : [.27, .33, 1],
        weight: t => {
          const s = start + (end - start) * t;
          return strength * Math.min(1, t / .16, (1 - t) / .20) * (.36 + .64 * Math.exp(-(((s - brightest) / .26) ** 2)))
            * (.93 + .07 * Math.sin(9 * s + phase));
        } });
    }
  };
  // Three observed bundles with more than 20 strands. Offsets are in arcminutes.
  bundle([.52, .66, .80, .95, 1.08, 1.24, 1.42, 1.66], .46, .10, .92, .58);
  bundle([-.29, -.17, -.05, .06, .18, .31], .78, .02, .98, .46);
  bundle([-.52, -.68, -.86, -1.02, -1.22, -1.46, -1.76], .36, .12, .86, .52);
  // One south-western strand bends away from the others near 17h46m36s, -28d54'.
  list.push({ width: .0045, color: [.27, .33, 1], points: Array.from({ length: 65 }, (_, i) => {
    const t = .24 + .34 * i / 64;
    const bend = Math.max(0, .37 - t);
    return arcPoint(t, -.60 - 4.4 * bend).multiplyScalar(ARCMIN).setZ(.05);
  }), weight: t => .36 * Math.min(1, t / .2, (1 - t) / .25) });
  return list;
}
