import type { ReachV15BatchEncounter } from '../ReachV15Stage1Batch';
import type { ReachV15Stage2Encounter } from '../ReachV15Stage2';
import type { CameraObservation04C1 } from './CameraObservation04C1';

type Encounter = Exclude<ReachV15BatchEncounter, 'cloud9-hi'> | ReachV15Stage2Encounter;

export interface CameraObservation04C3 extends Omit<CameraObservation04C1, 'encounter'> {
  readonly encounter: Encounter;
}

const skyNorth = Object.freeze([0, 1, 0] as const);
function define(encounter: Encounter, maxDegrees: number, degreesPerSecond: number,
  caption: string): CameraObservation04C3 {
  return Object.freeze({ id: 'camera-observation-04c3:' + encounter, encounter, historicalEndpoint: true,
    camera: Object.freeze({ axis: skyNorth, degreesPerSecond, rampSeconds: 18, maxDegrees }),
    card: Object.freeze(['View', caption] as const) });
}

export const CAMERA_OBSERVATIONS_04C3 = Object.freeze({
  'l-v15-ngc3314': define('ngc3314-overlap', 1.25, .009, 'Reconstructed overlap and foreground dust'),
  'l-v15-ngc4651': define('ngc4651-umbrella', 3, .022, 'Reconstructed tidal stream and canopy'),
  'l-v15-ngc55': define('ngc55-hii', 2.5, .018, 'Reconstructed disc and extraplanar H II regions'),
  'l-v15-am0644': define('am0644-ring', 4, .028, 'Reconstructed asymmetric ring and offset nucleus'),
  'l-v15-arp194': define('arp194-splash', 3.5, .025, 'Reconstructed tidal bridge and young clusters'),
  'l-v15-jo206': define('jo206-tendrils', 3, .022, 'Reconstructed gas tendrils and star-forming clumps'),
  'l-v15-ic3418': define('ic3418-fireballs', 3, .022, 'Reconstructed wake and young stellar knots'),
  'l-v15-ngc4490': define('ngc4490-bridge', 4, .028, 'Reconstructed dwarf pair and gas bridge'),
  'l-v15-ngc4676': define('ngc4676-mice', 3.5, .025, 'Reconstructed pair and contrasting tidal tails'),
});

const byId = new Map(Object.values(CAMERA_OBSERVATIONS_04C3).map(motion => [motion.id, motion]));
export const cameraObservation04C3 = (id: string | undefined): CameraObservation04C3 | undefined =>
  id === undefined ? undefined : byId.get(id);
