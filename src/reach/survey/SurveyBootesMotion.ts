import type { ReachV14Stage3Encounter } from '../ReachV14Stage3';
import type { CameraObservation04C7 } from '../recipes/CameraObservation04C7';

export const SURVEY_BOOTES_LEAVING_CROWD_ID = 'survey-bootes-leaving-crowd';

export interface SurveyBootesLeavingCrowd extends Omit<CameraObservation04C7, 'encounter' | 'id'> {
  readonly id: typeof SURVEY_BOOTES_LEAVING_CROWD_ID;
  readonly encounter: Extract<ReachV14Stage3Encounter, 'bootes-void'>;
  readonly choreographySeconds: number;
}

export const SURVEY_BOOTES_LEAVING_CROWD: SurveyBootesLeavingCrowd = Object.freeze({
  id: SURVEY_BOOTES_LEAVING_CROWD_ID,
  encounter: 'bootes-void',
  historicalEndpoint: true,
  choreographySeconds: 480,
  camera: Object.freeze({ axis: Object.freeze([0, 1, 0] as const), degreesPerSecond: 0, rampSeconds: 0, maxDegrees: 0 }),
  card: Object.freeze(['Motion', 'Measured DESI galaxies; illustrative withdrawal into the void'] as const),
});

export function surveyBootesMotion(id: string | undefined): SurveyBootesLeavingCrowd | undefined {
  return id === SURVEY_BOOTES_LEAVING_CROWD_ID ? SURVEY_BOOTES_LEAVING_CROWD : undefined;
}

export function useBootesSurveyPopulation(recipeRevision: number | undefined, motionId: string | undefined): boolean {
  return recipeRevision === 3 || motionId === SURVEY_BOOTES_LEAVING_CROWD_ID;
}