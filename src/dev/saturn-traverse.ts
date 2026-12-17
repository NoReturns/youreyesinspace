// REACH-V18-SATURN-RINGS-S2 development fixture: the ring-plane traversal corridor. Development-only entry point
// (saturn-traverse.html); production index.html does not import it and ordinary builds do not include the page.
//
// Saturn is drawn with the production BodyView, the S1 candidate rings (tables, light, B-ring sector swarms, globe shadow)
// and the S2 corridor (src/render/saturn/near). Every frame is a pure function of the treatment and the presentation clock.
import { AdditiveBlending, BufferAttribute, BufferGeometry, Matrix3, Matrix4, NoToneMapping, Points, Quaternion, ShaderMaterial, SphereGeometry,
  Vector3 } from 'three';
import { Engine } from '../core/Engine';
import { CelestialBody } from '../core/CelestialBody';
import { SOLAR_SYSTEM } from '../data/solarSystem';
import { BodyView, type RenderSettings } from '../render/BodyRenderer';
import { patchGlobeShadow, RingTextures, SaturnRings } from '../render/saturn/SaturnRings';
import { RingTraversal } from '../render/saturn/near/RingTraversal';
import { CORRIDOR, CORRIDOR_OMEGA, TREATMENTS, type TreatmentId } from '../render/saturn/near/treatments';
import { pathPose, planPath } from '../render/saturn/near/choreography';
import { saturnRingsDriftAngle } from '../reach/ReachV18Saturn';
import type { ReachPanoramaContract } from '../reach/ReachPanorama';

const params = new URLSearchParams(location.search);
// Inside the windowed host the treatment is chosen by the recipe key: saturn-rings-traverse-<a|b|c>@1.
const review = /^saturn-rings-traverse-(a|b|c)@\d+$/.exec(params.get('reachEndpointReview') ?? '');
const treatmentId = (params.get('treatment') ?? review?.[1] ?? 'b') as TreatmentId;
if (!(treatmentId in TREATMENTS)) throw new Error('treatment is a, b or c');
const treatment = TREATMENTS[treatmentId];
const swarms = Number(params.get('swarms') ?? '60000');
const shearRate = Number(params.get('shear') ?? '40');
const gain = Number(params.get('gain') ?? '2.6');
const hold = params.get('hold') === '1';
/** L0 renderer: 'field' (S2 corridor) or 'sheet' (the S1 renderer alone, no corridor; comparison baseline). */
const l0 = params.get('l0') === 'sheet' ? 'sheet' : 'field';
if (!Number.isInteger(swarms) || swarms < 0 || swarms > 120_000) throw new Error('swarms: 0 to 120000');
if (params.get('card') === '0') document.documentElement.classList.add('no-card');

const DEG = Math.PI / 180;
const saturnData = SOLAR_SYSTEM.find(b => b.id === 'saturn')!;
const body = new CelestialBody(saturnData);
const SUN_DISTANCE = 1.427e9;
const SUN_ELEVATION = 16 * DEG;
const SECTOR_AZIMUTH = 40 * DEG;
/** The Sun lies at ring-frame azimuth 0; the corridor anchor starts 50 degrees retrograde of it. */
const ANCHOR_AZIMUTH = -CORRIDOR.sunOffset;
/** Camera near plane for metre-scale particles (fixture camera only; production keeps CAMERA_NEAR_KM). */
const NEAR_KM = 2e-7;

const canvas = document.createElement('canvas');
document.body.prepend(canvas);
const engine = new Engine(canvas);
const panorama = (window as unknown as { __reachPanorama?: ReachPanoramaContract }).__reachPanorama;
if (panorama) engine.setPanorama(panorama);
engine.setFov(50);
const renderer = engine.renderer;
const view = new BodyView(body, new SphereGeometry(1, 128, 96), 695_700, renderer.capabilities.getMaxAnisotropy());
view.addTo(engine.scene);
const settings: RenderSettings = { atmospheres: true, clouds: true, rings: true, shadows: true, imagery: false };

// The same seeded faint star background as the S1 fixture (fixture scenery, not a catalogue).
function starfield(): Points {
  let seed = 7;
  const next = () => ((seed = Math.imul(seed ^ (seed >>> 15), 0x2c1b3c6d) + 0x297a2d39 >>> 0) / 4294967296);
  const n = 5000, positions = new Float32Array(n * 3), brightness = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const z = 2 * next() - 1, a = 2 * Math.PI * next(), s = Math.sqrt(1 - z * z);
    positions.set([s * Math.cos(a) * 1e11, z * 1e11, s * Math.sin(a) * 1e11], i * 3);
    brightness[i] = 0.05 + 0.9 * Math.pow(next(), 6);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('brightness', new BufferAttribute(brightness, 1));
  const material = new ShaderMaterial({
    vertexShader: `#include <common>
#include <logdepthbuf_pars_vertex>
attribute float brightness; varying float vB;
void main() { vB = brightness; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); gl_PointSize = 1.6 + 1.2 * brightness;
#include <logdepthbuf_vertex>
}`,
    fragmentShader: `#include <logdepthbuf_pars_fragment>
varying float vB;
void main() {
#include <logdepthbuf_fragment>
vec2 p = gl_PointCoord * 2.0 - 1.0; float a = exp(-3.0 * dot(p, p)); gl_FragColor = vec4(vec3(0.85, 0.9, 1.0) * vB * a, 1.0); }`,
    transparent: true, blending: AdditiveBlending, depthWrite: false,
  });
  const points = new Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = -1;
  return points;
}
const stars = starfield();
if (params.get('stars') !== '0') engine.scene.add(stars);
if (params.get('debug') === '1') engine.useComposer = false;
// Measurement mode: linear output (no tone mapping, no bloom), so transmission and luminance compose linearly.
if (params.get('linear') === '1') { renderer.toneMapping = NoToneMapping; engine.bloom.strength = 0; }

if (!view.surfaceMat) throw new Error('Saturn has no globe material');
const textures = new RingTextures(renderer.capabilities.maxTextureSize);
patchGlobeShadow(view.surfaceMat, textures);
let rings!: SaturnRings;
let corridor: RingTraversal | null = null;
function build(n: number): void {
  corridor?.dispose();
  rings?.dispose(false);
  rings = new SaturnRings(renderer, { swarms: n, shearRate, gain }, textures);
  rings.setGlobe(body.equatorialRadius, 1 - (saturnData.flattening ?? 0));
  rings.setDebug(params.get('debug') === '1');
  engine.scene.add(rings.group);
  corridor = null;
  if (l0 === 'field') {
    corridor = new RingTraversal(rings, treatment, shearRate);
    rings.sheet.visible = false;
    engine.scene.add(corridor.group);
    applyForce();
  }
}
function applyForce(): void {
  corridor?.setForce(params.get('unresolved') === '1', params.get('nofine') === '1', Number(params.get('thick') ?? '-1'),
    params.get('nol1') === '1');
  if (corridor && params.has('dev')) { const [x, y, z] = params.get('dev')!.split(',').map(Number); (corridor.uniforms.uDev.value as { set: (...a: number[]) => void }).set(x, y, z, 0); }
  if (corridor && params.has('wakek')) (corridor.uniforms.uWake.value as { y: number }).y = Number(params.get('wakek'));
  if (params.has('upper')) { const [a, b] = params.get('upper')!.split(',').map(Number); corridor?.setUpper(a, b); }
}
build(swarms);

// Stage 03D-R1: the production plan (the 240 s sequence) and an observation of any length: after the sequence the camera
// drifts (saturnRingsDriftAngle) until the observation ends, then the fixture loops. The observation no longer stretches the
// choreography.
const plan = planPath(treatment, 240);
let observation = Math.max(240, Number(params.get('observation') ?? '240'));
const card = document.getElementById('card')!;
const PHASE: Record<string, string> = {
  approach: 'Approaching the A ring', descent: 'Descending into the ring plane', within: 'Within the ring plane',
  emergence: 'Emerging below the rings', retreat: 'Unlit face, looking back up',
};
function showCard(phase: string, z: number): void {
  const height = Math.abs(z) < 2 ? `${Math.round(Math.abs(z) * 1000).toLocaleString('en-US')} m` : `${Math.round(Math.abs(z)).toLocaleString('en-US')} km`;
  const where = phase === 'within' ? `${height} from the mid-plane` : `${height} ${z >= 0 ? 'above' : 'below'} the rings`;
  card.innerHTML = `<b>SATURN</b> <span class="k">· A ring · S2 ${treatment.name}${l0 === 'sheet' ? ' · S1 renderer only' : ''}</span><br>`
    + `${PHASE[phase]} <span class="k">· ${where}</span><br>`
    + `<span class="k">Radial structure reconstructed; particles, wakes and clumps modeled. ${treatment.disclosure}</span>`;
}

// Presentation clock: the only timing authority.
let clockStart = -1;
let heldAt = Number(params.get('t') ?? '0');
let current = { t: heldAt };
const intervals: number[] = [];
let last = 0, cpuTotal = 0, cpuFrames = 0;
let lastPose = pathPose(treatment, plan, 0);

const _camW = new Vector3(), _sun = new Vector3(), _rel = new Vector3(), _up = new Vector3(), _m = new Matrix4(), _basis = new Matrix3();
const _fw = new Vector3(), _spin = new Quaternion(), _ring = new Vector3();
/** Development: a fixed local-frame camera in place of the path (matched stills and inspection). */
let override: { camera: [number, number, number]; forward: [number, number, number] } | null = null;
function place(t: number): void {
  const p = pathPose(treatment, plan, t);
  if (override) Object.assign(p, override, { up: Math.abs(override.forward[2]) > 0.99 ? [1, 0, 0] : [0, 0, 1] });
  lastPose = p;
  _basis.copy(body.poleBasis);
  body.position.set(0, 0, 0);
  body.spinAngle = ((saturnData as { primeMeridian?: number }).primeMeridian ?? 0) * DEG + 2 * Math.PI * t / body.rotationPeriodS;
  body.rotation.setFromRotationMatrix(_m.setFromMatrix3(body.poleBasis)).multiply(_spin.setFromAxisAngle(new Vector3(0, 1, 0), body.spinAngle));
  // Corridor frame in the ring frame (doubles): anchor azimuth phi; X outward, Y prograde, Z north.
  const phi = ANCHOR_AZIMUTH + CORRIDOR_OMEGA * t, c = Math.cos(phi), s = Math.sin(phi);
  const L = (v: number[]) => [c * v[0] - s * v[1], v[2], -s * v[0] - c * v[1]];
  const cl = p.camera, cr = L(cl);
  _ring.set(CORRIDOR.r0 * c + cr[0], cr[1], -CORRIDOR.r0 * s + cr[2]);
  const f = L(p.forward), u = L(p.up);
  // Stage 03D-R1: the production drift about Saturn's pole after the sequence (prograde: a right-handed turn about ring y).
  const drift = override || params.get('drift') === '0' ? 0 : saturnRingsDriftAngle(t);
  if (drift > 0) {
    const dc = Math.cos(drift), ds = Math.sin(drift), turn = (v: number[]) => [v[0] * dc + v[2] * ds, v[1], -v[0] * ds + v[2] * dc];
    const r = turn([_ring.x, _ring.y, _ring.z]); _ring.set(r[0], r[1], r[2]);
    f.splice(0, 3, ...turn(f)); u.splice(0, 3, ...turn(u));
  }
  _camW.copy(_ring).applyMatrix3(_basis);
  _fw.set(f[0], f[1], f[2]).applyMatrix3(_basis);
  _up.set(u[0], u[1], u[2]).applyMatrix3(_basis);
  _sun.set(Math.cos(SUN_ELEVATION), Math.sin(SUN_ELEVATION), 0).applyMatrix3(_basis).multiplyScalar(SUN_DISTANCE);
  const cam = engine.camera;
  if (Math.abs(cam.fov - 50) > 1e-6) engine.setFov(50);
  if (cam.near !== NEAR_KM) { cam.near = NEAR_KM; cam.updateProjectionMatrix(); }
  cam.position.set(0, 0, 0);
  _m.lookAt(new Vector3(), _fw, _up);
  cam.quaternion.setFromRotationMatrix(_m);
  cam.updateMatrixWorld(true);
  view.update(_camW, cam.quaternion, cam, engine.height, engine.localVerticalFovRad, _sun, 695_700, new Vector3(1, 1, 1), t, settings);
  if (view.rings) view.rings.visible = false;
  _rel.copy(body.position).sub(_camW);
  const sunRel = _sun.clone().sub(_camW);
  rings.update(_rel, _basis, sunRel, t, SECTOR_AZIMUTH);
  corridor?.update(_ring, _basis, sunRel, t, ANCHOR_AZIMUTH, rings.sectorAzimuth, true);
  showCard(p.phase, p.camera[2]);
  current = { t };
}

function frame(now: number): void {
  requestAnimationFrame(frame);
  if (clockStart < 0) clockStart = now;
  if (last) intervals.push(now - last);
  if (intervals.length > 20_000) intervals.splice(0, 10_000);
  last = now;
  const begin = performance.now();
  place(hold ? heldAt : (heldAt + (now - clockStart) / 1000) % observation);
  engine.render();
  cpuTotal += performance.now() - begin;
  cpuFrames++;
}

/** Automation surface for the headless tools. */
const api = {
  treatment: treatmentId, l0, swarms, plan,
  seek(t: number) { heldAt = t; place(t); return true; },
  look(camera: [number, number, number] | null, forward?: [number, number, number]) {
    override = camera ? { camera, forward: forward! } : null; place(current.t); return true; },
  pose: () => ({ ...lastPose, local: corridor ? corridor.cameraLocal.toArray() : null }),
  bins: () => corridor?.bins ?? null,
  cells: () => corridor?.cells.map(c => ({ ...c })) ?? null,
  clearance() { place(current.t); return corridor?.clearance(renderer, engine.camera) ?? null; },
  setForce(unresolved: boolean, noFine: boolean, thick: number, noL1: boolean) { corridor?.setForce(unresolved, noFine, thick, noL1); return true; },
  setBackground(level: number) { renderer.setClearColor(level === 0 ? 0x000000 : (Math.round(level * 255) * 0x010101), 1); stars.visible = level === 0; return level; },
  rebuild(n: number) { build(n); return corridor?.allocation() ?? null; },
  stats() {
    const info = renderer.info;
    const sorted = intervals.slice().sort((a, b) => a - b), q = (p: number) => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))] ?? 0;
    return {
      frames: intervals.length, p50: q(0.5), p95: q(0.95), p99: q(0.99), max: sorted[sorted.length - 1] ?? 0,
      over50: intervals.filter(x => x > 50).length, cpuMs: cpuFrames ? cpuTotal / cpuFrames : 0,
      calls: info.render.calls, geometries: info.memory.geometries, textures: info.memory.textures, programs: info.programs?.length ?? 0,
      allocation: { ...rings.allocation(), ...(corridor?.allocation() ?? {}) }, current,
      backend: (() => { const gl = renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info');
        return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER); })(),
      size: [engine.width, engine.height, engine.pixelRatio], observation, sequence: plan.total,
    };
  },
  resetStats() { intervals.length = 0; cpuTotal = 0; cpuFrames = 0; last = 0; return true; },
  async gpuTime(n = 30): Promise<number | null> {
    const gl = renderer.getContext() as WebGL2RenderingContext, ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
    if (!ext) return null;
    const samples: number[] = [];
    for (let i = 0; i < n; i++) {
      const query = gl.createQuery()!;
      gl.beginQuery(ext.TIME_ELAPSED_EXT, query);
      engine.render();
      gl.endQuery(ext.TIME_ELAPSED_EXT);
      await new Promise(r => setTimeout(r, 30));
      for (let k = 0; k < 50 && !gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE); k++) await new Promise(r => setTimeout(r, 10));
      if (!gl.getParameter(ext.GPU_DISJOINT_EXT) && gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE))
        samples.push(gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6);
      gl.deleteQuery(query);
    }
    samples.sort((a, b) => a - b);
    return samples.length ? samples[Math.floor(samples.length / 2)] : null;
  },
  ready: false,
};
(window as unknown as { __saturn: typeof api }).__saturn = api;

async function start(): Promise<void> {
  if (review) {
    try {
      const config = await (await fetch('/__reach_timing/config.json', { cache: 'no-store' })).json();
      for (const set of Object.values(config.ruleSets ?? {}) as { destinationOverrides?: Record<string, { observationSeconds?: number[] }> }[]) {
        const o = set.destinationOverrides?.saturn?.observationSeconds?.[0];
        if (typeof o === 'number') observation = Math.max(240, o);
      }
    } catch { /* default observation */ }
  }
  // Prepare every program (including the near-field ones, by placing the camera in the layer) before the first visible frame.
  place(plan.tMid);
  await renderer.compileAsync(engine.scene, engine.camera).catch(() => {});
  engine.render();
  place(heldAt);
  engine.render();
  document.getElementById('loader')!.classList.add('done');
  api.ready = true;
  requestAnimationFrame(frame);
}
void start();
