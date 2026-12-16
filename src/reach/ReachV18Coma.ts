import type { LandmarkDef } from '../data/landmarks';

const PC_KM = 3.0856775814913673e13;
import type { ReachStop } from './ReachDestinations';
import { REACH_V18_INTEGRATION_COMA } from './ReachV18ComaFlag';

/** Insertion: Mice Galaxies → Coma → Abell 1367 orphan cloud (DISTANCE-PLAN / insertions.csv). */
export const REACH_V18_COMA_PLACEMENTS = REACH_V18_INTEGRATION_COMA ? [{
  before: 'l-v15-ngc4676', ids: ['l-v18-coma'], after: 'l-v14-abell1367',
}] as const : [] as const;

const COMA_ANCHOR = { ra: 194.95, dec: 27.98, distancePc: 99_400, z: 0.0233763 } as const;

export const REACH_V18_COMA_STOP: ReachStop | null = REACH_V18_INTEGRATION_COMA ? {
  id: 'l-v18-coma',
  label: 'Coma Cluster — Inside the Crowd',
  profile: 'landmark',
  ref: { kind: 'landmark', landmarkId: 'l-v18-coma' },
  developerEncounter: 'coma-inside-crowd',
} : null;

export const REACH_V18_COMA_LANDMARK: LandmarkDef | null = REACH_V18_INTEGRATION_COMA ? {
  id: 'l-v18-coma',
  name: 'Coma Cluster — Inside the Crowd',
  kind: 'cluster',
  galaxy: null,
  ra: COMA_ANCHOR.ra,
  dec: COMA_ANCHOR.dec,
  distancePc: COMA_ANCHOR.distancePc,
  radiusPc: 1_500_000 / PC_KM,
  absMag: 65,
  color: [0, 0, 0],
  summary: 'Rich galaxy cluster (Abell 1656)',
  description: 'A crossing from the outer field into a crowd of elliptical galaxies at the accepted Stage 05B-3B cluster centre. Member depths are statistically reconstructed; observed sky positions.',
  facts: { redshift: String(COMA_ANCHOR.z) },
} : null;