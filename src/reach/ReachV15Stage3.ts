import type { Vector3 } from 'three';
import type { LandmarkDef } from '../data/landmarks';
import type { ReachStop } from './ReachDestinations';
import { reachV14ShotPose, type ReachV14Shot } from './ReachV14Stage1';

export const REACH_V15_STAGE3_INFO = {
  'at2022cmc-beamed': { name: 'AT2022cmc', kind: 'Relativistic jetted tidal disruption event',
    distance: 'About 8.7 billion light-years (light-travel distance)',
    description: 'The transient is at redshift 1.193. A disrupted star powered a jet aimed close to Earth. Relativistic beaming makes the approaching jet dominate. The compact source and one-sided afterglow are schematic.' },
  'ngc3079-bubbles': { name: 'NGC 3079', kind: 'Nuclear superbubbles | X-ray false colour',
    distance: 'About 67 million light-years',
    description: 'Two outflow cavities lie above and below the edge-on disc. Purple shows reconstructed X-ray rim emission. Chandra traced the upper bubble more clearly than the fainter lower one.' },
  'pictora-hotspot': { name: 'Pictor A', kind: 'Radio lobes and X-ray jet | False colour',
    distance: 'About 500 million light-years (light-travel distance)',
    description: 'The radio galaxy is at redshift 0.035. A narrow jet leads toward a bright terminal hotspot roughly 800,000 light-years from the active nucleus. Teal marks radio lobes and violet traces the X-ray jet and hotspot in this schematic.' },
  'holmberg2x1-knots': { name: 'Holmberg II X-1', kind: 'Ultraluminous X-ray source | False-colour radio knots',
    distance: 'About 11 million light-years',
    description: 'A diffuse emission nebula surrounds the X-ray source. Cyan marks three compact radio components, with two offset knots flanking the source. Their spacing is enlarged for this view.' },
  'at2018cow-decay': { name: 'AT2018cow', kind: 'Fast blue optical transient | Time compressed',
    distance: 'About 205 million light-years',
    description: 'A brilliant blue-white point appeared off-centre in the host galaxy CGCG 137-068 and faded rapidly. This compressed optical sequence follows a single decline while the host remains in view.' },
};

export type ReachV15Stage3Encounter = keyof typeof REACH_V15_STAGE3_INFO;
export const isReachV15Stage3Encounter = (id: string): id is ReachV15Stage3Encounter =>
  Object.hasOwn(REACH_V15_STAGE3_INFO, id);

// Positions anchor the objects. The radii set the scale of the schematic scenes.
const definitions = [
  ['l-v15-at2022cmc', 'at2022cmc-beamed', 203.6800, 33.21685, 3_770_000_000, 56_000, 40],
  ['l-v15-ngc3079', 'ngc3079-bubbles', 150.4908, 55.6798, 20_600_000, 7_500, 40],
  ['l-v15-pictora', 'pictora-hotspot', 79.9572, -45.77885, 150_000_000, 115_000, 44],
  ['l-v15-holmberg2x1', 'holmberg2x1-knots', 124.8708, 70.70539, 3_390_000, 72, 39],
  ['l-v15-at2018cow', 'at2018cow-decay', 244.00092, 22.26803, 63_000_000, 5_200, 39],
] as const;

export const REACH_V15_STAGE3_LANDMARKS: readonly LandmarkDef[] = definitions.map(
  ([id, encounter, ra, dec, distancePc, radiusPc]) => ({
    id, name: REACH_V15_STAGE3_INFO[encounter].name, kind: 'cluster', galaxy: null,
    ra, dec, distancePc, radiusPc, absMag: 65, color: [0, 0, 0],
    summary: REACH_V15_STAGE3_INFO[encounter].kind,
    description: REACH_V15_STAGE3_INFO[encounter].description, facts: {},
  }));

export const REACH_V15_STAGE3_STOPS: readonly ReachStop[] = definitions.map(([id, encounter]) => ({
  id, label: REACH_V15_STAGE3_INFO[encounter].name, profile: 'landmark',
  ref: { kind: 'landmark', landmarkId: id }, developerEncounter: encounter,
}));

const holds = Object.fromEntries(definitions.map(definition => [definition[1], definition[6]]));
export const reachV15Stage3ObserveSeconds = (encounter: ReachV15Stage3Encounter) => holds[encounter];

const shots: Record<ReachV15Stage3Encounter, readonly ReachV14Shot[]> = {
  'at2022cmc-beamed': [
    [0,-.60,.19,5.49,-.56,.77], [.22,-.51,.31,4.23,-.82,.53],
    [.49,-.18,.29,3.82,-.39,.51], [.73,.67,.33,3.70,.17,.66], [1,.96,.28,5.68,-.24,.75],
  ],
  'ngc3079-bubbles': [
    [0,-.56,.18,5.78,-.13,.67], [.22,-.56,.41,4.37,-.08,.88],
    [.49,.02,.19,3.72,-.07,.52], [.72,.59,-.23,3.88,-.04,.30], [1,.83,-.35,5.52,-.22,.63],
  ],
  'pictora-hotspot': [
    [0,-.53,.14,6.25,-.18,.80], [.24,-.75,.16,4.73,-.35,.59],
    [.49,.03,.21,4.43,.13,.66], [.77,.94,.43,3.70,.89,.86], [1,1.09,.52,6.03,.02,.79],
  ],
  'holmberg2x1-knots': [
    [0,-.56,.24,5.54,-.43,.75], [.22,-.44,.24,4.24,-.47,.65],
    [.49,.03,.26,3.49,-.39,.50], [.74,.62,.09,3.17,-.22,.51], [1,.86,.38,5.25,-.34,.70],
  ],
  'at2018cow-decay': [
    [0,-.57,.06,5.56,-.83,.67], [.15,-.48,.10,3.80,-.63,.43],
    [.44,.09,.13,3.66,-.58,.44], [.77,.59,.38,4.45,-.62,.59], [1,.79,.36,5.61,-.73,.71],
  ],
};

export function reachV15Stage3Pose(encounter: ReachV15Stage3Encounter, center: Vector3,
  radius: number, fov: number, progress: number, inbound: boolean) {
  return reachV14ShotPose(shots[encounter], center, radius, fov, progress, inbound);
}
