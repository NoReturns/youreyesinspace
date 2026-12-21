import type { DustLook } from './dust';
import type { RingLook, SmallBodySkin } from './material';
import type { CometLook } from '../comet/Coma';

export type SmallBodyId = 'didymos' | 'hyperion' | 'chariklo' | 'atlas3i';
export interface SmallBodyDesign {
  /** Prepared meshes, one for each member, in the order of the scene's members. */
  readonly meshes: readonly string[];
  readonly skins: readonly SmallBodySkin[];
  readonly rings?: RingLook;
  /** Shadow map sizes where a member does not need the full one. */
  readonly shadows?: readonly (number | undefined)[];
  readonly dust?: DustLook;
  /** Coma, jets and tails of an active comet, drawn around the first member. */
  readonly comet?: CometLook;
}
const rubble: SmallBodySkin = { dark: [.10, .092, .084], bright: [.45, .42, .385], dust: [.80, .78, .76], clean: [1.06, 1.06, 1.06],
  bumps: .006, slope: .50, exposure: 1, bounce: 1 };
export const SMALL_BODIES: Record<SmallBodyId, SmallBodyDesign> = {
  didymos: { meshes: ['didymos', 'dimorphos', 'boulder'], shadows: [undefined, undefined, 512],
    skins: [{ ...rubble, bumps: .016 }, { ...rubble, bright: [.43, .40, .37] }, { ...rubble, bumps: .0011 }],
    // Real seconds pass 85 times faster here, so the pull of Dimorphos (0.05 mm/s2) looks 7270 times stronger.
    dust: { puffs: 9000, grains: 7000, speed: [.0002, .0062], gravity: .00039, radius: .075, fade: [16, 40], color: [.30, .278, .252], member: 1 } },
  // Bright ice with a tan tint, and dark, reddish dust on the floors of the pits.
  hyperion: { meshes: ['hyperion'], skins: [{ dark: [.085, .066, .052], bright: [.76, .68, .59], dust: [.62, .50, .42], clean: [1.10, 1.14, 1.20],
    bumps: 2.4, slope: .55, exposure: 1, bounce: 4 }] },
  // Body and rings share one exposure. The main ring returns about twice as much light as the body, as measured in 2013.
  chariklo: { meshes: ['chariklo'], skins: [{ dark: [.034, .030, .027], bright: [.125, .112, .102], dust: [1.05, .95, .86], clean: [1, 1, 1],
    bumps: 7, slope: .42, exposure: 1, bounce: 1 }],
    rings: { inner: 378, outer: 402, c1r: 385.9, c1rWidth: [4.8, 9.1], c2r: 399.8, c2rWidth: 1, depths: [.72, .26, .116],
      color: [1, .935, .865], exposure: .46, body: [143.8, 99.1, 135.2] } },
  // V18 Batch 3 candidate, only in its isolated build. Geometric albedo 0.04 assumed, as for the measured size. Dark, slightly red.
  atlas3i: { meshes: ['atlas3i'], skins: [{ dark: [.030, .025, .021], bright: [.105, .092, .080], dust: [.78, .74, .70], clean: [1.25, 1.22, 1.18],
    bumps: .018, slope: .52, exposure: 1, bounce: 1 }],
    comet: { field: 'atlas3i-dust', reach: 2.0e5 } },
};
