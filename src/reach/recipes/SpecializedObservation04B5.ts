import { reachV14FlareCue, reachV14KilonovaCue } from '../ReachV14Stage4';
import { ORC1_ENCOUNTER, ORC1_OBSERVATION_CAMERA } from '../ReachV15Orc1';
import type { V17SubjectMotion } from './V17SubjectMotionR2';

type Encounter = 'at2022tsd-flares' | 'gw170817-kilonova' | 'n6946bh1-fade' | typeof ORC1_ENCOUNTER;

export interface SpecializedObservation extends Pick<V17SubjectMotion, 'camera' | 'reframe'> {
  readonly id: string;
  readonly encounter: Encounter;
  readonly historicalEndpoint: true;
  readonly card: (progress: number) => readonly [string, string];
}

function define(encounter: Encounter, card: SpecializedObservation['card'],
  camera?: SpecializedObservation['camera']): SpecializedObservation {
  return Object.freeze({ id: 'specialized-observation-04b5:' + encounter, encounter, historicalEndpoint: true, card, camera });
}

export const SPECIALIZED_OBSERVATIONS = Object.freeze({
  'l-v14-at2022tsd': define('at2022tsd-flares', progress => ['Optical epoch', progress >= 0.9
    ? 'Quiet interval after selected flares' : reachV14FlareCue(progress).label + ', reconstructed']),
  'l-v14-gw170817': define('gw170817-kilonova', progress => ['Optical epoch',
    reachV14KilonovaCue(progress).label + ', reconstructed']),
  'l-v15-n6946bh1': define('n6946bh1-fade', () => ['Time shown', '2009 optical disappearance and later infrared source, reconstructed']),
  'l-v15-orc1': define(ORC1_ENCOUNTER, () => ['View', 'Schematic perspective on fixed radio emission'], ORC1_OBSERVATION_CAMERA),
});

const byId = new Map(Object.values(SPECIALIZED_OBSERVATIONS).map(motion => [motion.id, motion]));
export const specializedObservation = (id: string | undefined): SpecializedObservation | undefined =>
  id === undefined ? undefined : byId.get(id);
