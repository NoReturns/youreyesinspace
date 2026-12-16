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

export type Provenance = 'catalogue' | 'recalled' | 'measured' | 'modeled' | 'illustrative';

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
  /**
   * S2. Dark starspot depth per active region (0 = facular region only, 1 = darkest umbra). Absent or all zero keeps the
   * S1 program exactly. Spots are cooler as well as darker (the colour follows the local temperature).
   */
  spots?: readonly number[];
  /** S2. Spot core radius as a fraction of the active-region radius. */
  spotSize?: number;
  /**
   * S2. 'filament' (S1): thin, folded convective ridges. 'radiative': soft, broad, low-contrast mottling with no ridges and
   * no dark pools, for stars without a deep surface convection zone (Sirius A).
   */
  plasmaStyle?: 'filament' | 'radiative';
  /**
   * S2. Range of the local colour temperature relative to the mean, [cool, hot]. S1 (absent) is [0.72, 1.14]. A lower hot
   * end keeps the brightest plasma of a yellow star yellow-white instead of passing to blue-white.
   */
  hueRange?: readonly [number, number];
}

/** S2. Published physical parameters that replace the catalogue's for this star (isolated candidate only). */
export interface StellarMeasured {
  temperatureK: number;
  radiusSolar: number;
  rotationDays: number;
  /** One line per value: value, uncertainty and the publication it was read from. */
  sources: readonly string[];
}

/**
 * S2 candidate corona (STAR-02, STAR-03). Drawn on the production corona billboard's geometry and placement, in place of the
 * production corona while the candidate is attached. All [illustrative] except the tint, which follows the photosphere: the
 * white-light (K) corona is photospheric light scattered by free electrons, so it has the photosphere's colour [modeled].
 */
export interface CoronaPresentation {
  /** Multiplier of the production corona brightness at this distance. */
  gain: number;
  /** Depth of the streamer modulation in the outer corona (0 = smooth). */
  streamerContrast: number;
  /** Angular frequency of the streamers on the unit sphere (body frame). */
  streamerScale: number;
  /** Power-law index of the outer radial falloff (higher = tighter glow). */
  falloff: number;
  /** Mix of the tint toward neutral white (0 = photosphere colour). */
  whiten: number;
}

export interface PhotosphereProfile {
  id: string;
  physical: StellarPhysical;
  presentation: PhotospherePresentation;
  /** S2: published values the isolated candidate applies in place of the catalogue's. */
  measured?: StellarMeasured;
  /** S2: candidate corona; absent = production corona (S1). */
  corona?: CoronaPresentation;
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

// ---------------------------------------------------------------------------------------------------------------------
// REACH-V18-STELLAR-PHOTOSPHERE-S2: the final V18 stellar presets. Same renderer and clock as S1; only these tables differ.
// `measured` values were read from the cited papers during S2 (see development/v18-stellar-photosphere/S2-README.md).

/**
 * Barnard's Star, S2 (recipe revision 2). Physical inputs corrected to published measurements (STAR-01). The S1 visual
 * direction is kept: same structure, motion and restrained activity. The deeper colour follows from 3,195 K.
 */
export const BARNARD_PHOTOSPHERE_S2: PhotosphereProfile = {
  id: 'barnard-s2',
  physical: { ...BARNARD_PHOTOSPHERE.physical, temperatureK: 3195 },
  presentation: { ...BARNARD_PHOTOSPHERE.presentation },
  measured: {
    temperatureK: 3195, radiusSolar: 0.185, rotationDays: 142,
    sources: [
      'Teff 3195 +/- 28 K: Gonzalez Hernandez et al. 2024, A&A 690, A79, Table 2 (this work) [arXiv:2410.00569]',
      'R 0.185 +/- 0.006 Rsun: same Table 2, from Schweitzer et al. 2019 (interferometric 0.187 +/- 0.001)',
      'Prot 142 +/- 9 d: same Table 2 (ESPRESSO, HARPS, HARPS-N FWHM and RV); cf. Toledo-Padron et al. 2019, 145 +/- 15 d',
    ],
  },
  corona: { gain: 1.0, streamerContrast: 0.30, streamerScale: 4.5, falloff: 3.2, whiten: 0.10 },
};

/**
 * The Sun (G2 V). The benchmark encounter: rich yellow-white plasma, warmer orange and red cooler structure, folded
 * evolving filaments, a lively limb, and several active regions with modest sunspots. The catalogue already carries the
 * nominal values, so nothing physical is replaced.
 */
export const SOL_PHOTOSPHERE: PhotosphereProfile = {
  id: 'sol',
  physical: {
    temperatureK: 5772,
    // Representative of the solar visible continuum (quadratic fit near 550 nm) [modeled].
    limbDarkening: [0.47, 0.23],
    limbCooling: 0.12,
  },
  presentation: {
    filamentScale: 22,
    granulationScale: 170,
    warp: 1.6,
    turbulenceScale: 2.8,
    regionScale: 2.4,
    flowPeriodS: 20,
    flowLength: 0.36,
    turbulencePeriodS: 230,
    regionPeriodS: 300,
    granulePeriodS: 31,
    // Negative: the filaments are darker, cooler lanes in bright plasma (Barnard's are bright threads).
    filamentContrast: -1.0,
    granulationContrast: 0.32,
    regionContrast: 0.8,
    activity: 1.15,
    temperatureResponse: 2.6,
    emission: 0.50,
    saturation: 2.3,
    limbPlasma: 2.3,
    limbPlasmaHeight: 0.018,
    activeRegionSize: 0.26,
    activeRegions: [
      { latDeg: 16, lonDeg: -20, strength: 0.85 },
      { latDeg: -21, lonDeg: 34, strength: 0.75 },
      { latDeg: 24, lonDeg: 95, strength: 0.7 },
      { latDeg: -13, lonDeg: 168, strength: 0.8 },
      { latDeg: 11, lonDeg: -118, strength: 0.6 },
      { latDeg: -27, lonDeg: -64, strength: 0.55 },
    ],
    spots: [0.55, 0.40, 0.0, 0.45, 0.0, 0.30],
    spotSize: 0.14,
    // Illustrative colour response: bright plasma yellow-white rather than blue-white, cool lanes orange to red.
    hueRange: [0.55, 0.90],
  },
  measured: {
    temperatureK: 5772, radiusSolar: 1, rotationDays: 25.38,
    sources: [
      'Teff 5772 K and R 695,700 km: IAU 2015 Resolution B3 nominal solar values (identical to the catalogue)',
      'Prot 25.38 d sidereal (Carrington); catalogue 609.12 h is the same value',
    ],
  },
  corona: { gain: 1.6, streamerContrast: 0.45, streamerScale: 5.5, falloff: 2.8, whiten: 0.35 },
};

/**
 * Epsilon Eridani (K2 V). Young and magnetically active: more and darker starspots than the Sun, stronger plage, a
 * quicker, choppier surface. Warmer orange than the Sun. Rotation 11.4 d is still imperceptible during an observation.
 */
export const EPSILON_ERIDANI_PHOTOSPHERE: PhotosphereProfile = {
  id: 'epsilon-eridani',
  physical: {
    temperatureK: 5039,
    // Representative of ~5,000 K dwarfs in the visible [modeled].
    limbDarkening: [0.55, 0.19],
    limbCooling: 0.11,
  },
  presentation: {
    filamentScale: 12,
    granulationScale: 160,
    warp: 2.0,
    turbulenceScale: 2.2,
    regionScale: 2.9,
    flowPeriodS: 17,
    flowLength: 0.30,
    turbulencePeriodS: 190,
    regionPeriodS: 240,
    granulePeriodS: 27,
    filamentContrast: 1.05,
    granulationContrast: 0.30,
    regionContrast: 1.2,
    activity: 1.25,
    temperatureResponse: 2.3,
    emission: 0.40,
    saturation: 2.4,
    limbPlasma: 1.9,
    limbPlasmaHeight: 0.016,
    activeRegionSize: 0.30,
    activeRegions: [
      { latDeg: 34, lonDeg: -18, strength: 0.9 },
      { latDeg: -38, lonDeg: 22, strength: 0.8 },
      { latDeg: 52, lonDeg: 110, strength: 0.85 },
      { latDeg: -20, lonDeg: 150, strength: 0.7 },
      { latDeg: 18, lonDeg: -95, strength: 0.75 },
      { latDeg: -55, lonDeg: -140, strength: 0.65 },
    ],
    spots: [0.7, 0.6, 0.65, 0.5, 0.55, 0.45],
    spotSize: 0.24,
    // Illustrative colour response: warmer than the Sun's, so the K dwarf reads orange beside it.
    hueRange: [0.62, 0.94],
  },
  measured: {
    temperatureK: 5039, radiusSolar: 0.74, rotationDays: 11.4,
    sources: [
      'Teff 5039 +/- 126 K, R 0.74 +/- 0.01 Rsun: Baines & Armstrong 2012, ApJ 744, 138 (NOI interferometry) [arXiv:1112.0447]',
      'Prot 11.35-11.55 d (two spot latitudes, differential rotation): Croll et al. 2006, ApJ 648, 607 [arXiv:0711.0806 cites]',
    ],
  },
  corona: { gain: 1.3, streamerContrast: 0.45, streamerScale: 4.0, falloff: 3.0, whiten: 0.20 },
};

/**
 * Sirius A (A1 V, Am). Radiative envelope: no deep convection zone, no starspots, no chromospheric fringe. Its surface field is
 * a fraction of a gauss. The honest picture is a bright, nearly uniform blue-white disc with weak limb darkening. The
 * presentation keeps it that way: soft, broad, faint mottling that drifts slowly (illustrative), no ridges, no spots, no fringe,
 * and a faint, smooth corona (its X-rays come from Sirius B, not from A).
 */
export const SIRIUS_A_PHOTOSPHERE: PhotosphereProfile = {
  id: 'sirius-a',
  physical: {
    temperatureK: 9845,
    // Hot A-type atmospheres darken far less toward the limb in the visible than cool dwarfs [modeled].
    limbDarkening: [0.30, 0.24],
    limbCooling: 0.06,
  },
  presentation: {
    filamentScale: 6,
    granulationScale: 0,
    warp: 0.7,
    turbulenceScale: 1.4,
    regionScale: 1.6,
    flowPeriodS: 48,
    flowLength: 0.22,
    turbulencePeriodS: 420,
    regionPeriodS: 520,
    granulePeriodS: 60,
    filamentContrast: 0.25,
    granulationContrast: 0,
    regionContrast: 0.45,
    activity: 0.55,
    temperatureResponse: 1.4,
    emission: 0.72,
    saturation: 1.25,
    limbPlasma: 0,
    limbPlasmaHeight: 0.01,
    activeRegionSize: 0.3,
    activeRegions: [],
    plasmaStyle: 'radiative',
  },
  measured: {
    temperatureK: 9845, radiusSolar: 1.713, rotationDays: Number.NaN,
    sources: [
      'Teff 9845 +/- 64 K, R 1.713 +/- 0.009 Rsun, L 24.7 +/- 0.7 Lsun: Davis et al. 2011, PASA 28, 58 [arXiv:1010.3790]',
      'R 1.711 +/- 0.013 Rsun: Kervella et al. 2003, A&A 408, 681 (VLTI); Teff 9900 +/- 200 K adopted there',
      'Surface field 0.2 +/- 0.1 G (first Am-star detection): Petit et al. 2011, A&A 532, L13 [arXiv:1106.5363]',
      'Rotation period: not measured; the catalogue value is kept',
    ],
  },
  corona: { gain: 0.6, streamerContrast: 0.0, streamerScale: 3.0, falloff: 3.6, whiten: 0.15 },
};

export const S2_PHOTOSPHERES = {
  barnard: BARNARD_PHOTOSPHERE_S2,
  sol: SOL_PHOTOSPHERE,
  'epsilon-eridani': EPSILON_ERIDANI_PHOTOSPHERE,
  sirius: SIRIUS_A_PHOTOSPHERE,
} as const;
export type S2Star = keyof typeof S2_PHOTOSPHERES;
