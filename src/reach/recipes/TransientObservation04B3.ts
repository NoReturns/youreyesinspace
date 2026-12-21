import type { V17SubjectMotion } from './V17SubjectMotionR2';
import { reachSn1993jEpoch, SN1993J_EPOCHS } from '../ReachV13Stage2';
import { fireworksCue } from '../ReachV12Stage4';

type CardRow = readonly [string, string];
type TransientEncounter = 'v838-echo' | 'sn1987a-shock' | 'sn1993j-radio' | 'fireworks-history' | 'refsdal-delay' | 'at2019qiz';

export interface TransientObservation extends Pick<V17SubjectMotion, 'camera' | 'reframe'> {
  readonly id: string;
  readonly encounter: TransientEncounter;
  readonly historicalEndpoint: true;
  /** Labels the inherited finite timeline and the held state, using playback progress only for existing cues. */
  readonly card: (progress: number) => CardRow;
}

function define(encounter: TransientEncounter, card: TransientObservation['card'],
  camera?: V17SubjectMotion['camera']): TransientObservation {
  return Object.freeze({ id: 'transient-observation-04b3:' + encounter, encounter, historicalEndpoint: true, card, camera });
}

const skyNorth = Object.freeze([0, 1, 0] as const);

export const TRANSIENT_OBSERVATIONS = Object.freeze({
  'l-v838-echo': define('v838-echo', () => ['Time shown', '2002 outburst and reconstructed light echo'],
    Object.freeze({ axis: skyNorth, degreesPerSecond: 0.055, rampSeconds: 18, maxDegrees: 12 })),
  'l-sn1987a': define('sn1987a-shock', () => ['Time shown', 'Historical ring brightening, reconstructed'],
    Object.freeze({ axis: skyNorth, degreesPerSecond: -0.065, rampSeconds: 18, maxDegrees: 16 })),
  'l-v13-sn1993j': define('sn1993j-radio', progress => {
    const { year } = SN1993J_EPOCHS[reachSn1993jEpoch(progress)];
    return ['Radio epoch', year + (year === '2001' ? ' (5 GHz)' : ' (8.4 GHz)')];
  }),
  'l-v12-ngc6946': define('fireworks-history', progress => [
    'Supernova', fireworksCue(progress)?.name ?? 'Four selected events, 1980-2017',
  ], Object.freeze({ axis: skyNorth, degreesPerSecond: 0.045, rampSeconds: 16, maxDegrees: 10 })),
  'l-v14-refsdal': define('refsdal-delay', () => ['Time shown', '2014-15 optical and near-infrared reconstruction']),
  'l-v16-at2019qiz': define('at2019qiz', () => ['Time shown', '2019 optical flare, reconstructed']),
});

const byId = new Map(Object.values(TRANSIENT_OBSERVATIONS).map(motion => [motion.id, motion]));
export const transientObservation = (id: string | undefined): TransientObservation | undefined =>
  id === undefined ? undefined : byId.get(id);
