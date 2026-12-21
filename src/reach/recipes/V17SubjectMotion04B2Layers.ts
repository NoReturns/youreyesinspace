import type { ShaderMaterial } from 'three';
import { updateReachV17Materials } from '../ReachV17Stage1Layers';
import { updateReachV17Stage2Materials } from '../ReachV17Stage2Layers';
import { updateReachV17Stage4Materials } from '../ReachV17Stage4Layers';
import { v17Clock04B2, v17CycleClock, v17FlowPhases, type V17SubjectMotion04B2 } from './V17SubjectMotion04B2';

/**
 * Applies a Stage 04B-2 revision 2 subject clock to the encounter's existing layer materials
 * (`V17SubjectMotion04B2.ts`) through the accepted layer update functions. At `seconds` 0 every encounter is
 * identical to the accepted update at progress 1.
 * - HR 8799 (`continue`): the accepted orbits at the continued clock.
 * - WR 140 (`cycle`): the accepted shells at the wrapped clock (`v17CycleClock`).
 * - 3C 75 (`flow`): the accepted jets with the primary flow copy as `clock` and the second copy and its weight
 *   in `flow2` and `flowMix` (the Stage 04B-2 uniforms, zero on the accepted timeline).
 * - Radcliffe Wave and Africa Nebula (`hold`): the accepted progress-1 state, which is the end of each
 *   encounter's finite sequence (the 40-million-year model limit; the 2025 image).
 */
export function updateV17SubjectMotion04B2Layers(motion: V17SubjectMotion04B2, materials: readonly ShaderMaterial[],
  seconds: number): void {
  const id = motion.encounter;
  if (id === 'hr8799') updateReachV17Stage2Materials(id, materials, v17Clock04B2(motion, seconds));
  // WR 140's shells do not use the Earth-facing term, which only LL Pegasi reads.
  else if (id === 'wr140') updateReachV17Materials(id, materials, v17CycleClock(v17Clock04B2(motion, seconds), motion.period), 1);
  else if (id === 'threec75') {
    updateReachV17Stage4Materials(id, materials, 1);
    const { primary, second, weight } = v17FlowPhases(motion, seconds), { uniforms } = materials[0];
    uniforms.clock.value = primary;
    uniforms.flow2.value = second;
    uniforms.flowMix.value = weight;
  } else updateReachV17Stage4Materials(id, materials, 1);
}
