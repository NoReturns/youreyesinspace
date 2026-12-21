import { Matrix4, Vector3 } from 'three';
import type { LandmarkDef } from '../data/landmarks';
import type { ReachStop } from './ReachDestinations';
import { reachV14ShotPose, type ReachV14Shot } from './ReachV14Stage1';
import { reachV12Axes } from './ReachV12Stage1';

export const REACH_V14_STAGE4_INFO = {
  'ngc6240-nuclei': { name: 'NGC 6240', kind: 'Dusty merger with two active nuclei',
    distance: 'About 400 million light-years',
    description: 'Dust hides the centers of two merging galaxies. A false-color hard X-ray view picks out two active nuclei about 3,000 light-years apart. A wider view brings forward diffuse shocked gas.' },
  'at2022tsd-flares': { name: 'AT2022tsd (Tasmanian Devil)', kind: 'Recurring optical flares',
    distance: 'About 3.1 billion light-years (light-travel distance)',
    description: 'The host galaxy is at redshift 0.2564. After the initial blue transient faded, minute-scale optical flares returned at the same position. This sequence compresses the time between selected episodes and softens each pulse.' },
  'gw170817-kilonova': { name: 'AT2017gfo / GW170817', kind: 'Kilonova in NGC 4993',
    distance: 'About 130 million light-years',
    description: 'The optical counterpart to a neutron-star merger appears off-center in its host galaxy. Its blue light fades first. Over the following days, redder emission dominates before the source dims.' },
  'ugc3697-warp': { name: 'Integral Sign Galaxy (UGC 3697)', kind: 'Superthin spiral with a warped disc',
    distance: 'About 150 million light-years (light-travel distance)',
    description: 'The distance is estimated from the galaxy redshift. The opposite ends of one thin stellar disc bend away from its midplane. The false-color neutral hydrogen layer extends farther and follows a wider, asymmetric warp.' },
  'ngc5291-debris': { name: 'NGC 5291', kind: 'Collision debris and tidal dwarf field',
    distance: 'About 200 million light-years',
    description: 'Gas thrown out in a collision formed detached star-forming condensations. The larger northern complex and a southern grouping emerge across gaps in the debris, with the Seashell galaxy beside the host.' },
  'ngc1052df2-clusters': { name: 'NGC 1052-DF2', kind: 'Ultra-diffuse galaxy with bright globulars',
    distance: 'About 72 million light-years',
    description: 'A sparse stellar body surrounds unusually prominent globular clusters. Background galaxies remain visible through it. Stellar and cluster motions inform the debate over its dark matter content.' },
};

export type ReachV14Stage4Encounter = keyof typeof REACH_V14_STAGE4_INFO;
export const isReachV14Stage4Encounter = (id: string): id is ReachV14Stage4Encounter =>
  Object.hasOwn(REACH_V14_STAGE4_INFO, id);

// Positions are ICRS degrees. Radius is the local framing scale, independent of route distance.
const definitions = [
  ['l-v14-df2', 'ngc1052df2-clusters', 40.444700, -8.402742, 22_100_000, 2_800, 45, 'galaxy:g54'],
  ['l-v14-gw170817', 'gw170817-kilonova', 197.450354, -23.381484, 40_000_000, 3_100, 49, 'galaxy:g51'],
  ['l-v14-ugc3697', 'ugc3697-warp', 107.838750, 71.835000, 46_000_000, 10_800, 45, 'galaxy:g48'],
  ['l-v14-ngc5291', 'ngc5291-debris', 206.851954, -30.406953, 61_000_000, 50_000, 48, 'l-v12-ngc4532'],
  ['l-v14-ngc6240', 'ngc6240-nuclei', 253.245375, 2.401000, 120_000_000, 1_350, 48, 'l-ngc4650a'],
  ['l-v14-at2022tsd', 'at2022tsd-flares', 50.045263, 8.748786, 950_000_000, 4_200, 54, 'l-v14-3c273'],
] as const;

export const REACH_V14_STAGE4_LANDMARKS: readonly LandmarkDef[] = definitions.map(
  ([id, encounter, ra, dec, distancePc, radiusPc]) => ({
    id, name: REACH_V14_STAGE4_INFO[encounter].name, kind: 'cluster', galaxy: null,
    ra, dec, distancePc, radiusPc, absMag: 65, color: [0, 0, 0],
    summary: REACH_V14_STAGE4_INFO[encounter].kind, description: REACH_V14_STAGE4_INFO[encounter].description,
    facts: {},
  }));

export const REACH_V14_STAGE4_STOPS: readonly ReachStop[] = definitions.map(([id, encounter]) => ({
  id, label: REACH_V14_STAGE4_INFO[encounter].name, profile: 'landmark',
  ref: { kind: 'landmark', landmarkId: id }, developerEncounter: encounter,
}));

export const REACH_V14_STAGE4_INSERTIONS = new Map<string, ReachStop>(
  definitions.map((definition, index) => [definition[7], REACH_V14_STAGE4_STOPS[index]]));
const holds = Object.fromEntries(definitions.map(definition => [definition[1], definition[6]]));
export const reachV14Stage4ObserveSeconds = (encounter: ReachV14Stage4Encounter) => holds[encounter];

const shots: Record<ReachV14Stage4Encounter, readonly ReachV14Shot[]> = {
  'ngc6240-nuclei': [
    [0,-0.42,0.20,5.30,0.19,0.31], [0.27,-0.31,0.14,4.06,0.08,0.35],
    [0.53,0.13,0.06,3.88,0.10,0.34], [0.77,0.38,0.16,4.63,0.15,0.34], [1,0.50,0.24,5.72,0.10,0.33],
  ],
  'at2022tsd-flares': [
    [0,-0.31,0.10,4.52,0.13,0.40], [0.09,-0.38,0.14,4.12,0.06,0.41],
    [0.24,-0.90,0.36,1.88,-0.27,0.46], [0.48,-0.86,0.31,1.73,-0.25,0.43],
    [0.69,-0.76,0.27,1.64,-0.23,0.42], [0.87,-0.64,0.26,1.79,-0.18,0.42],
    [1,-0.32,0.20,3.78,0.07,0.43],
  ],
  'gw170817-kilonova': [
    [0,-0.14,0.14,4.62,0.12,0.45], [0.08,-0.25,0.27,3.92,0.02,0.45],
    [0.24,-0.72,0.68,1.88,-0.35,0.47], [0.48,-0.69,0.61,1.66,-0.34,0.45],
    [0.73,-0.55,0.53,1.84,-0.32,0.47], [0.90,-0.42,0.44,2.50,-0.21,0.46],
    [1,-0.23,0.35,3.96,0.05,0.46],
  ],
  'ugc3697-warp': [
    [0,-0.37,0.11,6.45,0.18,0.41], [0.28,-0.23,0.18,5.98,0.24,0.45],
    [0.58,0.19,0.37,5.72,0.32,0.50], [0.82,0.42,0.51,6.00,0.29,0.48], [1,0.64,0.52,6.62,0.22,0.44],
  ],
  'ngc5291-debris': [
    [0,-0.45,0.22,5.54,0.12,0.35], [0.25,-0.35,0.25,4.39,0.61,0.46],
    [0.51,0.26,0.38,4.31,0.10,0.33], [0.75,0.45,0.42,4.78,-0.08,0.33], [1,0.57,0.45,5.74,0.16,0.37],
  ],
  'ngc1052df2-clusters': [
    [0,-0.46,0.18,5.50,0.20,0.37], [0.26,-0.37,0.18,4.72,0.16,0.39],
    [0.55,0.11,0.23,4.34,0.15,0.41], [0.80,0.37,0.28,4.63,0.16,0.39], [1,0.56,0.32,5.72,0.19,0.37],
  ],
};

const smooth = (value: number) => {
  const t = Math.min(1, Math.max(0, value));
  return t * t * (3 - 2 * t);
};

const transientViews = {
  'l-v14-at2022tsd': { site: [-0.19, 0.18, 0.11], direction: [-0.90, 0.36, 0.28],
    distance: 0.30, zoom: 1.72, approachStart: 0.09, approachEnd: 0.24, pullback: 0.86 },
  'l-v14-gw170817': { site: [-0.24, 0.24, 0.12], direction: [-0.88, 0.36, 0.35],
    distance: 0.43, zoom: 1.48, approachStart: 0.08, approachEnd: 0.23, pullback: 0.83 },
} as const;

export const REACH_V14_TRANSIENT_SITES = {
  'at2022tsd-flares': transientViews['l-v14-at2022tsd'].site,
  'gw170817-kilonova': transientViews['l-v14-gw170817'].site,
} as const;

type TransientView = (typeof transientViews)[keyof typeof transientViews];
function closeAmount(view: TransientView, progress: number): number {
  return smooth((progress - view.approachStart) / (view.approachEnd - view.approachStart))
    * (1 - smooth((progress - view.pullback) / (1 - view.pullback)));
}

// Primary and followers derive the same lens from the authoritative encounter progress.
export function reachV14TransientZoom(id: string | undefined, progress: number): number {
  if (id !== 'l-v14-at2022tsd' && id !== 'l-v14-gw170817') return 1;
  const view = transientViews[id];
  return 1 + (view.zoom - 1) * closeAmount(view, progress);
}

export function reachV14Stage4Pose(encounter: ReachV14Stage4Encounter, center: Vector3,
  radius: number, fov: number, progress: number, inbound: boolean) {
  const wide = reachV14ShotPose(shots[encounter], center, radius, fov, progress, inbound);
  const view = encounter === 'at2022tsd-flares' ? transientViews['l-v14-at2022tsd']
    : encounter === 'gw170817-kilonova' ? transientViews['l-v14-gw170817'] : null;
  if (!view) return wide;
  const close = closeAmount(view, progress);
  if (close === 0) return wide;

  const sightlineProgress = smooth((progress - view.approachEnd) / (view.pullback - view.approachEnd));
  const drift = inbound ? 0.65 - sightlineProgress : sightlineProgress - 0.5;
  const away = new Vector3(...view.direction);
  away.z += 0.18 * drift;
  away.y += 0.07 * drift;
  away.normalize();
  const lateral = new Vector3(0, 1, 0).cross(away).normalize();
  const screenUp = new Vector3().crossVectors(away, lateral);
  const zoom = 1 + (view.zoom - 1) * close;
  const range = view.distance * (1 + 0.08 * Math.abs(drift));
  const site = new Vector3(...view.site);
  const localOffset = site.clone().addScaledVector(away, range);
  const localAim = site.addScaledVector(screenUp, 0.15 * range / zoom);
  const { right, up, direction } = reachV12Axes(center);
  const basis = new Matrix4().makeBasis(right, up, direction);
  const offset = wide.offset.lerp(localOffset.applyMatrix4(basis).multiplyScalar(radius), close);
  const aim = wide.aim.lerp(localAim.applyMatrix4(basis).multiplyScalar(radius), close);
  return { offset, up, aim, orientation: new Matrix4().lookAt(offset, aim, up) };
}

// Observer days, representative peak relative to the discovery light, and playback envelope.
// The 100-day IMACS flare approaches the original transient brightness. Display gain is compressed.
const flareEpisodes = [
  { day: 27, peak: 0.55, start: 0.26, rise: 0.030, fall: 0.066 },
  { day: 100, peak: 0.82, start: 0.55, rise: 0.036, fall: 0.092 },
  { day: 104, peak: 0.11, start: 0.78, rise: 0.025, fall: 0.086 },
] as const;

export function reachV14FlareCue(progress: number) {
  const original = 1 - smooth((progress - 0.035) / 0.155);
  const pulse = flareEpisodes.reduce((gain, flare) => {
    const time = progress - flare.start;
    return gain + Math.sqrt(flare.peak) * smooth(time / flare.rise)
      * (1 - smooth((time - flare.rise) / flare.fall));
  }, 0);
  const shown = flareEpisodes.findLast(flare => progress >= flare.start - 0.025);
  return { original, pulse, label: shown ? 'About day ' + shown.day : progress < 0.14 ? 'Discovery' : 'After discovery' };
}

// Display band gains use the observed fast optical blue decline and slower red decline.
// The endpoints are exposure-compressed, and the middle of the hold is spent on the color change.
const kilonovaEpochs = [
  [0, 1.00, 0.28], [0.20, 0.82, 0.45], [0.42, 0.26, 0.80],
  [0.64, 0.024, 0.52], [0.83, 0.004, 0.25], [1, 0, 0.09],
] as const;

export function reachV14KilonovaCue(progress: number) {
  const next = kilonovaEpochs.findIndex(epoch => epoch[0] > progress);
  const index = next < 1 ? kilonovaEpochs.length - 2 : next - 1;
  const [from, to] = [kilonovaEpochs[index], kilonovaEpochs[index + 1]];
  const t = smooth((progress - from[0]) / (to[0] - from[0]));
  return { blue: from[1] + t * (to[1] - from[1]), red: from[2] + t * (to[2] - from[2]),
    label: progress < 0.21 ? 'First night' : progress < 0.41 ? 'Days 1-2' : progress < 0.68 ? 'Days 3-4' : 'About a week' };
}
