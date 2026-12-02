import type { Vector3 } from 'three';
import type { LandmarkDef } from '../data/landmarks';
import type { ReachStop } from './ReachDestinations';
import { reachV14ShotPose, type ReachV14Shot } from './ReachV14Stage1';

export const REACH_V15_BATCH_INFO = {
  'ngc3314-overlap': { name: 'NGC 3314', kind: 'Overlapping spiral galaxies',
    distance: 'About 117 and 140 million light-years',
    description: 'Two unrelated spiral galaxies align from Earth. Dust in the foreground disc silhouettes the farther galaxy. The viewing pass compresses their depth to illustrate parallax.' },
  'cloud9-hi': { name: 'Cloud-9', kind: '21 cm neutral hydrogen | False colour',
    distance: 'About 14 million light-years',
    description: 'The estimate assumes Cloud-9 lies at the distance of M94. A compact H I cloud near M94 appears in radio. Deep Hubble imaging found no stellar counterpart. A dark matter halo is one interpretation of the gas measurements.' },
  'ngc4651-umbrella': { name: 'Umbrella Galaxy (NGC 4651)', kind: 'Stellar tidal stream',
    distance: 'About 62 million light-years',
    description: 'The stem and curved canopy are faint stellar debris from a smaller galaxy pulled apart by tidal forces. The disc and the stream remain distinct as the view follows the debris.' },
  'ngc55-hii': { name: 'NGC 55', kind: 'Edge-on galaxy with extraplanar H II regions',
    distance: 'About 6.2 million light-years',
    description: 'Two compact hydrogen-emitting regions lie about 0.8 and 1.5 kpc above the disc in projection. The schematic emphasizes the halo regions and their surrounding filaments.' },
  'am0644-ring': { name: 'AM 0644-741', kind: 'Off-centre collisional ring galaxy',
    distance: 'About 300 million light-years',
    description: 'Bright knots trace an asymmetric star-forming outer ring and a fainter inner ring surrounds the offset nucleus. Several nearby galaxies are candidate collision partners.' },
};

export type ReachV15BatchEncounter = keyof typeof REACH_V15_BATCH_INFO;
export const isReachV15BatchEncounter = (id: string): id is ReachV15BatchEncounter =>
  Object.hasOwn(REACH_V15_BATCH_INFO, id);

// Coordinates anchor the objects. Radius scales each procedural illustration.
const definitions = [
  ['l-v15-ngc3314', 'ngc3314-overlap', 159.30246, -27.67015, 35_900_000, 14_500, 38],
  ['l-v15-cloud9', 'cloud9-hi', 192.9639, 40.3015, 4_400_000, 1_250, 35],
  ['l-v15-ngc4651', 'ngc4651-umbrella', 190.9277, 16.3933, 19_000_000, 23_000, 40],
  ['l-v15-ngc55', 'ngc55-hii', 3.7233, -39.1966, 1_910_000, 6_200, 38],
  ['l-v15-am0644', 'am0644-ring', 100.7754, -74.2264, 98_600_000, 23_000, 40],
] as const;

export const REACH_V15_BATCH_LANDMARKS: readonly LandmarkDef[] = definitions.map(
  ([id, encounter, ra, dec, distancePc, radiusPc]) => ({
    id, name: REACH_V15_BATCH_INFO[encounter].name, kind: 'cluster', galaxy: null,
    ra, dec, distancePc, radiusPc, absMag: 65, color: [0, 0, 0],
    summary: REACH_V15_BATCH_INFO[encounter].kind,
    description: REACH_V15_BATCH_INFO[encounter].description, facts: {},
  }));

export const REACH_V15_BATCH_STOPS: readonly ReachStop[] = definitions.map(([id, encounter]) => ({
  id, label: REACH_V15_BATCH_INFO[encounter].name, profile: 'landmark',
  ref: { kind: 'landmark', landmarkId: id }, developerEncounter: encounter,
}));

const holds = Object.fromEntries(definitions.map(definition => [definition[1], definition[6]]));
export const reachV15BatchObserveSeconds = (encounter: ReachV15BatchEncounter) => holds[encounter];

const shots: Record<ReachV15BatchEncounter, readonly ReachV14Shot[]> = {
  'ngc3314-overlap': [
    [0,-0.44,0.11,5.4,-0.42,0.59], [.25,-0.55,0.16,4.25,-0.25,0.53],
    [.55,0.71,0.30,3.85,-0.10,0.47], [.77,1.02,0.32,4.1,-0.05,0.55], [1,.3,.24,5.1,-.32,.64],
  ],
  'cloud9-hi': [
    [0,-.36,.08,4.75,-.14,.62], [.23,-.28,.13,4.0,-.03,.54],
    [.55,.05,.2,3.32,-.02,.45], [.78,.45,.27,3.46,-.04,.48], [1,.65,.25,4.55,-.19,.64],
  ],
  'ngc4651-umbrella': [
    [0,-.45,.13,5.7,-.46,.77], [.25,-.55,.24,4.75,-.53,.75],
    [.58,.29,.37,4.48,.25,.70], [.79,.69,.36,4.28,.48,.74], [1,.88,.41,5.25,-.24,.73],
  ],
  'ngc55-hii': [
    [0,-.55,.02,5.55,-.36,.60], [.22,-.40,.06,4.5,-.17,.51],
    [.52,.02,.32,3.82,-.10,.53], [.79,.46,.5,3.9,-.06,.62], [1,.76,.48,5.1,-.25,.69],
  ],
  'am0644-ring': [
    [0,-.53,.17,5.17,-.78,.64], [.27,-.42,.27,4.05,-.73,.54],
    [.55,-.09,.32,3.52,-.66,.50], [.78,.47,.4,3.85,-.55,.54], [1,.78,.38,4.95,-.59,.63],
  ],
};

export function reachV15BatchPose(encounter: ReachV15BatchEncounter, center: Vector3,
  radius: number, fov: number, progress: number, inbound: boolean) {
  return reachV14ShotPose(shots[encounter], center, radius, fov, progress, inbound);
}
