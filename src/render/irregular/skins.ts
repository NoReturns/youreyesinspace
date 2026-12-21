import type { IrregularSkin } from './material';
import type { IrregularShapeId } from './shapes';

/** Both bodies are far darker than this in reality. They are exposed like spacecraft images. */
export const IRREGULAR_SKINS: Record<IrregularShapeId, IrregularSkin> = {
  arrokoth: { dark: [.060, .030, .020], bright: [.56, .36, .25], red: [1.08, .92, .80], bumps: 1.1, slope: .25,
    layers: 0, layerSpan: 0, exposure: 1.0 },
  comet67p: { dark: [.040, .036, .033], bright: [.36, .335, .31], red: [1.08, .97, .86], bumps: .22, slope: .44,
    layers: .058, layerSpan: 1.4, exposure: 1.0,
    // Origins lie just under the surface, in the neck and beside pits.
    jets: [[-.26, .47, -.05, -.10, 1, .10, 4.6, .34, 1], [-.26, .58, -.20, .06, 1, -.22, 3.8, .28, .75], [-.26, .25, .20, -.16, 1, .30, 4.2, .30, .85],
      [-.18, .31, .05, .20, 1, .06, 3.0, .20, .6], [.45, .49, .60, -.06, 1, .34, 2.6, .16, .5], [.66, .82, -.80, -.10, 1, -.40, 2.4, .16, .45]] },
};
