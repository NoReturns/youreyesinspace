import { Matrix4, Quaternion, Vector3 } from 'three';
import { PARSEC_KM } from '../core/constants';
import { raDecToScene } from '../math/frames';
import type { GalaxyModel } from '../galaxy/GalaxyModel';

export const CARTWHEEL_GALAXY_ID = 'g55';
export const QUINTET_GALAXY_ID = 'g56';
export const HORSESHOE_GALAXY_ID = 'g57';

export interface ReachEncounterImage {
  file: string;
  caption: string;
  longEdgeRadii: number;
  details?: {
    kind: string;
    name: string;
    rows: readonly (readonly [string, string])[];
  };
  anchor: readonly [number, number]; // target point in image coordinates, measured from upper left
}

export const REACH_ENCOUNTER_IMAGES = {
  'sombrero-optical': {
    file: 'v16-sombrero-continuum.png',
    caption: 'Optical reconstruction with diffuse halo and foreground dust absorption.',
    longEdgeRadii: 3.45, anchor: [0.5,0.5],
  },
  'zigzag-lens': {
    file: 'v16-zigzag-foreground.png',
    caption: 'Reconstructed continuum of the nearer deflector.',
    longEdgeRadii: 3.2, anchor: [0.5, 0.5],
  },
  'qiz-host': {
    file: 'v16-qiz-host.png',
    caption: 'Illustrative optical host continuum around the unresolved nuclear flare.',
    longEdgeRadii: 3.2, anchor: [0.5, 0.5],
  },
  m64: {
    file: 'm64.png',
    caption: 'Hubble view of the central region and its dark dust band.',
    longEdgeRadii: 1.5, anchor: [0.51, 0.49],
  },
  cartwheel: {
    file: 'cartwheel.png',
    caption: 'Webb near- and mid-infrared composite of the collision rings and nearby companions.',
    longEdgeRadii: 2.3, anchor: [0.59, 0.54],
  },
  quintet: {
    file: 'quintet.png',
    caption: 'Four galaxies are interacting. The fifth visible galaxy, NGC 7320, lies in the foreground.',
    longEdgeRadii: 2.3, anchor: [0.56, 0.40],
    details: {
      kind: 'Galaxy group', name: "Stephan's Quintet (HCG 92)",
      rows: [['Interacting group', 'About 290 million light-years away'],
        ['Foreground NGC 7320', 'About 40 million light-years away']],
    },
  },
  horseshoe: {
    file: 'horseshoe.png',
    caption: 'The golden foreground galaxy bends light from a more distant star-forming galaxy into the blue arc.',
    longEdgeRadii: 2.5, anchor: [0.50, 0.50],
    details: {
      kind: 'Gravitational lens', name: 'Cosmic Horseshoe (LRG 3-757)',
      rows: [['Foreground lens redshift', '0.444'], ['Background source redshift', '2.379'],
        ['Lens light-travel distance', 'About 4.8 billion light-years']],
    },
  },
} as const satisfies Record<string, ReachEncounterImage>;

export type ReachEncounterImageId = keyof typeof REACH_ENCOUNTER_IMAGES;

/** One authored sky orientation, independent of the local monitor's view offset. */
export function reachImageAxes(centerPc: Vector3, equatorialNorth = false): { direction: Vector3; up: Vector3 } {
  const direction = centerPc.clone().normalize().negate();
  const up = raDecToScene(0, 90);
  if (!equatorialNorth && Math.abs(direction.dot(up)) > 0.99) up.set(0, 0, 1);
  up.addScaledVector(direction, -up.dot(direction)).normalize();
  return { direction, up };
}

export function reachImageVantage(model: GalaxyModel, imageId: ReachEncounterImageId, verticalFovRad: number) {
  const { direction, up } = reachImageAxes(model.center);
  const halfEdge = REACH_ENCOUNTER_IMAGES[imageId].longEdgeRadii * model.radius * PARSEC_KM / 2;
  const distanceKm = halfEdge / (0.36 * Math.tan(verticalFovRad / 2));
  return { direction, up, distanceKm };
}

export function reachImageOrientation(centerPc: Vector3, out: Quaternion, equatorialNorth = false): void {
  const { direction, up } = reachImageAxes(centerPc, equatorialNorth);
  out.setFromRotationMatrix(new Matrix4().lookAt(direction, new Vector3(), up));
}
