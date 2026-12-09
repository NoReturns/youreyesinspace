import { Matrix4, Vector3 } from 'three';
import { PARSEC_KM } from '../core/constants';
import type { LandmarkDef } from '../data/landmarks';
import type { ReachStop } from './ReachDestinations';
import { reachImageAxes } from './ReachEncounterImages';

export const REACH_STAGE3_INFO = {
  'halley-coma': { kind: 'Periodic comet', name: "Halley's Comet", distance: 'About 0.42 AU',
    description: 'This distance is for the April 1986 close approach to Earth. Sunlight illuminates the coma. The narrow ion tail points away from the Sun, beside a broader, curved dust tail. This flyby shows an active apparition.',
    calibratedDescription: 'The flyby depicts the active 1986 apparition. The same-epoch ranges describe current geometry when ephemeris coverage is available. The narrow ion tail points away from the Sun, beside a broader, curved dust tail.' },
  'eta-homunculus': { kind: 'Bipolar nebula', name: 'Eta Carinae', distance: 'About 7,500 light-years',
    description: 'Two dusty lobes from the Great Eruption meet at a narrow waist around the star. An oblique pass shows the depth of the shells and the equatorial ejecta.' },
  'virgo-jet': { kind: 'Active elliptical galaxy', name: 'Virgo A (M87)', distance: 'About 53 million light-years',
    description: 'The view passes beside the relativistic jet and its bright knots, then opens out to show where it leaves the galactic nucleus.' },
  'centaurus-outflow': { kind: 'Active galaxy', name: 'Centaurus A', distance: 'About 12 million light-years',
    description: 'A warped dust lane cuts across the warm stellar body. An illustrative pair of outflows rises obliquely from the obscured nucleus.' },
  'fornax-lobes': { kind: 'Radio galaxy', name: 'Fornax A (NGC 1316)', distance: 'About 62 million light-years',
    description: 'The optical galaxy recedes as a false-color view reveals its much larger radio lobes and their filamented shells.' },
  'antennae-tails': { kind: 'Interacting galaxies', name: 'Antennae Galaxies', distance: 'About 70 million light-years',
    description: 'Two galactic cores and their star-forming overlap are surrounded by long, curved streams of tidally stripped material.' },
  'tadpole-tail': { kind: 'Disturbed spiral galaxy', name: 'Tadpole Galaxy', distance: 'About 420 million light-years',
    description: 'An asymmetric spiral leads into a long trail of stripped stars. The camera follows the trail before showing its full extent.' },
  'm33-eclipse': { kind: 'Eclipsing X-ray binary', name: 'M33 X-7', distance: 'About 2.7 million light-years',
    description: 'The blue companion passes in front of the black hole’s accretion emission. The orange disk represents the compact X-ray source in a time-compressed orbit.' },
  'ngc602-nursery': { kind: 'Stellar nursery', name: 'NGC 602', distance: 'About 200,000 light-years',
    description: 'Young stars illuminate the inner faces of dusty ridges. Passing across the cavity separates foreground pillars from the far wall.' },
  'hoag-ring': { kind: 'Ring galaxy', name: "Hoag's Object", distance: 'About 600 million light-years',
    description: 'Blue star-forming arcs circle a warm central body. The camera changes inclination to show the separation and the ring’s shallow depth.' },
};

export type ReachStage3Encounter = keyof typeof REACH_STAGE3_INFO;

export function isReachStage3Encounter(id: string): id is ReachStage3Encounter {
  return Object.hasOwn(REACH_STAGE3_INFO, id);
}

export const REACH_STAGE3_LANDMARKS: readonly LandmarkDef[] = [
  { id: 'l-tadpole', name: 'Tadpole Galaxy', kind: 'cluster', galaxy: null,
    ra: 241.51628, dec: 55.42544, distancePc: 128_800_000, radiusPc: 30_000, absMag: 65, color: [0, 0, 0],
    summary: 'A disrupted spiral with an extended tidal tail.', description: REACH_STAGE3_INFO['tadpole-tail'].description, facts: {} },
  { id: 'm33x7', name: 'M33 X-7', kind: 'cluster', galaxy: null,
    ra: 23.392, dec: 30.537, distancePc: 840_000, radiusPc: 0.00010, absMag: 65, color: [0, 0, 0],
    summary: 'An eclipsing black-hole binary.', description: REACH_STAGE3_INFO['m33-eclipse'].description, facts: {} },
  { id: 'l-hoag', name: "Hoag's Object", kind: 'cluster', galaxy: null,
    ra: 229.31003, dec: 21.58552, distancePc: 184_000_000, radiusPc: 20_000, absMag: 65, color: [0, 0, 0],
    summary: 'A detached outer ring around an older nucleus.', description: REACH_STAGE3_INFO['hoag-ring'].description, facts: {} },
];

const galaxy = (id: string, developerEncounter: ReachStage3Encounter): ReachStop => ({
  id: 'galaxy:' + id, profile: 'galaxy', ref: { kind: 'galaxy', galaxyId: id },
  label: REACH_STAGE3_INFO[developerEncounter].name, developerEncounter,
});

const landmark = (id: string, developerEncounter: ReachStage3Encounter): ReachStop => ({
  id, profile: 'landmark', ref: { kind: 'landmark', landmarkId: id },
  label: REACH_STAGE3_INFO[developerEncounter].name, developerEncounter,
});

export function reachStage3Stops(halley: ReachStop, eta: ReachStop): readonly ReachStop[] {
  return [
    { ...halley, label: REACH_STAGE3_INFO['halley-coma'].name, developerEncounter: 'halley-coma' },
    { ...eta, developerEncounter: 'eta-homunculus' },
    landmark('l-ngc602', 'ngc602-nursery'), landmark('m33x7', 'm33-eclipse'),
    galaxy('g17', 'centaurus-outflow'), galaxy('g25', 'virgo-jet'), galaxy('g51', 'fornax-lobes'),
    galaxy('g54', 'antennae-tails'), landmark('l-tadpole', 'tadpole-tail'), landmark('l-hoag', 'hoag-ring'),
  ];
}

export function reachStage3BodyRadiusKm(encounter: ReachStage3Encounter): number {
  if (encounter === 'halley-coma') return 600_000;
  if (encounter === 'eta-homunculus') return 0.10 * PARSEC_KM;
  throw new Error('Missing Stage 3 body scale for ' + encounter);
}

export function reachStage3Axes(encounter: ReachStage3Encounter, center: Vector3) {
  const { direction, up } = reachImageAxes(center);
  if (encounter === 'halley-coma') {
    // Halley lives in the Solar frame. +x is the instantaneous anti-solar direction.
    const right = center.clone().normalize();
    return { right, up, direction: new Vector3().crossVectors(right, up).normalize() };
  }
  return { direction, up, right: new Vector3().crossVectors(up, direction).normalize() };
}

type Shot = [x: number, y: number, z: number, aimX: number, aimY: number, aimZ?: number];

// Coordinates are presentation radii in the same basis as the spatial model.
const shots: Record<ReachStage3Encounter, readonly [Shot, Shot, Shot]> = {
  'halley-coma': [[-0.65, 0.23, 1.35, 0.18, 0], [0.65, 0.37, 1.30, 0.69, 0.10], [1.6, -0.27, 2.55, 0.96, 0.09]],
  'eta-homunculus': [[-0.82, 0.13, 2.65, 0.05, 0.07], [0.08, 0.30, 2.30, 0.06, 0.10], [0.86, 0.57, 2.72, 0.06, 0.10]],
  'virgo-jet': [[-0.46, -0.30, 1.56, 0.34, 0.14], [0.76, -0.27, 1.20, 0.60, 0.23], [1.42, 0.24, 2.53, 0.43, 0.16]],
  'centaurus-outflow': [[-0.70, -0.29, 2.53, 0, 0], [0.16, 0.10, 2.38, 0, 0.08], [0.75, 0.42, 3.21, 0, 0.10]],
  'fornax-lobes': [[-0.27, 0.14, 1.58, 0, 0], [0.15, 0.32, 3.30, 0.02, 0.08], [0.72, 0.60, 5.35, 0.04, 0.12]],
  'antennae-tails': [[-0.83, 0.35, 1.83, 0, 0.02], [0.18, 0.48, 3.04, 0.04, 0.02], [1.07, 0.33, 3.75, 0.04, 0.08]],
  'tadpole-tail': [[-0.61, -0.29, 1.46, 0.13, 0], [1.35, 0.14, 1.38, 1.43, 0.04], [1.60, 0.64, 3.7, 1.13, 0.16]],
  'm33-eclipse': [[-0.07, -0.09, 2.30, -0.18, 0], [0, 0, 2.08, 0, 0], [0.09, 0.12, 2.33, 0.18, 0]],
  'ngc602-nursery': [[-0.92, 0.20, 2.39, -0.12, 0.05], [-0.03, -0.15, 1.92, 0.10, 0.07], [0.82, 0.37, 2.54, 0.08, 0.08]],
  'hoag-ring': [[-0.60, 0.50, 2.72, 0, 0], [-0.12, -0.23, 2.60, 0, 0], [0.64, -0.51, 2.96, 0, 0]],
};

export function reachStage3Pose(encounter: ReachStage3Encounter, center: Vector3,
  radius: number, fov: number, progress: number, inbound: boolean) {
  const { right, up, direction } = reachStage3Axes(encounter, center);
  const basis = new Matrix4().makeBasis(right, up, direction);
  const reverse = inbound && (encounter === 'halley-coma' || encounter === 'tadpole-tail');
  const time = (reverse ? 1 - progress : progress) * 2;
  const [first, middle, last] = shots[encounter];
  const [a, b] = time < 1 ? [first, middle] : [middle, last];
  const t = time < 1 ? time : time - 1;
  const eased = t * t * (3 - 2 * t);
  const at = (index: number) => (a[index] ?? 0) * (1 - eased) + (b[index] ?? 0) * eased;
  // For story-driven reveals the return retains the reveal, viewed from another azimuth.
  const side = inbound && !reverse ? -1 : 1;
  const fovScale = Math.tan(25 * Math.PI / 180) / Math.tan(fov / 2);
  const offset = new Vector3(at(0) * side, at(1), at(2) * fovScale).applyMatrix4(basis).multiplyScalar(radius);
  const aim = new Vector3(at(3) * (encounter === 'm33-eclipse' ? side : 1), at(4), at(5))
    .applyMatrix4(basis).multiplyScalar(radius);
  if (encounter === 'hoag-ring') {
    // Keep the oblique sweep, then fit the ring inside the physical primary slice.
    const t = Math.min(1, Math.max(0, (progress - 0.56) / 0.24));
    const reveal = t * t * (3 - 2 * t);
    offset.multiplyScalar(1 + 0.43 * reveal);
    aim.addScaledVector(up, 0.72 * reveal * radius);
  }
  return { offset, up, aim, orientation: new Matrix4().lookAt(offset, aim, up) };
}
