import type { Vector3 } from 'three';
import type { LandmarkDef } from '../data/landmarks';
import type { ReachStop } from './ReachDestinations';
import { reachV14ShotPose, type ReachV14Shot } from './ReachV14Stage1';

const encounters = {
  'guitar-nebula': {
    name: 'Guitar Nebula',
    kind: 'Pulsar bow shock | H-alpha and X-ray false colour',
    distance: 'About 2,700 light-years',
    description: 'Past positions of PSR B2224+65 trace the unequal hydrogen bubbles. Blue marks the narrow X-ray filament leaving the head obliquely. The depth of the emission is reconstructed.',
    anchor: [336.46817, 65.59272, 830, .43], hold: 42, visibility: 16,
    shots: [[0,-.72,.20,5.25,-.16,.72], [.26,-.54,.04,4.55,-.14,.86],
      [.54,.28,.01,4.52,-.13,.92], [.78,.81,.28,4.66,.07,.86], [1,.96,.35,5.49,-.07,.73]],
  },
  'red-rectangle': {
    name: 'Red Rectangle',
    kind: 'Post-AGB binary outflow | Optical reconstruction',
    distance: 'About 2,300 light-years (adopted)',
    description: 'An equatorial dust disc hides the central binary. Warm scattered light traces the disc edges and forms an X above and below it. Bright rungs cross the lobes. The walls and waist are reconstructed in depth.',
    anchor: [94.99292, -10.63743, 710, .034], hold: 44, visibility: 14,
    shots: [[0,-1.02,.16,5.70,0,.54], [.23,-1.03,.30,5.43,0,.61],
      [.50,.06,.14,5.49,0,.65], [.76,1.25,-.24,5.58,.02,.61], [1,1.38,-.35,5.95,.02,.51]],
  },
  mira: {
    name: 'Mira and its ultraviolet wake',
    kind: 'Evolved binary and bow shock | Ultraviolet false colour',
    distance: 'About 350 light-years (adopted)',
    description: 'Mira sheds material as it moves through interstellar gas. The ultraviolet wake is about 13 light-years long at the adopted distance. Faint gas and the stellar source use separate brightness scales.',
    anchor: [34.83661, -2.97764, 107, 1.22], hold: 46, visibility: 20,
    shots: [[0,-1.56,.54,5.25,-.56,-.09], [.22,-1.23,.38,4.52,-.40,-.06],
      [.56,-.40,.05,3.91,.25,.06], [.79,.64,.16,3.35,.97,.10], [1,1.18,.47,5.48,.22,.11]],
  },
  taffy: {
    name: 'Taffy Galaxies',
    kind: 'Galaxy collision | CO emission in false colour',
    distance: 'About 200 million light-years (adopted)',
    description: 'Cold molecular gas forms a turbulent bridge between UGC 12914 and UGC 12915. The discs frame the bridge. Sparse bright knots represent the limited star formation seen between them.',
    anchor: [.417083, 23.490167, 62_000_000, 18_500], hold: 44, visibility: 16,
    shots: [[0,-.74,.26,5.56,-.14,.05], [.19,-.62,.12,4.62,-.10,.04],
      [.50,-.10,.35,3.48,.04,.03], [.76,.61,.52,3.88,.10,.15], [1,.98,.46,5.47,.02,.08]],
  },
  '3c321': {
    name: '3C 321',
    kind: 'Radio galaxy interaction | Radio and X-ray false colour',
    distance: 'About 1.25 billion light-years (light-travel distance)',
    description: 'The active galaxy sends a narrow jet toward the edge of its companion. The jet flares and bends beyond that encounter. The compact region is shown here with schematic line-of-sight depth.',
    anchor: [232.93110, 24.07194, 402_000_000, 12_000], hold: 45, visibility: 17,
    shots: [[0,-.85,.12,5.54,-.21,.18], [.24,-.73,.26,4.49,-.16,.18],
      [.51,-.18,.38,3.75,.02,.17], [.76,.71,.54,4.13,.21,.24], [1,1.15,.40,5.66,.10,.23]],
  },
} satisfies Record<string, {
  name: string; kind: string; distance: string; description: string;
  anchor: [number, number, number, number]; hold: number; visibility: number; shots: readonly ReachV14Shot[];
}>;

export type ReachV16Encounter = keyof typeof encounters;
export const isReachV16Encounter = (id: string): id is ReachV16Encounter => Object.hasOwn(encounters, id);
const ids = Object.keys(encounters) as ReachV16Encounter[];
export const REACH_V16_INFO = encounters;
export const REACH_V16_LANDMARKS: readonly LandmarkDef[] = ids.map(encounter => {
  const { name, kind, description, anchor: [ra, dec, distancePc, radiusPc] } = encounters[encounter];
  return { id: 'l-v16-' + encounter, name, kind: 'cluster', galaxy: null, ra, dec, distancePc, radiusPc,
    absMag: 65, color: [0, 0, 0], summary: kind, description, facts: {} };
});
export const REACH_V16_STOPS: readonly ReachStop[] = ids.map((encounter, index) => ({
  id: REACH_V16_LANDMARKS[index].id, label: encounters[encounter].name, profile: 'landmark',
  ref: { kind: 'landmark', landmarkId: REACH_V16_LANDMARKS[index].id }, developerEncounter: encounter,
}));
export const reachV16Hold = (encounter: ReachV16Encounter) => encounters[encounter].hold;
export const reachV16Visibility = (encounter: ReachV16Encounter) => encounters[encounter].visibility;

export function reachV16Pose(encounter: ReachV16Encounter, center: Vector3, radius: number,
  fov: number, progress: number, inbound: boolean) {
  return reachV14ShotPose(encounters[encounter].shots, center, radius, fov, progress, inbound);
}
