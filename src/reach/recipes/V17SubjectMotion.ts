import type { ShaderMaterial, Vector3 } from 'three';
import { v17CameraAxis, v17CameraDegrees, v17ReframeDegrees, v17SubjectMotion, type V17SubjectMotion } from './V17SubjectMotionR2';
import { updateV17SubjectMotionLayers } from './V17SubjectMotionR2Layers';
import { v17CameraAxis04B2, v17SubjectMotion04B2, type V17SubjectMotion04B2 } from './V17SubjectMotion04B2';
import { reachDeveloperAxes } from '../ReachStage1';
import { periodicObservation, type PeriodicObservation } from './PeriodicObservation04B4';
import { cameraObservation04C2, type CameraObservation04C2 } from './CameraObservation04C2';
import { cameraObservation04C3, type CameraObservation04C3 } from './CameraObservation04C3';
import { cameraObservation04C4, type CameraObservation04C4 } from './CameraObservation04C4';
import { cameraObservation04C5, type CameraObservation04C5 } from './CameraObservation04C5';
import { cameraObservation04C6, type CameraObservation04C6 } from './CameraObservation04C6';
import { cameraObservation04C7, type CameraObservation04C7 } from './CameraObservation04C7';
import { cameraObservation04C8, type CameraObservation04C8 } from './CameraObservation04C8';
import { cameraObservation04C9, type CameraObservation04C9 } from './CameraObservation04C9';
import { cameraObservation04C10, type CameraObservation04C10 } from './CameraObservation04C10';
import { cameraObservation04C11, type CameraObservation04C11 } from './CameraObservation04C11';
import { cameraObservation04C12, type CameraObservation04C12 } from './CameraObservation04C12';
import { cameraObservation04C13, type CameraObservation04C13 } from './CameraObservation04C13';
import { cameraObservation04C14, type CameraObservation04C14 } from './CameraObservation04C14';
import { cameraObservation04C15, type CameraObservation04C15 } from './CameraObservation04C15';
import { cameraObservation04C16, type CameraObservation04C16 } from './CameraObservation04C16';
import { cameraObservation04C17, type CameraObservation04C17 } from './CameraObservation04C17';
import { cameraObservation04C18, type CameraObservation04C18 } from './CameraObservation04C18';
import { cameraObservation04C19, type CameraObservation04C19 } from './CameraObservation04C19';
import { cameraObservation04C20, type CameraObservation04C20 } from './CameraObservation04C20';
import { cameraObservation04C21, type CameraObservation04C21 } from './CameraObservation04C21';
import { cameraObservation04C22, type CameraObservation04C22 } from './CameraObservation04C22';
import { cameraObservation04C23, type CameraObservation04C23 } from './CameraObservation04C23';
import { cameraObservation04C24, type CameraObservation04C24 } from './CameraObservation04C24';
import { cameraObservation04C1, type CameraObservation04C1 } from './CameraObservation04C1';
import { specializedObservation, type SpecializedObservation } from './SpecializedObservation04B5';
import { transientObservation, type TransientObservation } from './TransientObservation04B3';
import type { V18SystemMotion } from '../ReachV18Batch1';
import { v18Motion, type V18BodyMotion } from '../ReachV18Registry';
import { updateV17SubjectMotion04B2Layers } from './V17SubjectMotion04B2Layers';
import { surveyBootesMotion, type SurveyBootesLeavingCrowd } from '../survey/SurveyBootesMotion';
import { surveyComaMotion, type SurveyComaInsideCrowd } from '../survey/SurveyComaMotion';

/**
 * One lookup for every `encounter-motion` definition (Stage 04B-2). The Stage 04B-1 module and the Stage 04B-2
 * module stay separate and frozen; this resolves an id to whichever defines it and dispatches to that module's
 * own layer update and camera axis. Stage 04B-1 ids resolve and behave exactly as before.
 */
type V17LayerMotion = V17SubjectMotion | V17SubjectMotion04B2;
export type SubjectMotion = V17LayerMotion | V18SystemMotion | V18BodyMotion | TransientObservation | PeriodicObservation | SpecializedObservation | SurveyBootesLeavingCrowd | SurveyComaInsideCrowd | CameraObservation04C1 | CameraObservation04C2 | CameraObservation04C3 | CameraObservation04C4 | CameraObservation04C5 | CameraObservation04C6 | CameraObservation04C7 | CameraObservation04C8 | CameraObservation04C9 | CameraObservation04C10 | CameraObservation04C11 | CameraObservation04C12 | CameraObservation04C13 | CameraObservation04C14 | CameraObservation04C15 | CameraObservation04C16 | CameraObservation04C17 | CameraObservation04C18 | CameraObservation04C19 | CameraObservation04C20 | CameraObservation04C21 | CameraObservation04C22 | CameraObservation04C23 | CameraObservation04C24;
export const subjectMotion = (id: string | undefined): SubjectMotion | undefined =>
  surveyBootesMotion(id) ?? surveyComaMotion(id) ?? v17SubjectMotion(id) ?? v17SubjectMotion04B2(id) ?? v18Motion(id) ?? transientObservation(id) ?? periodicObservation(id) ?? specializedObservation(id) ?? cameraObservation04C1(id) ?? cameraObservation04C2(id) ?? cameraObservation04C3(id) ?? cameraObservation04C4(id) ?? cameraObservation04C5(id) ?? cameraObservation04C6(id) ?? cameraObservation04C7(id) ?? cameraObservation04C8(id) ?? cameraObservation04C9(id) ?? cameraObservation04C10(id) ?? cameraObservation04C11(id) ?? cameraObservation04C12(id) ?? cameraObservation04C13(id) ?? cameraObservation04C14(id) ?? cameraObservation04C15(id) ?? cameraObservation04C16(id) ?? cameraObservation04C17(id) ?? cameraObservation04C18(id) ?? cameraObservation04C19(id) ?? cameraObservation04C20(id) ?? cameraObservation04C21(id) ?? cameraObservation04C22(id) ?? cameraObservation04C23(id) ?? cameraObservation04C24(id);
const is04B2 = (motion: SubjectMotion): motion is V17SubjectMotion04B2 => 'subject' in motion;

export function updateSubjectMotionLayers(motion: V17LayerMotion, materials: readonly ShaderMaterial[], seconds: number): void {
  if (is04B2(motion)) updateV17SubjectMotion04B2Layers(motion, materials, seconds);
  else updateV17SubjectMotionLayers(motion, materials, seconds);
}
// The camera orbit and reframe have one meaning for both modules and read only `camera` and `reframe`, which
// both definitions declare with identical types, so the Stage 04B-1 functions evaluate both.
const timing = (motion: SubjectMotion) => motion as unknown as V17SubjectMotion;
export const subjectCameraDegrees = (motion: SubjectMotion, elapsed: number, duration: number): number =>
  v17CameraDegrees(timing(motion), elapsed, duration);
export const subjectReframeDegrees = (motion: SubjectMotion, elapsed: number, duration: number): number =>
  v17ReframeDegrees(timing(motion), elapsed, duration);
export function subjectCameraAxis(motion: SubjectMotion, centerPc: Vector3): Vector3 {
  if ('historicalEndpoint' in motion || 'system' in motion) return reachDeveloperAxes(motion.encounter, centerPc).up;
  if ('radiansPerDemo' in motion) {
    const axes = reachDeveloperAxes(motion.encounter, centerPc);
    const [x, y, z] = motion.camera?.axis ?? [0, 1, 0];
    return axes.right.multiplyScalar(x).addScaledVector(axes.up, y).addScaledVector(axes.direction, z).normalize();
  }
  return is04B2(motion) ? v17CameraAxis04B2(motion, centerPc) : v17CameraAxis(motion, centerPc);
}
