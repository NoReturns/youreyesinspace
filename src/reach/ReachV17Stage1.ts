import { Matrix4, Vector3 } from 'three';
import type { LandmarkDef, LandmarkKind } from '../data/landmarks';
import type { ReachStop } from './ReachDestinations';
import { reachV12Axes } from './ReachV12Stage1';

// Local axes follow the sky seen from Earth: x is west, y is north and z points back toward Earth.
// Each scene radius is an angular size from the cited figures at the adopted distance.
const scenes = {
  barnard68: {
    name: 'Barnard 68', kind: 'Starless dark cloud | Visible light and near-infrared',
    distance: 'About 400 light-years (adopted; published values reach 500)',
    description: 'Cold dust blocks the stars behind this small cloud. It gives off no visible light of its own. Longer wavelengths pass through more of the dust, so reddened stars return in the infrared.',
    observed: 'Outline, dust column and reddened background stars',
    reconstructed: 'Smooth depth of the cloud and its south-eastern companion',
    artistic: 'Individual star positions and infrared colours',
    // 100 arcsec at 125 pc.
    anchor: [260.6608, -23.8308, 125, .0606], family: 'nebula', hold: 46, visibility: 17,
  },
  llpegasi: {
    name: 'LL Pegasi', kind: 'Binary-wound spiral shell | Molecular gas in false colour',
    distance: 'About 3,400 light-years (adopted)',
    description: 'A dying carbon star and its companion circle each other about every 800 years. Their motion winds the escaping gas into one continuous spiral. The arm splits toward the north-east, which suggests a stretched orbit.',
    observed: 'Single spiral arm, its spacing and two forks in ALMA maps',
    reconstructed: 'Depth, from a tilted eccentric-orbit model',
    artistic: 'Colour, brightness and smoothness of the shell',
    // 10 arcsec at 1.04 kpc.
    anchor: [349.80253, 17.19254, 1040, .0504], family: 'nebula', hold: 46, visibility: 16,
  },
  wr140: {
    name: 'WR 140', kind: 'Periodic dust shells | Mid-infrared in false colour',
    distance: 'About 5,000 light-years (orbital; other values reach 6,000)',
    description: 'Two massive stars pass close together every 7.9 years and make a burst of dust. Webb sees at least 17 of these shells moving outward. Every shell repeats the same broken shape because the orbit repeats.',
    observed: 'Shell spacing, bright south-western ridge and dark gaps',
    reconstructed: 'Shell depth, from the measured orbit and colliding winds',
    artistic: 'Colour, brightness and one orbit shown during this visit',
    // 45 arcsec at 1.518 kpc.
    anchor: [305.11658, 43.85453, 1518, .3312], family: 'nebula', hold: 48, visibility: 16,
  },
  pa30: {
    name: 'Pa 30 / SN 1181', kind: 'Supernova remnant | Ionised sulphur light',
    distance: 'About 7,500 light-years',
    description: 'Straight filaments point back to a hot star that survived, around an inner region empty of bright filaments. This is the probable remnant of the guest star of 1181. How the filaments formed is unsettled.',
    observed: 'Radial filaments, inner cavity and nearly free expansion',
    reconstructed: 'Filament depth, from velocities in part of the nebula',
    artistic: 'Individual filament positions and brightness',
    // 85 arcsec at 2.30 kpc encloses more than 95% of the [S II] light.
    anchor: [13.29667, 67.50067, 2300, .9478], family: 'nebula', hold: 48, visibility: 16,
  },
  radioarc: {
    name: 'Galactic Centre Radio Arc', kind: 'Magnetic filaments | Radio and visible light compared',
    distance: 'About 26,700 light-years (adopted Galactic Centre distance)',
    description: 'Electrons moving along magnetic fields make these narrow strands glow in radio waves. Dust hides the region from our eyes. The orange Sickle is ordinary hot gas beside them. What powers the strands is debated.',
    observed: 'Strand paths, bundles, kinked strand and the Sickle',
    reconstructed: 'Membership of the Galactic Centre region',
    artistic: 'All depth between strands, and the radio colours',
    // 7.5 arcmin at 8.178 kpc.
    anchor: [266.62083, -28.86167, 8178, 17.84], family: 'nebula', hold: 50, visibility: 15,
  },
} satisfies Record<string, { name: string; kind: string; distance: string; description: string;
  observed: string; reconstructed: string; artistic: string;
  anchor: [number, number, number, number]; family: LandmarkKind; hold: number; visibility: number }>;

export type ReachV17Stage1Encounter = keyof typeof scenes;
export const REACH_V17_STAGE1_INFO = scenes;
export const isReachV17Stage1Encounter = (id: string): id is ReachV17Stage1Encounter => Object.hasOwn(scenes, id);
const ids = Object.keys(scenes) as ReachV17Stage1Encounter[];

export const REACH_V17_STAGE1_STOPS: readonly ReachStop[] = ids.map(id => ({
  id: 'l-v17-' + id, label: scenes[id].name, profile: 'landmark',
  ref: { kind: 'landmark', landmarkId: 'l-v17-' + id }, developerEncounter: id,
}));
export const REACH_V17_STAGE1_LANDMARKS: readonly LandmarkDef[] = ids.map(id => {
  const { name, kind, family, description, anchor: [ra, dec, distancePc, radiusPc] } = scenes[id];
  return { id: 'l-v17-' + id, name, kind: family, galaxy: null, ra, dec, distancePc, radiusPc,
    absMag: 65, color: [0, 0, 0], summary: kind, description, facts: {} };
});
export const reachV17Stage1Hold = (id: ReachV17Stage1Encounter) => scenes[id].hold;
export const reachV17Stage1Visibility = (id: ReachV17Stage1Encounter) => scenes[id].visibility;

const ease = (a: number, b: number, value: number) => {
  const t = Math.max(0, Math.min(1, (value - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Share of the second observing band. Barnard 68 opens in visible light and the Radio Arc opens in radio. */
export function reachV17BandMix(id: ReachV17Stage1Encounter, progress: number): number {
  if (id === 'barnard68') return ease(.44, .54, progress) * (1 - ease(.80, .90, progress));
  if (id === 'radioarc') return ease(.15, .21, progress) * (1 - ease(.33, .41, progress));
  return 0;
}

/** Label the band or clock beside the evidence statement. */
export function reachV17ViewLabel(id: ReachV17Stage1Encounter, progress: number): [string, string] | null {
  const mix = reachV17BandMix(id, progress);
  if (id === 'barnard68') return ['Now showing', mix < .5 ? 'Visible light' : 'Near-infrared, false colour'];
  if (id === 'radioarc') return ['Now showing', mix < .5 ? 'Radio waves, false colour' : 'Visible light: the Arc is hidden'];
  if (id === 'wr140') return ['Time shown', 'One 7.9-year orbit during this visit'];
  return null;
}

export type ReachV17Shot = readonly [time: number, x: number, y: number, z: number, aimX: number, aimY: number, aimZ: number];
const shots: Record<ReachV17Stage1Encounter, readonly ReachV17Shot[]> = {
  // The cloud slides across stars that are effectively at infinity.
  barnard68: [[0, -1.9, .30, 7.0, -.20, -.10, 0], [.24, -1.2, .12, 5.6, -.20, -.12, 0], [.50, -.15, .05, 4.9, -.20, -.14, 0],
    [.76, 1.0, .16, 5.2, -.20, -.12, 0], [1, 1.9, .34, 7.0, -.20, -.10, 0]],
  // Begin face-on, then sink beside the axis until the windings stand above one another.
  llpegasi: [[0, -.35, .20, 4.9, 0, 0, 0], [.22, -.15, .05, 3.5, 0, 0, 0], [.48, .72, -.55, 1.75, .02, .02, 0],
    [.74, 1.45, -.85, 1.05, 0, 0, 0], [1, 1.75, -.70, 4.5, 0, 0, 0]],
  // Start at the centre's fresh shells and count outward.
  wr140: [[0, -.25, .12, 4.9, 0, 0, 0], [.27, -.05, .02, 1.15, .02, -.06, 0], [.50, .18, -.10, 1.75, .06, -.10, 0],
    [.76, 1.35, -.30, 2.95, .05, -.08, 0], [1, 2.35, .10, 4.4, 0, 0, 0]],
  // Pass between the near filaments and dwell at the shell's near side, looking across the cavity to the star.
  pa30: [[0, -.60, .25, 5.1, 0, 0, 0], [.24, -.42, .14, 2.45, 0, 0, 0], [.46, -.34, .12, 1.18, 0, 0, 0],
    [.62, .06, .05, 1.00, 0, 0, 0], [.82, .62, .20, 2.1, 0, 0, 0], [1, 1.20, .35, 5.0, 0, 0, 0]],
  // The camera is rolled, so these axes follow the bundle: x runs nearly along it.
  radioarc: [[0, -.35, .34, 4.3, .05, 0, 0], [.22, -.28, .22, 2.7, .03, 0, 0], [.50, -.40, .16, 1.45, -.14, .02, 0],
    [.76, .50, -.10, 1.15, .46, .06, 0], [1, .55, .42, 4.2, .05, 0, 0]],
};

/** The Arc runs about 43 degrees from west toward north. This roll lays it across the panorama. */
const ARC_ROLL = 33 * Math.PI / 180;

function cameraAxes(id: ReachV17Stage1Encounter, center: Vector3) {
  const axes = reachV12Axes(center);
  if (id === 'radioarc') {
    axes.up.applyAxisAngle(axes.direction, ARC_ROLL);
    axes.right.applyAxisAngle(axes.direction, ARC_ROLL);
  }
  return axes;
}

export const reachV17Stage1Pose = (id: ReachV17Stage1Encounter, center: Vector3, radius: number, fov: number,
  progress: number, inbound: boolean) => reachV17ShotPose(shots[id], cameraAxes(id, center), radius, fov, progress, inbound);

/** A velocity-continuous path that rests at both ends. Inbound mirrors the lateral motion. */
export function reachV17ShotPose(frames: readonly ReachV17Shot[],
  { right, up, direction }: { right: Vector3; up: Vector3; direction: Vector3 },
  radius: number, fov: number, progress: number, inbound: boolean, aroundTarget = false) {
  const p = Math.max(0, Math.min(1, progress));
  let index = 0;
  while (index < frames.length - 2 && frames[index + 1][0] <= p) index++;
  const [a, b] = [frames[index], frames[index + 1]];
  const span = b[0] - a[0];
  const t = (p - a[0]) / span;
  const slope = (i: number, k: number) => i === 0 || i === frames.length - 1 ? 0
    : (frames[i + 1][k] - frames[i - 1][k]) / (frames[i + 1][0] - frames[i - 1][0]);
  const at = (k: number) => {
    const t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * a[k] + (t3 - 2 * t2 + t) * span * slope(index, k)
      + (3 * t2 - 2 * t3) * b[k] + (t3 - t2) * span * slope(index + 1, k);
  };
  const side = inbound ? -1 : 1;
  const scale = Math.tan(25 * Math.PI / 180) / Math.tan(fov / 2);
  const basis = new Matrix4().makeBasis(right, up, direction);
  const target = new Vector3(at(4) * side, at(5), at(6));
  const from = aroundTarget ? target.z : 0;
  const local = new Vector3(at(1) * side, at(2), from + (at(3) - from) * scale);
  // Keep the subject near the middle of the primary display, below the panorama axis.
  target.y += .135 * local.distanceTo(target) / scale;
  const offset = local.applyMatrix4(basis).multiplyScalar(radius);
  const aim = target.applyMatrix4(basis).multiplyScalar(radius);
  return { offset, up, aim, orientation: new Matrix4().lookAt(offset, aim, up) };
}
