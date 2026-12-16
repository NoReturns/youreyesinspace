// REACH-V18-STELLAR-PHOTOSPHERE-S1 development fixture. Development-only entry point (stellar-photosphere.html); the
// production index.html does not import this module, and ordinary builds do not include stellar-photosphere.html.
//
// It draws Barnard's Star as production builds it (catalogue, Universe.system, BodyView, corona, post-processing and
// panorama contract) with either the production photosphere (control) or the S1 candidate photosphere. Every frame is
// a pure function of the fixture, the mode and the presentation clock.
import { AdditiveBlending, BufferAttribute, BufferGeometry, Matrix4, Points, Quaternion, ShaderMaterial, SphereGeometry,
  Vector3 } from 'three';
import { Engine } from '../core/Engine';
import { Universe } from '../core/Universe';
import { StarCatalog } from '../data/StarCatalog';
import { BodyView, type RenderSettings } from '../render/BodyRenderer';
import { StellarPhotosphere } from '../render/stellar/StellarPhotosphere';
import { BARNARD_PHOTOSPHERE } from '../render/stellar/PhotosphereProfile';
import { REACH_NEARBY_OBSERVATION_RADII, reachStarVisualDrift } from '../reach/ReachDestinations';
import type { ReachPanoramaContract } from '../reach/ReachPanorama';

const params = new URLSearchParams(location.search);
// Inside the windowed host the review is chosen by the recipe key: stellar-photosphere-<mode>@1.
const review = /^stellar-photosphere-(control|candidate|inspect)@\d+$/.exec(params.get('reachEndpointReview') ?? '');
const mode = (params.get('mode') ?? (review ? (review[1] === 'control' ? 'control' : 'candidate') : 'candidate')) as 'control' | 'candidate';
const FIXTURES = ['barnard-arrival', 'barnard-approach', 'barnard-observe', 'barnard-inspect', 'barnard-limb',
  'barnard-pole', 'barnard-seam'] as const;
type Fixture = typeof FIXTURES[number];
const tourName = params.get('tour') ?? (review ? (review[1] === 'inspect' ? 'inspect' : 'review') : null);
const hold = params.get('hold') === '1';
// Diagnostic only: draw the candidate at another effective temperature (the control always uses the catalogue value).
const teff = params.has('teff') ? Number(params.get('teff')) : null;
if (teff !== null && !(teff >= 2000 && teff <= 12000)) throw new Error('teff: 2000 to 12000 K');
const limbPlasma = params.has('limb') ? Number(params.get('limb')) : BARNARD_PHOTOSPHERE.presentation.limbPlasma;
if (mode !== 'control' && mode !== 'candidate') throw new Error('mode is control or candidate');
if (!(limbPlasma >= 0 && limbPlasma <= 3)) throw new Error('limb: 0 to 3');
if (params.get('card') === '0') document.documentElement.classList.add('no-card');

const DEG = Math.PI / 180;
const BARNARD = 'c80155';
/** Simulation epoch of the fixture (hours since J2000, 2026-12-16). The production surface clock runs at rate 1. */
const EPOCH_H = 236_328;

// ---------------------------------------------------------------------------------------------------------------------
// Poses in Barnard's body frame (pole +Y), in stellar radii. The observation pose is production's: 7.22 radii, 50 degree
// vertical field, star centred (REACH_NEARBY_OBSERVATION_RADII, ReachVoyageDirector goToVantage). Production's arrival
// direction depends on the route; the fixture uses one fixed direction that shows the first active region.
interface Pose { camera: Vector3; target: Vector3; fov: number }
const bodyDir = (latDeg: number, lonDeg: number) => new Vector3(
  Math.cos(latDeg * DEG) * Math.cos(lonDeg * DEG), Math.sin(latDeg * DEG), -Math.cos(latDeg * DEG) * Math.sin(lonDeg * DEG));
const VIEW = bodyDir(9, -14);
const OBSERVE = REACH_NEARBY_OBSERVATION_RADII;
const ARRIVAL = 60;
export const APPROACH_S = 45;
const smoother = (x: number) => { const s = Math.min(1, Math.max(0, x)); return s * s * s * (s * (6 * s - 15) + 10); };

export function pose(fixture: Fixture, t: number): Pose {
  const origin = new Vector3();
  switch (fixture) {
    case 'barnard-arrival': return { camera: VIEW.clone().multiplyScalar(ARRIVAL), target: origin, fov: 50 };
    case 'barnard-approach': {
      const d = Math.exp(Math.log(ARRIVAL) + (Math.log(OBSERVE) - Math.log(ARRIVAL)) * smoother(t / APPROACH_S));
      return { camera: VIEW.clone().multiplyScalar(d), target: origin, fov: 50 };
    }
    case 'barnard-observe': return { camera: VIEW.clone().multiplyScalar(OBSERVE), target: origin, fov: 50 };
    case 'barnard-inspect': {
      // Diagnostic only: 0.45 radii above the first active region, looking obliquely across it.
      const spot = bodyDir(18, -24);
      const camera = bodyDir(12, -36).multiplyScalar(1.45);
      return { camera, target: spot, fov: 50 };
    }
    case 'barnard-limb': {
      // Diagnostic only: the limb grazes the middle of a 24 degree field from 2.4 radii.
      const camera = bodyDir(4, -50).multiplyScalar(2.4);
      const toward = camera.clone().negate().normalize();
      const side = new Vector3(0, 1, 0).cross(toward).normalize();
      const tangent = Math.asin(1 / 2.4);
      const target = camera.clone().add(toward.multiplyScalar(Math.cos(tangent)).addScaledVector(side, Math.sin(tangent)).multiplyScalar(2.4));
      return { camera, target, fov: 24 };
    }
    // Diagnostic only: the sphere mesh's pole and its longitude seam (three's SphereGeometry closes at body -X).
    case 'barnard-pole': return { camera: bodyDir(80, 30).multiplyScalar(1.6), target: new Vector3(0, 1, 0), fov: 50 };
    case 'barnard-seam': return { camera: bodyDir(8, 172).multiplyScalar(1.6), target: bodyDir(0, 180), fov: 50 };
  }
}

/** The windowed review: approach, then sustained observation, looping at the observation time. */
function reviewAt(seconds: number, observation: number): { fixture: Fixture; t: number } {
  if (tourName === 'inspect') {
    const c = seconds % 120;
    return { fixture: c < 30 ? 'barnard-observe' : c < 75 ? 'barnard-inspect' : 'barnard-limb', t: c };
  }
  const c = seconds % (APPROACH_S + Math.max(observation, 60));
  return c < APPROACH_S ? { fixture: 'barnard-approach', t: c } : { fixture: 'barnard-observe', t: c };
}

// ---------------------------------------------------------------------------------------------------------------------
const canvas = document.createElement('canvas');
document.body.prepend(canvas);
const engine = new Engine(canvas);
const panorama = (window as unknown as { __reachPanorama?: ReachPanoramaContract }).__reachPanorama;
if (panorama) engine.setPanorama(panorama);
engine.setFov(50);
const renderer = engine.renderer;
const settings: RenderSettings = { atmospheres: true, clouds: true, rings: true, shadows: true, imagery: false };

// A fixed, seeded background of faint stars, identical in both modes (fixture scenery, not a catalogue).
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

const card = document.getElementById('card')!;
const LABELS: Record<Fixture, string> = {
  'barnard-arrival': 'Arrival, 60 stellar radii',
  'barnard-approach': 'Approach to the observation distance',
  'barnard-observe': 'Reach observation, 7.2 stellar radii',
  'barnard-inspect': 'Close inspection (diagnostic), 0.45 radii above an active region',
  'barnard-limb': 'Grazing limb (diagnostic)',
  'barnard-pole': 'Rotation pole (diagnostic)',
  'barnard-seam': 'Mesh longitude seam (diagnostic)',
};

// Built in start(), once the catalogue has loaded.
let view!: BodyView;
let candidate: StellarPhotosphere | null = null;
let sphere!: SphereGeometry;
let temperatureK = 0;

function buildCandidate(): void {
  candidate?.dispose();
  const presentation: Record<string, unknown> = { ...BARNARD_PHOTOSPHERE.presentation, limbPlasma };
  // Diagnostic overrides of numeric presentation controls: p.<name>=<value>.
  for (const [key, value] of params) {
    if (!key.startsWith('p.')) continue;
    const name = key.slice(2);
    if (typeof presentation[name] !== 'number' || !Number.isFinite(Number(value))) throw new Error('Unknown control ' + key);
    presentation[name] = Number(value);
  }
  const profile = { ...BARNARD_PHOTOSPHERE, presentation: presentation as unknown as typeof BARNARD_PHOTOSPHERE.presentation };
  candidate = new StellarPhotosphere(view, profile, sphere, teff ?? temperatureK);
  candidate.attach();
}

function showCard(fixture: Fixture): void {
  const t = `${Math.round(temperatureK / 10) * 10}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const motion = mode === 'control' ? 'Production surface (control)'
    : 'Surface: illustrative. Real granulation is far finer and fainter. Motion: illustrative convective flow, accelerated.';
  card.innerHTML = `<b>BARNARD’S STAR</b> <span class="k">· ${mode === 'control' ? 'control' : 'S1 candidate'} · Red dwarf, M4 V · about ${t} K</span>`
    + `<br>${LABELS[fixture]}<br><span class="k">${motion}</span>`;
}

// Presentation clock: the only timing authority. Seconds since the review started, or a held value for captures.
let observation = Number(params.get('observation') ?? '240');
let clockStart = -1;
let heldAt = Number(params.get('t') ?? '0');
let current: { fixture: Fixture; t: number; clock?: number } = { fixture: (params.get('fixture') ?? 'barnard-observe') as Fixture, t: heldAt };
if (!FIXTURES.includes(current.fixture)) throw new Error('Unknown fixture');
const intervals: number[] = [];
let last = 0, cpuTotal = 0, cpuFrames = 0;

const _cam = new Vector3(), _target = new Vector3(), _up = new Vector3(), _m = new Matrix4(), _spin = new Quaternion();
const _white = new Vector3(1, 1, 1);
function place(fixture: Fixture, poseT: number, t = poseT): void {
  const body = view.body;
  const p = pose(fixture, poseT);
  body.position.set(0, 0, 0);
  // The star's catalogue spin on the fixture clock (its period is days, so this is nearly still).
  body.spinAngle = 2 * Math.PI * t / body.rotationPeriodS;
  body.rotation.setFromRotationMatrix(_m.setFromMatrix3(body.poleBasis))
    .multiply(_spin.setFromAxisAngle(new Vector3(0, 1, 0), body.spinAngle));
  const R = body.radius;
  _cam.copy(p.camera).multiplyScalar(R).applyQuaternion(body.rotation);
  _target.copy(p.target).multiplyScalar(R).applyQuaternion(body.rotation);
  _up.set(0, 1, 0).applyQuaternion(body.rotation);
  const cam = engine.camera;
  if (Math.abs(cam.fov - p.fov) > 1e-6) engine.setFov(p.fov);
  cam.position.set(0, 0, 0);
  _m.lookAt(_cam, _target, _up);
  cam.quaternion.setFromRotationMatrix(_m);
  cam.updateMatrixWorld(true);
  view.update(_cam, cam.quaternion, cam, engine.height, engine.localVerticalFovRad, body.position, R, _white,
    EPOCH_H + t / 3600, settings);
  // Production's Reach star presentation (main.ts), on the fixture clock instead of the wall clock.
  const [dx, dy, dz] = reachStarVisualDrift(t);
  const su = view.surfaceMat!.uniforms, cu = view.coronaMat!.uniforms;
  su.uIntensity.value = 0.75; su.uDrift.value.set(dx, dy, dz); su.uMotionStrength.value = 0.6; su.uColorWarmth.value = 0;
  cu.uDrift.value.set(dx, dy, dz); cu.uMotionStrength.value = 0.2; cu.uColorWarmth.value = 0;
  candidate?.update(t);
  showCard(fixture);
  current = { fixture, t: poseT, clock: t };
}

function frame(now: number): void {
  requestAnimationFrame(frame);
  if (clockStart < 0) clockStart = now;
  if (last) intervals.push(now - last);
  if (intervals.length > 20_000) intervals.splice(0, 10_000);
  last = now;
  const begin = performance.now();
  if (!hold) {
    const seconds = (now - clockStart) / 1000;
    // The presentation clock keeps running through the review loop: the surface never restarts.
    if (tourName) { const s = reviewAt(seconds, observation); place(s.fixture, s.t, seconds); }
    else place(current.fixture, heldAt + seconds);
  } else place(current.fixture, heldAt);
  engine.render();
  cpuTotal += performance.now() - begin;
  cpuFrames++;
}

/** Disc statistics read straight from the drawing buffer (call right after a render, in the same task). */
function discStats(): { mean: number; std: number; r: number; g: number; b: number; hash: string } {
  const gl = renderer.getContext();
  const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
  const px = new Uint8Array(w * h * 4);
  gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
  // Centre square inside the disc at the observation pose (disc radius is 15% of the height).
  const half = Math.floor(h * 0.09), cx = w >> 1, cy = h >> 1;
  let n = 0, s = 0, s2 = 0, r = 0, g = 0, b = 0, hsh = 2166136261;
  const lin = (c: number) => { const x = c / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
  for (let y = cy - half; y < cy + half; y++) for (let x = cx - half; x < cx + half; x++) {
    const i = (y * w + x) * 4;
    const l = 0.2126 * lin(px[i]) + 0.7152 * lin(px[i + 1]) + 0.0722 * lin(px[i + 2]);
    n++; s += l; s2 += l * l; r += px[i]; g += px[i + 1]; b += px[i + 2];
  }
  for (let i = 0; i < px.length; i += 7) hsh = Math.imul(hsh ^ px[i], 16777619);
  const mean = s / n;
  return { mean, std: Math.sqrt(Math.max(0, s2 / n - mean * mean)), r: r / n, g: g / n, b: b / n, hash: (hsh >>> 0).toString(16) };
}

/** Automation surface for the headless tools. */
const api = {
  mode, fixtures: FIXTURES, limbPlasma,
  /** Hold the clock at fixture time t. */
  seek(fixture: Fixture, t: number) { if (!FIXTURES.includes(fixture)) throw new Error('Unknown fixture'); current.fixture = fixture; heldAt = t; return true; },
  /** Render the held pose now and return disc statistics. */
  sample(fixture: Fixture, t: number) { api.seek(fixture, t); place(fixture, t); engine.render(); return discStats(); },
  body: () => ({ id: view.body.id, name: view.body.data.name, radiusKm: view.body.radius, temperatureK,
    rotationPeriodS: view.body.rotationPeriodS, observationRadii: OBSERVE }),
  /** Replace the candidate (lifecycle). */
  rebuild() { if (mode !== 'candidate') throw new Error('control mode'); buildCandidate(); return true; },
  drop() { candidate?.dispose(); candidate = null; return true; },
  setDetailBias(bias: number) { candidate?.setDetailBias(bias); return true; },
  stats() {
    const info = renderer.info;
    const sorted = intervals.slice().sort((a, b) => a - b), q = (p: number) => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))] ?? 0;
    return {
      frames: intervals.length, p50: q(0.5), p95: q(0.95), p99: q(0.99), max: sorted[sorted.length - 1] ?? 0,
      over50: intervals.filter(x => x > 50).length, cpuMs: cpuFrames ? cpuTotal / cpuFrames : 0,
      calls: info.render.calls, triangles: info.render.triangles, geometries: info.memory.geometries, textures: info.memory.textures,
      programs: info.programs?.length ?? 0, allocation: candidate?.allocation() ?? null, current,
      backend: (() => { const gl = renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info');
        return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER); })(),
      size: [engine.width, engine.height, engine.pixelRatio], observation, tour: tourName, prepareMs,
    };
  },
  resetStats() { intervals.length = 0; cpuTotal = 0; cpuFrames = 0; last = 0; return true; },
  /** Rendered GPU time of one frame, where EXT_disjoint_timer_query_webgl2 exists (ms), median of n frames. */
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
let prepareMs = 0;
(window as unknown as { __photosphere: typeof api }).__photosphere = api;

async function start(): Promise<void> {
  // Inside the host, the observation time comes from the timing profile written by the Destination Planner.
  if (review) {
    try {
      const config = await (await fetch('/__reach_timing/config.json', { cache: 'no-store' })).json();
      for (const set of Object.values(config.ruleSets ?? {}) as { destinationOverrides?: Record<string, { observationSeconds?: number[] }> }[]) {
        const o = set.destinationOverrides?.['star:c80155']?.observationSeconds?.[0];
        if (typeof o === 'number') observation = o;
      }
    } catch { /* default observation */ }
  }
  const catalog = await StarCatalog.load(import.meta.env.BASE_URL);
  const star = new Universe(catalog).system(BARNARD).star;
  if (star.data.appearance.kind !== 'star') throw new Error('Barnard’s Star is not drawn as a star');
  temperatureK = star.data.appearance.temperature;
  sphere = new SphereGeometry(1, 128, 96);
  view = new BodyView(star, sphere, star.radius, renderer.capabilities.getMaxAnisotropy());
  view.addTo(engine.scene);
  if (mode === 'candidate') buildCandidate();
  // Prepare every program before the first visible frame (loading policy: prepare, then reveal).
  const begin = performance.now();
  place(current.fixture, heldAt);
  // Engine's own preparation compiles for the composer's render target, as production does.
  await (engine.prepareScenePrograms() ?? renderer.compileAsync(engine.scene, engine.camera)).catch(() => {});
  engine.render();
  prepareMs = performance.now() - begin;
  document.getElementById('loader')!.classList.add('done');
  api.ready = true;
  requestAnimationFrame(frame);
}
void start();
