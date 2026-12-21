import type { ShaderMaterial, Vector3 } from 'three';
import { updateReachV17Stage2Materials } from '../ReachV17Stage2Layers';
import { epsAurBared, epsAurDisc, updateReachV17Stage3Materials } from '../ReachV17Stage3Layers';
import { v17SubjectClock, v17SubjectRestClock, type V17SubjectMotion } from './V17SubjectMotionR2';

/**
 * Applies a Stage 04B-1 revision 2 subject clock to the encounter's existing layer materials
 * (`V17SubjectMotionR2.ts`). It calls the accepted layer timeline with the continued clock, which the
 * accepted code already defines past progress 1 (orbits, spins and flows are linear in it, and staged
 * cues such as SS 433's widening view are clamped at their final value). Epsilon Aurigae's disc
 * translation, Luhman 16's zonal cloud drift and HH 211's bow shocks are evaluated on their own,
 * eased-to-rest clocks. At `seconds` 0 this is
 * identical to the accepted update at progress 1. The one accepted-layer change is HH 211's separate `shock` uniform,
 * which the accepted update sets equal to `clock`, so revision 1 renders identically.
 */
export function updateV17SubjectMotionLayers(motion: V17SubjectMotion, materials: readonly ShaderMaterial[],
  seconds: number): void {
  const clock = v17SubjectClock(motion, seconds);
  const id = motion.encounter;
  if (id === 'hh211' || id === 'ss433') {
    updateReachV17Stage3Materials(id, materials, clock);
    // HH 211: the knots keep the continued clock; the bow shocks ('shock') come to rest.
    if (motion.rest === 'bow-shocks') materials[0].uniforms.shock.value = v17SubjectRestClock(motion, seconds);
  }
  else if (id === 'epsaur') {
    updateReachV17Stage3Materials(id, materials, clock);
    const held = v17SubjectRestClock(motion, seconds);
    const { uniforms } = materials[0];
    epsAurDisc(held, uniforms.disc.value as Vector3);
    uniforms.bared.value = epsAurBared(held);
  } else {
    updateReachV17Stage2Materials(id, materials, clock);
    // Luhman 16: the spin matrices keep the continued clock; only the shader's zonal drift reads `clock`.
    if (motion.rest === 'zonal-shear') materials[0].uniforms.clock.value = v17SubjectRestClock(motion, seconds);
  }
}
