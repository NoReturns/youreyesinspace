// REACH-V18-STELLAR-PHOTOSPHERE-S2 development fixture. Development-only entry point (stellar-photosphere-s2.html); the
// production index.html does not import this module, and ordinary builds do not include stellar-photosphere-s2.html.
//
// It draws one of the four S2 stars as production builds it (catalogue or Solar System data, Universe.system, BodyView,
// corona, post-processing, panorama contract) with either the production photosphere (control) or the S2 candidate
// (photosphere, limb fringe and candidate corona). Barnard's Star revision 1 is the S1 candidate exactly (S1 profile,
// catalogue inputs, production corona). Every frame is a pure function of the star, revision, mode, fixture and the
// encounter presentation clock.
import { AdditiveBlending, BufferAttribute, BufferGeometry, Matrix4, Points, Quaternion, ShaderMaterial, SphereGeometry,
  Vector3 } from 'three';
import { Engine } from '../core/Engine';
import { Universe } from '../core/Universe';
import { StarCatalog } from '../data/StarCatalog';
import { BodyView, type RenderSettings } from '../render/BodyRenderer';
import { StellarPhotosphere } from '../render/stellar/StellarPhotosphere';
import { BARNARD_PHOTOSPHERE, S2_PHOTOSPHERES, type PhotosphereProfile, type S2Star } from '../render/stellar/PhotosphereProfile';
import { REACH_NEARBY_OBSERVATION_RADII, reachStarVisualDrift } from '../reach/ReachDestinations';
import type { ReachPanoramaContract } from '../reach/ReachPanorama';

const params = new URLSearchParams(location.search);
// Inside the windowed host the review is chosen by the recipe key: stellar-photosphere-s2-<star>-<mode>@<revision>.
const review = /^stellar-photosphere-s2-(barnard|sol|epsilon-eridani|sirius)-(control|candidate|inspect)@(\d+)$/
  .exec(params.get('reachEndpointReview') ?? '');
const starKey = (params.get('star') ?? review?.[1] ?? 'barnard') as S2Star;
const reviewMode = review?.[2];
const mode = (params.get('mode') ?? (reviewMode === 'control' ? 'control' : 'candidate')) as 'control' | 'candidate';
const revision = Number(params.get('rev') ?? review?.[3] ?? (starKey === 'barnard' ? 2 : 1));

interface StarSpec {
  systemId: string; name: string; classLine: string; motion: string;
  /** production stop presentation: nearbyStar (surface 0.6, corona 0.2) or the Sun's stop (none) */
  nearby: boolean;
  revisions: Record<number, { profile: PhotosphereProfile; measured: boolean; observeRadii: number; note: string }>;
}
const SPECS: Record<S2Star, StarSpec> = {
  barnard: {
    systemId: 'c80155', name: 'BARNARD’S STAR', nearby: true, classLine: 'Red dwarf, M4 V',
    motion: 'Surface: illustrative. Real granulation is far finer and fainter. Motion: illustrative convective flow, accelerated.',
    revisions: {
      1: { profile: BARNARD_PHOTOSPHERE, measured: false, observeRadii: REACH_NEARBY_OBSERVATION_RADII,
        note: 'S1 accepted (catalogue inputs, production corona)' },
      2: { profile: S2_PHOTOSPHERES.barnard, measured: true, observeRadii: REACH_NEARBY_OBSERVATION_RADII,
        note: 'S2: published temperature, radius and rotation; candidate corona' },
    },
  },
  sol: {
    systemId: 'c0', name: 'THE SUN', nearby: false, classLine: 'Yellow dwarf, G2 V',
    motion: 'Surface: illustrative, after observed granulation, sunspots and plage. Motion: illustrative convective flow, accelerated.',
    revisions: {
      1: { profile: S2_PHOTOSPHERES.sol, measured: false, observeRadii: 40, note: 'existing Sun stop composition, 40 solar radii' },
      2: { profile: S2_PHOTOSPHERES.sol, measured: false, observeRadii: REACH_NEARBY_OBSERVATION_RADII,
        note: 'proposed composition, 7.2 solar radii (nearby-star convention)' },
    },
  },
  'epsilon-eridani': {
    systemId: 'c15247', name: 'EPSILON ERIDANI', nearby: true, classLine: 'Orange dwarf, K2 V, young and active',
    motion: 'Starspots and plage: illustrative of its measured activity. Motion: illustrative convective flow, accelerated.',
    revisions: { 1: { profile: S2_PHOTOSPHERES['epsilon-eridani'], measured: false, observeRadii: REACH_NEARBY_OBSERVATION_RADII,
      note: 'existing composition' } },
  },
  sirius: {
    systemId: 'c29786', name: 'SIRIUS A', nearby: true, classLine: 'White main-sequence star, A1 V',
    motion: 'Surface: nearly uniform (radiative envelope); faint mottling illustrative. Motion: illustrative, slow.',
    revisions: { 1: { profile: S2_PHOTOSPHERES.sirius, measured: false, observeRadii: REACH_NEARBY_OBSERVATION_RADII,
      note: 'existing composition' } },
  },
};
const spec = SPECS[starKey];
if (!spec) throw new Error('star: barnard, sol, epsilon-eridani or sirius');
const recipe = spec.revisions[revision];
if (!recipe) throw new Error(`No revision ${revision} for ${starKey}`);
if (mode !== 'control' && mode !== 'candidate') throw new Error('mode is control or candidate');

const FIXTURES = ['cruise', 'arrival', 'approach', 'observe', 'departure', 'inspect', 'limb', 'pole', 'seam'] as const;
type Fixture = typeof FIXTURES[number];
const tourName = params.get('tour') ?? (review ? (reviewMode === 'inspect' ? 'inspect' : 'review') : null);
const hold = params.get('hold') === '1';
if (params.get('card') === '0') document.documentElement.classList.add('no-card');

const DEG = Math.PI / 180;
/** Simulation epoch of the fixture (hours since J2000, 2026-12-16). */
const EPOCH_H = 236_328;

// ---------------------------------------------------------------------------------------------------------------------
// Poses in the star's body frame (pole +Y), in stellar radii. Observation as production: 50 degree vertical field, star
// centred, at the recipe's distance. Arrival is 60 radii for the nearby stars (S1) and 7.5 x observation for the Sun's
// 40-radius stop. Cruise is a distant point from which the disc is sub-pixel: the candidate is prepared there.
interface Pose { camera: Vector3; target: Vector3; fov: number }
const bodyDir = (latDeg: number, lonDeg: number) => new Vector3(
  Math.cos(latDeg * DEG) * Math.cos(lonDeg * DEG), Math.sin(latDeg * DEG), -Math.cos(latDeg * DEG) * Math.sin(lonDeg * DEG));
// Outbound and inbound voyages reach the star from opposite directions; the inbound view looks at the other hemisphere.
const inbound = (params.get('direction') ?? params.get('reachAstronomicalDirection')) === 'inbound';
const VIEW = inbound ? bodyDir(-9, 166) : bodyDir(9, -14);
const OBSERVE = recipe.observeRadii;
const ARRIVAL = Math.max(60, OBSERVE * 7.5);
const CRUISE = 20_000;
export const APPROACH_S = 45;
export const DEPARTURE_S = 30;
const smoother = (x: number) => { const s = Math.min(1, Math.max(0, x)); return s * s * s * (s * (6 * s - 15) + 10); };
const firstRegion = recipe.profile.presentation.activeRegions[0] ?? { latDeg: 18, lonDeg: -24, strength: 0 };

export function pose(fixture: Fixture, t: number): Pose {
  const origin = new Vector3();
  switch (fixture) {
    case 'cruise': return { camera: VIEW.clone().multiplyScalar(CRUISE), target: origin, fov: 50 };
    case 'arrival': return { camera: VIEW.clone().multiplyScalar(ARRIVAL), target: origin, fov: 50 };
    case 'approach': {
      const d = Math.exp(Math.log(ARRIVAL) + (Math.log(OBSERVE) - Math.log(ARRIVAL)) * smoother(t / APPROACH_S));
      return { camera: VIEW.clone().multiplyScalar(d), target: origin, fov: 50 };
    }
    case 'observe': return { camera: VIEW.clone().multiplyScalar(OBSERVE), target: origin, fov: 50 };
    case 'departure': {
      const d = Math.exp(Math.log(OBSERVE) + (Math.log(ARRIVAL) - Math.log(OBSERVE)) * smoother(t / DEPARTURE_S));
      return { camera: VIEW.clone().multiplyScalar(d), target: origin, fov: 50 };
    }
    case 'inspect': {
      // Diagnostic only: 0.45 radii above the first active region, looking obliquely across it.
      const spot = bodyDir(firstRegion.latDeg, firstRegion.lonDeg);
      const camera = bodyDir(firstRegion.latDeg - 6, firstRegion.lonDeg - 12).multiplyScalar(1.45);
      return { camera, target: spot, fov: 50 };
    }
    case 'limb': {
      // Diagnostic only: the limb grazes the middle of a 24 degree field from 2.4 radii.
      const camera = bodyDir(4, -50).multiplyScalar(2.4);
      const toward = camera.clone().negate().normalize();
      const side = new Vector3(0, 1, 0).cross(toward).normalize();
      const tangent = Math.asin(1 / 2.4);
      const target = camera.clone().add(toward.multiplyScalar(Math.cos(tangent)).addScaledVector(side, Math.sin(tangent)).multiplyScalar(2.4));
      return { camera, target, fov: 24 };
    }
    case 'pole': return { camera: bodyDir(80, 30).multiplyScalar(1.6), target: new Vector3(0, 1, 0), fov: 50 };
    case 'seam': return { camera: bodyDir(8, 172).multiplyScalar(1.6), target: bodyDir(0, 180), fov: 50 };
  }
}

/** The windowed review: approach, then sustained observation, looping at the observation time. */
function reviewAt(seconds: number, observation: number): { fixture: Fixture; t: number } {
  if (tourName === 'inspect') {
    const c = seconds % 120;
    return { fixture: c < 30 ? 'observe' : c < 75 ? 'inspect' : 'limb', t: c };
  }
  const span = Math.max(observation, 60), c = seconds % (APPROACH_S + span + DEPARTURE_S);
  return c < APPROACH_S ? { fixture: 'approach', t: c }
    : c < APPROACH_S + span ? { fixture: 'observe', t: c } : { fixture: 'departure', t: c - APPROACH_S - span };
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

// A fixed, seeded background of faint stars, identical in every mode (fixture scenery, not a catalogue).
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
if (params.get('stars') !== '0') engine.scene.add(starfield());

const card = document.getElementById('card')!;
const LABELS: Record<Fixture, string> = {
  cruise: 'Cruise (the star is a point)',
  arrival: `Arrival, ${ARRIVAL.toFixed(0)} stellar radii`,
  approach: 'Approach to the observation distance',
  departure: 'Departure',
  observe: `Reach observation, ${OBSERVE.toFixed(1)} stellar radii`,
  inspect: 'Close inspection (diagnostic), 0.45 radii above an active region',
  limb: 'Grazing limb (diagnostic)',
  pole: 'Rotation pole (diagnostic)',
  seam: 'Mesh longitude seam (diagnostic)',
};

// Built in start(), once the catalogue has loaded.
let view!: BodyView;
let candidate: StellarPhotosphere | null = null;
let sphere!: SphereGeometry;
let temperatureK = 0;
let catalogue: { temperatureK: number; radiusKm: number; rotationPeriodS: number } | null = null;
let systemBodies: { id: string; name: string; type: string; kind: string; radiusKm: number; viewed: boolean }[] = [];

function profileWithOverrides(): PhotosphereProfile {
  const presentation: Record<string, unknown> = { ...recipe.profile.presentation };
  // Diagnostic overrides of numeric presentation controls: p.<name>=<value>; corona controls: c.<name>=<value>.
  const corona: Record<string, unknown> | undefined = recipe.profile.corona ? { ...recipe.profile.corona } : undefined;
  for (const [key, value] of params) {
    const target = key.startsWith('p.') ? presentation : key.startsWith('c.') ? corona : null;
    if (!target) continue;
    const name = key.slice(2);
    if (typeof target[name] !== 'number' || !Number.isFinite(Number(value))) throw new Error('Unknown control ' + key);
    target[name] = Number(value);
  }
  if (params.has('h.cool') || params.has('h.hot')) presentation.hueRange = [Number(params.get('h.cool') ?? 0.72), Number(params.get('h.hot') ?? 1.14)];
  return { ...recipe.profile, presentation: presentation as unknown as PhotosphereProfile['presentation'],
    corona: corona as unknown as PhotosphereProfile['corona'] };
}

function buildCandidate(): StellarPhotosphere {
  candidate?.dispose();
  candidate = new StellarPhotosphere(view, profileWithOverrides(), sphere, temperatureK);
  return candidate;
}

function showCard(fixture: Fixture): void {
  const t = `${Math.round(temperatureK / 10) * 10}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const label = mode === 'control' ? 'control' : `S2 candidate r${revision}`;
  const motion = mode === 'control' ? 'Production surface (control)' : spec.motion;
  card.innerHTML = `<b>${spec.name}</b> <span class="k">· ${label} · ${spec.classLine} · about ${t} K</span>`
    + `<br>${LABELS[fixture]}<br><span class="k">${motion}</span>`;
}

// Encounter presentation clock: the only timing authority. Seconds since the encounter review started, or a held value.
let observation = Number(params.get('observation') ?? '240');
let clockStart = -1;
let heldAt = Number(params.get('t') ?? '0');
let current: { fixture: Fixture; t: number; clock?: number } = { fixture: (params.get('fixture') ?? 'observe') as Fixture, t: heldAt };
if (!FIXTURES.includes(current.fixture)) throw new Error('Unknown fixture');
const intervals: number[] = [];
let last = 0, cpuTotal = 0, cpuFrames = 0;

const _cam = new Vector3(), _target = new Vector3(), _up = new Vector3(), _m = new Matrix4(), _spin = new Quaternion();
const _white = new Vector3(1, 1, 1);
function place(fixture: Fixture, poseT: number, t = poseT): void {
  const body = view.body;
  const p = pose(fixture, poseT);
  body.position.set(0, 0, 0);
  // The star's spin on the presentation clock (its period is days, so this is nearly still).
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
  // Production's Reach star presentation (main.ts) on the fixture clock: nearby-star stops use the bounded drift; the Sun's
  // stop has no star presentation (still surface).
  const [dx, dy, dz] = spec.nearby ? reachStarVisualDrift(t) : [0, 0, 0];
  const su = view.surfaceMat!.uniforms, cu = view.coronaMat!.uniforms;
  su.uIntensity.value = 0.75; su.uDrift.value.set(dx, dy, dz); su.uMotionStrength.value = spec.nearby ? 0.6 : 0;
  su.uColorWarmth.value = 0;
  cu.uDrift.value.set(dx, dy, dz); cu.uMotionStrength.value = spec.nearby ? 0.2 : 0; cu.uColorWarmth.value = 0;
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

/** Disc statistics read from the drawing buffer over a centred square inside the disc (call right after a render). */
function discStats(): { mean: number; std: number; r: number; g: number; b: number; hash: string; radiusPx: number } {
  const gl = renderer.getContext();
  const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
  const px = new Uint8Array(w * h * 4);
  gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
  const radiusPx = view.apparentRadiusPx;
  const half = Math.max(2, Math.min(Math.floor(h * 0.09), Math.floor(radiusPx * 0.6))), cx = w >> 1, cy = h >> 1;
  let n = 0, s = 0, s2 = 0, r = 0, g = 0, b = 0, hsh = 2166136261;
  const lin = (c: number) => { const x = c / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
  for (let y = cy - half; y < cy + half; y++) for (let x = cx - half; x < cx + half; x++) {
    const i = (y * w + x) * 4;
    const l = 0.2126 * lin(px[i]) + 0.7152 * lin(px[i + 1]) + 0.0722 * lin(px[i + 2]);
    n++; s += l; s2 += l * l; r += px[i]; g += px[i + 1]; b += px[i + 2];
  }
  for (let i = 0; i < px.length; i += 7) hsh = Math.imul(hsh ^ px[i], 16777619);
  const mean = s / n;
  return { mean, std: Math.sqrt(Math.max(0, s2 / n - mean * mean)), r: r / n, g: g / n, b: b / n,
    hash: (hsh >>> 0).toString(16), radiusPx };
}

let prepare: Record<string, number | string> = {};

/** Automation surface for the headless tools. */
const api = {
  star: starKey, revision, mode, fixtures: FIXTURES, inbound,
  seek(fixture: Fixture, t: number) { if (!FIXTURES.includes(fixture)) throw new Error('Unknown fixture'); current.fixture = fixture; heldAt = t; return true; },
  sample(fixture: Fixture, t: number) { api.seek(fixture, t); place(fixture, t); engine.render(); return discStats(); },
  body: () => ({ id: view.body.id, name: view.body.data.name, radiusKm: view.body.radius, temperatureK,
    rotationPeriodS: view.body.rotationPeriodS, observationRadii: OBSERVE, observationKm: OBSERVE * view.body.radius,
    arrivalRadii: ARRIVAL, catalogue, measuredApplied: recipe.measured, note: recipe.note,
    profile: recipe.profile.id, corona: Boolean(recipe.profile.corona), system: systemBodies }),
  rebuild() { if (mode !== 'candidate') throw new Error('control mode'); buildCandidate().attach(); return true; },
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
      size: [engine.width, engine.height, engine.pixelRatio], observation, tour: tourName, prepare,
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
(window as unknown as { __photosphere: typeof api }).__photosphere = api;

async function start(): Promise<void> {
  // Inside the host, the observation time comes from the timing profile written by the Destination Planner.
  if (review) {
    try {
      const config = await (await fetch('/__reach_timing/config.json', { cache: 'no-store' })).json();
      const key = starKey === 'sol' ? 'sun' : `star:${spec.systemId}`;
      for (const set of Object.values(config.ruleSets ?? {}) as { destinationOverrides?: Record<string, { observationSeconds?: number[] }> }[]) {
        const o = set.destinationOverrides?.[key]?.observationSeconds?.[0];
        if (typeof o === 'number') observation = o;
      }
    } catch { /* default observation */ }
  }
  const catalog = await StarCatalog.load(import.meta.env.BASE_URL);
  const universe = new Universe(catalog);
  // Catalogue values, read from an untouched universe so the record shows what production uses.
  const plain = universe.system(spec.systemId).star;
  catalogue = { temperatureK: plain.data.appearance.kind === 'star' ? plain.data.appearance.temperature : 0,
    radiusKm: plain.radius, rotationPeriodS: plain.rotationPeriodS };
  let system = universe.system(spec.systemId);
  if (recipe.measured && mode === 'candidate' && recipe.profile.measured) {
    // STAR-01, isolated: published values through production's own measured-parameter path (Universe host overrides), in a
    // separate Universe so the catalogue reading above is unaffected. Rotation is applied to the generated star body.
    const m = recipe.profile.measured;
    const measuredUniverse = new Universe(catalog);
    (measuredUniverse as unknown as { hostOverrides: Map<string, object> }).hostOverrides
      .set(spec.systemId, { temperature: m.temperatureK, radiusSolar: m.radiusSolar });
    system = measuredUniverse.system(spec.systemId);
    if (Number.isFinite(m.rotationDays)) system.star.rotationPeriodS = Math.sign(system.star.rotationPeriodS || 1) * m.rotationDays * 86400;
  }
  const star = system.star;
  if (star.data.appearance.kind !== 'star') throw new Error('The star is not drawn as a star');
  temperatureK = star.data.appearance.temperature;
  systemBodies = system.bodies.map(b => ({ id: b.id, name: b.data.name, type: b.data.type, kind: b.data.appearance?.kind ?? 'none',
    radiusKm: b.radius, viewed: b === star }));
  sphere = new SphereGeometry(1, 128, 96);
  view = new BodyView(star, sphere, star.radius, renderer.capabilities.getMaxAnisotropy());
  view.addTo(engine.scene);

  // Loading policy: prepare, then reveal. Production programs first (as a restored journey does).
  let begin = performance.now();
  place('cruise', 0);
  await (engine.prepareScenePrograms() ?? renderer.compileAsync(engine.scene, engine.camera)).catch(() => {});
  engine.render();
  prepare = { sceneMs: performance.now() - begin, programsProduction: renderer.info.programs?.length ?? 0 };
  if (mode === 'candidate') {
    // STAR-04, isolated: the candidate is built and its programs compiled during cruise (the star a point), through the
    // production encounter-program path, before it is attached. Its first visible frame must link nothing.
    begin = performance.now();
    const c = buildCandidate();
    const job = engine.prepareEncounterProgram(c.probe());
    prepare.path = job ? 'prepareEncounterProgram' : 'compileAsync';
    await (job ?? renderer.compileAsync(c.probe(), engine.camera)).catch(() => {});
    prepare.candidateMs = performance.now() - begin;
    prepare.programsPrepared = renderer.info.programs?.length ?? 0;
    c.attach();
    begin = performance.now();
    place(current.fixture, heldAt);
    engine.render();
    renderer.getContext().finish();
    prepare.revealFrameMs = performance.now() - begin;
    prepare.programsAfterReveal = renderer.info.programs?.length ?? 0;
  } else {
    place(current.fixture, heldAt);
    engine.render();
  }
  document.getElementById('loader')!.classList.add('done');
  api.ready = true;
  requestAnimationFrame(frame);
}
void start();
