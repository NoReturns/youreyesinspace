import type { Vector3 } from 'three';
import type { LandmarkDef } from '../data/landmarks';
import type { ReachStop } from './ReachDestinations';
import { reachV14ShotPose, type ReachV14Shot } from './ReachV14Stage1';

export const REACH_V15_STAGE2_INFO = {
  'arp194-splash': { name: 'Arp 194', kind: 'Tidal splash bridge | Optical and H-alpha',
    distance: 'About 600 million light-years',
    description: 'A chain of young clusters and ionized gas runs from the disturbed northern system toward the southern galaxy. The bright knots trace star formation in tidally displaced material.' },
  'jo206-tendrils': { name: 'JO206', kind: 'Jellyfish galaxy | Ionized gas and young stars',
    distance: 'About 720 million light-years (light-travel distance)',
    description: 'The galaxy is at redshift 0.0513. Ram pressure strips gas from the disc in cluster IIZw108. Irregular tendrils and star-forming clumps extend at least 90 kpc in projection.' },
  'ic3418-fireballs': { name: 'IC 3418', kind: 'Virgo dwarf | Stellar fireball chains',
    distance: 'About 54 million light-years',
    description: 'Compact young clusters and short stellar wakes punctuate a 17 kpc ultraviolet-bright tail. Stars formed in the displaced gas and then moved differently from it.' },
  'ngc4490-bridge': { name: 'NGC 4485 / 4490 (Cocoon)', kind: 'Unequal interacting dwarf galaxies',
    distance: 'About 24 million light-years',
    description: 'The smaller NGC 4485 is distorted beside the larger NGC 4490. A patchy bridge of gas and stars joins the dwarfs, with young clusters along the interaction zone.' },
  'ngc4676-mice': { name: 'Mice Galaxies (NGC 4676)', kind: 'Interacting pair | Twin stellar tidal tails',
    distance: 'About 300 million light-years',
    description: 'Each disturbed galaxy has its own long tidal tail. The northern tail looks nearly straight in projection, while the fainter southern tail fans into a broad curve.' },
};

export type ReachV15Stage2Encounter = keyof typeof REACH_V15_STAGE2_INFO;
export const isReachV15Stage2Encounter = (id: string): id is ReachV15Stage2Encounter =>
  Object.hasOwn(REACH_V15_STAGE2_INFO, id);

// Sky positions anchor the objects. Radius scales each schematic scene.
const definitions = [
  ['l-v15-arp194', 'arp194-splash', 179.4884, 36.3797, 180_000_000, 26_000, 39],
  ['l-v15-jo206', 'jo206-tendrils', 318.4475, 2.4765, 215_000_000, 40_000, 41],
  ['l-v15-ic3418', 'ic3418-fireballs', 187.9329, 11.4022, 16_700_000, 8_000, 36],
  ['l-v15-ngc4490', 'ngc4490-bridge', 187.6391, 41.6621, 7_360_000, 6_400, 38],
  ['l-v15-ngc4676', 'ngc4676-mice', 191.5424, 30.7316, 92_000_000, 35_000, 40],
] as const;

export const REACH_V15_STAGE2_LANDMARKS: readonly LandmarkDef[] = definitions.map(
  ([id, encounter, ra, dec, distancePc, radiusPc]) => ({
    id, name: REACH_V15_STAGE2_INFO[encounter].name, kind: 'cluster', galaxy: null,
    ra, dec, distancePc, radiusPc, absMag: 65, color: [0, 0, 0],
    summary: REACH_V15_STAGE2_INFO[encounter].kind,
    description: REACH_V15_STAGE2_INFO[encounter].description, facts: {},
  }));

export const REACH_V15_STAGE2_STOPS: readonly ReachStop[] = definitions.map(([id, encounter]) => ({
  id, label: REACH_V15_STAGE2_INFO[encounter].name, profile: 'landmark',
  ref: { kind: 'landmark', landmarkId: id }, developerEncounter: encounter,
}));

const holds = Object.fromEntries(definitions.map(definition => [definition[1], definition[6]]));
export const reachV15Stage2ObserveSeconds = (encounter: ReachV15Stage2Encounter) => holds[encounter];

const shots: Record<ReachV15Stage2Encounter, readonly ReachV14Shot[]> = {
  'arp194-splash': [
    [0,-.48,.18,5.88,-.19,.83], [.24,-.62,.27,4.8,-.12,.71],
    [.49,-.10,.22,4.05,-.13,.56], [.74,.41,-.04,4.08,.02,.29], [1,.62,-.19,5.63,-.18,.70],
  ],
  'jo206-tendrils': [
    [0,-.47,.13,5.78,-.87,.73], [.23,-.66,.18,4.62,-.98,.52],
    [.49,-.02,.34,4.18,-.48,.55], [.75,.72,.28,3.65,.03,.46], [1,.85,.40,5.75,-.67,.68],
  ],
  'ic3418-fireballs': [
    [0,-.54,.21,5.44,-.55,.70], [.23,-.72,.38,4.59,-.68,.56],
    [.49,.00,.47,3.85,-.28,.47], [.75,.83,.18,3.53,.17,.25], [1,1.04,.25,5.38,-.30,.53],
  ],
  'ngc4490-bridge': [
    [0,-.48,-.14,5.32,-.88,.62], [.23,-.64,-.28,4.26,-.78,.53],
    [.49,-.16,.04,3.93,-.61,.53], [.75,.43,.44,4.05,-.20,.75], [1,.58,.36,5.45,-.80,.67],
  ],
  'ngc4676-mice': [
    [0,-.48,.05,5.79,-.56,1.08], [.23,-.52,-.27,4.6,-.51,.72],
    [.49,.08,.03,4.75,-.42,.97], [.75,.48,.51,4.52,-.24,1.12], [1,.66,.63,5.73,-.48,1.03],
  ],
};

export function reachV15Stage2Pose(encounter: ReachV15Stage2Encounter, center: Vector3,
  radius: number, fov: number, progress: number, inbound: boolean) {
  return reachV14ShotPose(shots[encounter], center, radius, fov, progress, inbound);
}
