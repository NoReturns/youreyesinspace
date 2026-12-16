/**
 * Stellar photosphere profile: the physical inputs of one star and the presentation controls of its surface.
 *
 * REACH-V18-STELLAR-PHOTOSPHERE-S1, isolated development candidate. Nothing in production imports this module.
 * Barnard's Star is the only star that uses it.
 *
 * Provenance labels, as in the Saturn S1 records:
 *   [catalogue]    The production catalogue value the renderer already uses for this star.
 *   [recalled]     Published values as recalled during S1. Not re-read against the papers in this stage.
 *   [modeled]      An approximation consistent with published behaviour, not a fit to one dataset.
 *   [illustrative] Chosen for presentation where the true appearance would be invisible at this scale.
 * See development/v18-stellar-photosphere/README.md in the Screensaver repository for the full rationale.
 */

export type Provenance = 'catalogue' | 'recalled' | 'modeled' | 'illustrative';

/** Physical inputs. They change colour and limb shape only through physical relations. */
export interface StellarPhysical {
  /** Effective temperature, K. Sets the blackbody hue of the mean photosphere [catalogue]. */
  temperatureK: number;
  /** Quadratic limb-darkening coefficients I(mu)/I(1) = 1 - u1 (1 - mu) - u2 (1 - mu)^2 [modeled]. */
  limbDarkening: readonly [number, number];
  /** Fractional drop of colour temperature from disc centre to the limb [modeled]. */
  limbCooling: number;
}

/** A localized brighter region, fixed in the star's body frame. */
export interface ActiveRegion { latDeg: number; lonDeg: number; strength: number }

/**
 * Presentation controls. None of these is a measured quantity; together they decide how the
 * (physically sub-pixel, low-contrast) surface is made visible. All are [illustrative].
 */
export interface PhotospherePresentation {
  /** Frequency of the filament field on the unit sphere (higher = finer). */
  filamentScale: number;
  /** Frequency of the fine granulation network; it resolves only as the camera comes closer. */
  granulationScale: number;
  /** Strength of the domain warp that folds the filaments (higher = curlier, more turbulent). */
  warp: number;
  /** Frequency of the flow (velocity) field that carries the filaments. */
  turbulenceScale: number;
  /** Frequency of large-scale brighter and dimmer regions. */
  regionScale: number;
  /** Seconds per advection cycle. Each point is carried along the flow for one cycle, then handed over. */
  flowPeriodS: number;
  /** Displacement over one cycle, radians on the sphere at unit flow speed. */
  flowLength: number;
  /** Seconds for one full re-shaping of the flow field. */
  turbulencePeriodS: number;
  /** Seconds for one full re-shaping of the large-scale regions. */
  regionPeriodS: number;
  /** Seconds for one full re-shaping of the granulation network. */
  granulePeriodS: number;
  /** Brightness contrast of the filaments. */
  filamentContrast: number;
  /** Depth of the dark intergranular lanes. */
  granulationContrast: number;
  /** Contrast of the large-scale regions and darker mottling. */
  regionContrast: number;
  /** Overall multiplier of structure and active-region strength (0 = smooth disc). */
  activity: number;
  /** Exponent applied to the Stefan-Boltzmann colour response: brighter material is drawn hotter. 1 = physical. */
  temperatureResponse: number;
  /** Radiance scale of the disc before tone mapping. Sets how much of it reaches the bloom threshold. */
  emission: number;
  /** Chroma gain applied before tone mapping, so the hue survives ACES and bloom (1 = none). */
  saturation: number;
  /** Strength of the near-limb plasma fringe (0 = off). */
  limbPlasma: number;
  /** Mean height of the fringe, in stellar radii. */
  limbPlasmaHeight: number;
  /** Angular radius of each active region, radians. */
  activeRegionSize: number;
  activeRegions: readonly ActiveRegion[];
}

export interface PhotosphereProfile {
  id: string;
  physical: StellarPhysical;
  presentation: PhotospherePresentation;
}

/**
 * Barnard's Star (M4 V). Physical context [recalled]: effective temperature near 3,200 K, radius near 0.19 solar,
 * rotation period near 145 days, old and magnetically quiet with occasional flares. Real granulation on such a star
 * is about one thousandth of its radius and low in contrast, so at the Reach observation distance it is far below a
 * pixel. The presentation magnifies the structure, raises its contrast and accelerates its motion; the card says so.
 *
 * The temperature here is a default only: the renderer uses the production body's catalogue temperature.
 */
export const BARNARD_PHOTOSPHERE: PhotosphereProfile = {
  id: 'barnard',
  physical: {
    temperatureK: 3200,
    // Cool M-dwarf atmospheres darken strongly toward the limb in visible light. Representative of model-atmosphere
    // quadratic coefficients for ~3,200 K dwarfs in the red-visible; not fitted to one band [modeled].
    limbDarkening: [0.42, 0.33],
    // Upper layers are cooler, so the limb is redder as well as darker [modeled].
    limbCooling: 0.11,
  },
  presentation: {
    filamentScale: 14,
    granulationScale: 150,
    warp: 1.9,
    turbulenceScale: 2.4,
    regionScale: 2.1,
    flowPeriodS: 22,
    flowLength: 0.34,
    turbulencePeriodS: 260,
    regionPeriodS: 340,
    granulePeriodS: 37,
    filamentContrast: 1.0,
    granulationContrast: 0.30,
    regionContrast: 1.0,
    // Below a solar-like setting: Barnard's Star is quiet.
    activity: 0.82,
    temperatureResponse: 2.4,
    emission: 0.40,
    saturation: 2.1,
    limbPlasma: 1.6,
    limbPlasmaHeight: 0.013,
    activeRegionSize: 0.30,
    activeRegions: [
      { latDeg: 18, lonDeg: -24, strength: 0.75 },
      { latDeg: -27, lonDeg: 61, strength: 0.5 },
      { latDeg: 41, lonDeg: 152, strength: 0.6 },
    ],
  },
};
