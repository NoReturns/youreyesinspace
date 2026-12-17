// REACH-V18-SATURN-RINGS-S1 development fixture. Development-only entry point (saturn-rings.html); the production
// index.html does not import this module, and ordinary builds do not include saturn-rings.html.
//
// It draws Saturn with the production BodyView, either with its production rings (control) or with the S1 candidate rings
// (src/render/saturn). Every frame is a pure function of the fixture, the mode and the presentation clock.
import { AdditiveBlending, BufferAttribute, BufferGeometry, Matrix3, Matrix4, Points, Quaternion, ShaderMaterial, SphereGeometry,
  Vector3 } from 'three';
import { Engine } from '../core/Engine';
import { CelestialBody } from '../core/CelestialBody';
import { SOLAR_SYSTEM } from '../data/solarSystem';
import { BodyView, type RenderSettings } from '../render/BodyRenderer';
import { L1_SECTOR, patchGlobeShadow, RingTextures, SaturnRings } from '../render/saturn/SaturnRings';
import type { ReachPanoramaContract } from '../reach/ReachPanorama';

const params = new URLSearchParams(location.search);
// Inside the windowed host the review is chosen by the recipe key: saturn-rings-<mode>@1.
const review = /^saturn-rings-(control|candidate|transition|candidate-only)@\d+$/.exec(params.get('reachEndpointReview') ?? '');
const mode = (params.get('mode') ?? (review ? (review[1] === 'control' ? 'control' : 'candidate') : 'candidate')) as 'control' | 'candidate';
const FIXTURES = ['saturn-default', 'saturn-wide', 'saturn-division', 'saturn-shadow', 'saturn-backlit', 'saturn-edge', 'saturn-edge0',
  'saturn-graze', 'saturn-transition'] as const;
type Fixture = typeof FIXTURES[number];
const tourName = params.get('tour') ?? (review ? (review[1] === 'transition' ? 'transition' : 'review') : null);
const swarms = Number(params.get('swarms') ?? '60000');
const shearRate = Number(params.get('shear') ?? '40');
const gain = Number(params.get('gain') ?? '2.6');
const hold = params.get('hold') === '1';
if (mode !== 'control' && mode !== 'candidate') throw new Error('mode is control or candidate');
if (!Number.isInteger(swarms) || swarms < 0 || swarms > 120_000) throw new Error('swarms: 0 to 120000 (S1 ceiling)');
if (!(shearRate >= 0 && shearRate <= 200) || !(gain > 0 && gain < 20)) throw new Error('Invalid shear or gain');
if (params.get('card') === '0') document.documentElement.classList.add('no-card');

const DEG = Math.PI / 180;
const saturnData = SOLAR_SYSTEM.find(b => b.id === 'saturn')!;
const body = new CelestialBody(saturnData);
const R = body.radius;
/** Saturn-Sun distance for the fixture (9.54 au). Light geometry is set per fixture in the ring frame. */
const SUN_DISTANCE = 1.427e9;

interface Pose { camera: Vector3; target: Vector3; up: Vector3; fov: number; sunElevation: number; sunAzimuth: number; sector: number }
const ring = (r: number, azimuth: number, height = 0) => new Vector3(r * Math.cos(azimuth), height, -r * Math.sin(azimuth));
const turn = (v: Vector3, angle: number) => v.applyAxisAngle(new Vector3(0, 1, 0), angle);
const fromAngles = (distance: number, elevation: number, azimuth: number) =>
  ring(distance * Math.cos(elevation), azimuth, distance * Math.sin(elevation));
const OMEGA_SECTOR = Math.sqrt(37_931_207 / L1_SECTOR.centre ** 3);
const SECTOR_AZIMUTH = 40 * DEG;
const SUN_ELEVATION = 16 * DEG;

/** Transition cycle: 90 s down to 220 km above the sector and back up to 40,000 km, with short holds at each end. */
export function transitionAltitude(t: number): number {
  const c = ((t % 90) + 90) % 90;
  const s = (x: number) => x * x * x * (x * (6 * x - 15) + 10);
  const k = c < 5 ? 0 : c < 40 ? s((c - 5) / 35) : c < 50 ? 1 : c < 85 ? 1 - s((c - 50) / 35) : 0;
  return Math.exp(Math.log(40_000) + (Math.log(220) - Math.log(40_000)) * k);
}

/** Camera and light of each fixture in Saturn's ring frame (x, pole, z) at fixture time t (s). */
export function pose(fixture: Fixture, t: number): Pose {
  const up = new Vector3(0, 1, 0), origin = new Vector3();
  const base = { up, fov: 50, sunElevation: SUN_ELEVATION, sunAzimuth: 0, sector: SECTOR_AZIMUTH };
  // The sector and anything that co-orbits it turn at the Keplerian rate of the sector centre.
  const orbit = OMEGA_SECTOR * t;
  switch (fixture) {
    case 'saturn-default': {
      // As the Reach arrives: four radii out, along the Sun direction lifted by a quarter of the pole, slowly orbiting.
      const sun = ring(1, 0, 0).multiplyScalar(Math.cos(SUN_ELEVATION)).setY(Math.sin(SUN_ELEVATION));
      const view = sun.addScaledVector(up, 0.25).normalize();
      return { ...base, camera: turn(view, 0.012 * t).multiplyScalar(4 * R), target: origin };
    }
    case 'saturn-wide': return { ...base, camera: turn(fromAngles(322_000, 24 * DEG, 35 * DEG), 0.004 * t), target: origin };
    case 'saturn-division': {
      const target = ring(123_500, 28 * DEG);
      const outward = ring(1, 28 * DEG);
      const camera = target.clone().addScaledVector(outward, 44_000 * Math.cos(38 * DEG)).add(new Vector3(0, 44_000 * Math.sin(38 * DEG), 0));
      return { ...base, camera: turn(camera, 0.0015 * t), target: turn(target, 0.0015 * t) };
    }
    case 'saturn-shadow': return { ...base, camera: turn(fromAngles(300_000, 22 * DEG, 150 * DEG), 0.003 * t), target: origin };
    case 'saturn-backlit': return { ...base, camera: turn(fromAngles(320_000, -18 * DEG, 165 * DEG), 0.003 * t), target: origin };
    case 'saturn-edge': return { ...base, fov: 30, camera: turn(fromAngles(330_000, 0.35 * DEG, 75 * DEG), 0.002 * t), target: origin };
    case 'saturn-edge0': return { ...base, fov: 30, camera: turn(fromAngles(330_000, 0, 75 * DEG), 0.002 * t), target: origin };
    case 'saturn-graze': {
      // 320 km above the B ring, behind the sector centre, looking ahead along the orbit and a little down and outward.
      const az = SECTOR_AZIMUTH - 0.62 * DEG + orbit;
      const camera = ring(104_820, az, 320);
      const target = ring(105_150, az + 0.5 * DEG, 0);
      return { ...base, camera, target };
    }
    case 'saturn-transition': {
      const h = transitionAltitude(t), az = SECTOR_AZIMUTH + orbit;
      const centre = ring(L1_SECTOR.centre, az);
      const ahead = new Vector3(-Math.sin(az), 0, -Math.cos(az)), outward = ring(1, az);
      // Look down 36 degrees, along the orbit and a little outward, at the sector centre.
      const dir = ahead.clone().multiplyScalar(Math.cos(36 * DEG) * 0.94).addScaledVector(outward, Math.cos(36 * DEG) * 0.34)
        .add(new Vector3(0, -Math.sin(36 * DEG), 0)).normalize();
      return { ...base, camera: centre.clone().addScaledVector(dir, -h / Math.sin(36 * DEG)), target: centre };
    }
  }
}

/** The windowed review: fixtures in turn, scaled to the observation time. */
const TOUR: readonly [Fixture, number, number][] = [
  // fixture, share of the observation, fixture clock at its start
  ['saturn-default', 30, 0], ['saturn-wide', 22, 0], ['saturn-division', 24, 0], ['saturn-shadow', 20, 0], ['saturn-backlit', 20, 0],
  ['saturn-edge', 18, 0], ['saturn-graze', 40, 0], ['saturn-transition', 90, 0],
];
function tourAt(seconds: number, observation: number): { fixture: Fixture; t: number; fade: number } {
  if (tourName === 'transition') return { fixture: 'saturn-transition', t: seconds, fade: 1 };
  const total = TOUR.reduce((s, x) => s + x[1], 0), scale = Math.max(1, observation / total);
  let c = seconds % (total * scale);
  for (const [fixture, share, start] of TOUR) {
    const span = share * scale;
    if (c < span) {
      const fade = Math.min(1, c / 0.8, (span - c) / 0.8);
      return { fixture, t: start + (fixture === 'saturn-transition' ? c * 90 / span : c), fade };
    }
    c -= span;
  }
  return { fixture: 'saturn-default', t: 0, fade: 1 };
}

// ---------------------------------------------------------------------------------------------------------------------
const canvas = document.createElement('canvas');
document.body.prepend(canvas);
const engine = new Engine(canvas);
const panorama = (window as unknown as { __reachPanorama?: ReachPanoramaContract }).__reachPanorama;
if (panorama) engine.setPanorama(panorama);
engine.setFov(50);
const renderer = engine.renderer;
const view = new BodyView(body, new SphereGeometry(1, 128, 96), 695_700, renderer.capabilities.getMaxAnisotropy());
view.addTo(engine.scene);
// Development (Stage 03D-R1 halo diagnosis): atmos=0 hides the atmosphere shell, limb=0 the globe shader's limb term.
const settings: RenderSettings = { atmospheres: params.get('atmos') !== '0', clouds: true, rings: true, shadows: true, imagery: false };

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
if (params.get('debug') === '1') engine.useComposer = false;

let textures: RingTextures | null = null;
let candidate: SaturnRings | null = null;
function buildCandidate(n: number): void {
  candidate?.dispose(false);
  textures ??= new RingTextures(renderer.capabilities.maxTextureSize);
  candidate = new SaturnRings(renderer, { swarms: n, shearRate, gain }, textures);
  candidate.setGlobe(body.equatorialRadius, 1 - (saturnData.flattening ?? 0));
  candidate.setDebug(params.get('debug') === '1');
  if (params.has('l1share') || params.has('l1content') || params.has('l1light'))
    candidate.setShare(Number(params.get('l1share') ?? '0.6'), Number(params.get('l1content') ?? '2'), Number(params.get('l1light') ?? '1'));
  candidate.setNeutral(params.get('l1neutral') === '1');
  if (params.has('l1tone')) candidate.setTone(Number(params.get('l1tone')));
  if (params.get('l1hide') === '1' && candidate.swarms) candidate.swarms.visible = false;
  engine.scene.add(candidate.group);
}
if (mode === 'candidate') {
  if (!view.surfaceMat) throw new Error('Saturn has no globe material');
  if (params.get('limb') === '0') view.surfaceMat.uniforms.uAtmDensity.value = 0;
  textures = new RingTextures(renderer.capabilities.maxTextureSize);
  patchGlobeShadow(view.surfaceMat, textures);
  buildCandidate(swarms);
}

const card = document.getElementById('card')!;
const LABELS: Record<Fixture, string> = {
  'saturn-default': 'Reach arrival composition, four radii out',
  'saturn-wide': 'The whole ring system',
  'saturn-division': 'Cassini Division and Encke gap',
  'saturn-shadow': 'Saturn’s shadow across the rings',
  'saturn-backlit': 'Unlit face: thin rings glow, the dense B ring goes dark',
  'saturn-edge': 'Nearly edge-on (0.35°)',
  'saturn-edge0': 'Exactly edge-on',
  'saturn-graze': 'Above the B ring, 320 km from the ring plane',
  'saturn-transition': 'Descending into the B ring and back out',
};
function showCard(fixture: Fixture, altitude: number | null): void {
  const motion = mode === 'control' ? 'Production rings (control)'
    : `Radial structure: reconstructed from Cassini-era profiles. Particle swarms: modeled; clumps enlarged, shear shown ${shearRate}× faster.`;
  card.innerHTML = `<b>SATURN</b> <span class="k">· ${mode === 'control' ? 'control' : 'S1 candidate'}</span><br>${LABELS[fixture]}`
    + (altitude !== null ? ` <span class="k">· ${Math.round(altitude).toLocaleString('en-US')} km above the rings</span>` : '')
    + `<br><span class="k">${motion}</span>`;
}

// Presentation clock: the only timing authority. Seconds since the review started, or a held value for captures.
let observation = Number(params.get('observation') ?? '240');
let clockStart = -1;
let heldAt = Number(params.get('t') ?? '0');
let current: { fixture: Fixture; t: number; fade: number } = { fixture: (params.get('fixture') ?? 'saturn-default') as Fixture, t: heldAt, fade: 1 };
if (!FIXTURES.includes(current.fixture)) throw new Error('Unknown fixture');
const intervals: number[] = [];
let last = 0, cpuTotal = 0, cpuFrames = 0, background = 0;

const _cam = new Vector3(), _sun = new Vector3(), _rel = new Vector3(), _up = new Vector3(), _m = new Matrix4(), _basis = new Matrix3();
const _spin = new Quaternion();
function place(fixture: Fixture, t: number, fade: number): void {
  const p = pose(fixture, t);
  _basis.copy(body.poleBasis);
  const toWorld = (v: Vector3) => v.applyMatrix3(_basis);
  body.position.set(0, 0, 0);
  // Saturn's spin as the catalogue gives it, on the fixture clock.
  body.spinAngle = ((saturnData as { primeMeridian?: number }).primeMeridian ?? 0) * DEG + 2 * Math.PI * t / body.rotationPeriodS;
  body.rotation.setFromRotationMatrix(_m.setFromMatrix3(body.poleBasis)).multiply(_spin.setFromAxisAngle(new Vector3(0, 1, 0), body.spinAngle));
  _cam.copy(p.camera); toWorld(_cam);
  const target = toWorld(p.target.clone());
  _sun.set(Math.cos(p.sunElevation) * Math.cos(p.sunAzimuth), Math.sin(p.sunElevation), -Math.cos(p.sunElevation) * Math.sin(p.sunAzimuth));
  toWorld(_sun).multiplyScalar(SUN_DISTANCE);
  _up.copy(p.up); toWorld(_up);
  const cam = engine.camera;
  if (Math.abs(cam.fov - p.fov) > 1e-6) engine.setFov(p.fov);
  cam.position.set(0, 0, 0);
  _m.lookAt(_cam, target, _up);
  cam.quaternion.setFromRotationMatrix(_m);
  cam.updateMatrixWorld(true);
  const height = engine.height;
  view.update(_cam, cam.quaternion, cam, height, engine.localVerticalFovRad, _sun, 695_700, new Vector3(fade, fade, fade), t, settings);
  if (view.rings) view.rings.visible = mode === 'control';
  if (candidate) {
    _rel.copy(body.position).sub(_cam);
    candidate.update(_rel, _basis, _sun.clone().sub(_cam), t, p.sector);
    // Fixture fades between tour stops dim the sunlight equally for globe and rings.
    candidate.setLight(fade, fade, fade);
  }
  (stars.material as ShaderMaterial).opacity = 1;
  const altitude = fixture === 'saturn-transition' ? transitionAltitude(t) : fixture === 'saturn-graze' ? 320 : null;
  showCard(fixture, altitude);
  current = { fixture, t, fade };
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
    if (tourName) { const s = tourAt(seconds, observation); place(s.fixture, s.t, s.fade); }
    else place(current.fixture, heldAt + seconds, 1);
  } else place(current.fixture, heldAt, 1);
  engine.render();
  cpuTotal += performance.now() - begin;
  cpuFrames++;
}

/** Automation surface for the headless tools. */
const api = {
  mode, swarms, shearRate, gain, fixtures: FIXTURES,
  layout: () => candidate?.layout ?? null,
  /** Hold the clock at fixture time t. */
  seek(fixture: Fixture, t: number) { if (!FIXTURES.includes(fixture)) throw new Error('Unknown fixture'); current.fixture = fixture; heldAt = t; return true; },
  setBackground(level: number) { background = level; renderer.setClearColor(level === 0 ? 0x000000 : (Math.round(level * 255) * 0x010101), 1);
    stars.visible = level === 0; return background; },
  /** Replace the candidate rings with a new budget (lifecycle and budget comparisons). */
  rebuild(n: number) { if (mode !== 'candidate') throw new Error('control mode'); buildCandidate(n); return candidate!.layout; },
  dropCandidate() { candidate?.dispose(false); candidate = null; return true; },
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
      size: [engine.width, engine.height, engine.pixelRatio], maxTexture: renderer.capabilities.maxTextureSize,
      tableWidth: textures?.tables.width ?? 0, observation, tour: tourName,
    };
  },
  resetStats() { intervals.length = 0; cpuTotal = 0; cpuFrames = 0; last = 0; return true; },
  /** Rendered GPU time of one frame, where EXT_disjoint_timer_query_webgl2 exists (ms), averaged over n frames. */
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
  // Inside the host, the observation time comes from the timing profile written by the Destination Planner.
  if (review) {
    try {
      const config = await (await fetch('/__reach_timing/config.json', { cache: 'no-store' })).json();
      for (const set of Object.values(config.ruleSets ?? {}) as { destinationOverrides?: Record<string, { observationSeconds?: number[] }> }[]) {
        const o = set.destinationOverrides?.saturn?.observationSeconds?.[0];
        if (typeof o === 'number') observation = o;
      }
    } catch { /* default observation */ }
  }
  // Prepare every program before the first visible frame (loading policy: prepare, then reveal).
  place(current.fixture, heldAt, 1);
  await renderer.compileAsync(engine.scene, engine.camera).catch(() => {});
  engine.render();
  document.getElementById('loader')!.classList.add('done');
  api.ready = true;
  requestAnimationFrame(frame);
}
void start();
