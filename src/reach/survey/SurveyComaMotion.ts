import type { ReachDeveloperEncounter } from '../ReachStage1';
import type { CameraObservation04C7 } from '../recipes/CameraObservation04C7';

export const SURVEY_COMA_INSIDE_CROWD_ID = 'survey-coma-inside-crowd';

export interface SurveyComaInsideCrowd extends Omit<CameraObservation04C7, 'encounter' | 'id'> {
  readonly id: typeof SURVEY_COMA_INSIDE_CROWD_ID;
  readonly encounter: Extract<ReachDeveloperEncounter, 'coma-inside-crowd'>;
  readonly choreographySeconds: number;
}

export const SURVEY_COMA_INSIDE_CROWD: SurveyComaInsideCrowd = Object.freeze({
  id: SURVEY_COMA_INSIDE_CROWD_ID,
  encounter: 'coma-inside-crowd',
  historicalEndpoint: true,
  choreographySeconds: 480,
  camera: Object.freeze({ axis: Object.freeze([0, 1, 0] as const), degreesPerSecond: 0, rampSeconds: 0, maxDegrees: 0 }),
  card: Object.freeze(['Motion', 'Reconstructed crossing into the Coma core; DESI-only analytic sprites (05B-3B path)'] as const),
});

export function surveyComaMotion(id: string | undefined): SurveyComaInsideCrowd | undefined {
  return id === SURVEY_COMA_INSIDE_CROWD_ID ? SURVEY_COMA_INSIDE_CROWD : undefined;
}

export function useComaSurveyPopulation(recipeRevision: number | undefined, motionId: string | undefined): boolean {
  return recipeRevision === 1 || motionId === SURVEY_COMA_INSIDE_CROWD_ID;
}