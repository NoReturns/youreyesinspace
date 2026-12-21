/**
 * Saturn's main rings as a radial normal optical depth profile, tau(r), in kilometres from Saturn's centre.
 *
 * REACH-V18-SATURN-RINGS-S1, isolated development candidate. Nothing in production imports this module.
 *
 * Provenance of each value is kept beside it:
 *   [NSSDC]    NASA NSSDC Saturnian Rings Fact Sheet (Williams, updated 2022-04-19), read 2026-12-16.
 *   [recalled] Cassini-era literature as recalled during S1 (Colwell et al. 2009, "The Structure of Saturn's Rings",
 *              in Saturn from Cassini-Huygens; French et al. 2016, Cassini Division gap edges; Bosh et al. 2002, F ring).
 *              Not re-read against those publications or the PDS Ring-Moon Systems Node profiles in S1.
 *   [modeled]  Procedural reconstruction consistent with the published character of a region, not its exact profile.
 *   [illustrative] Chosen for presentation where the real value would be invisible or unknown.
 * See development/v18-saturn-rings/SCIENCE.md in the Screensaver repository for the full inventory.
 */

/** Gravitational parameter of Saturn, km^3/s^2 [recalled: Jacobson et al. 2006, GM = 37,931,207 km^3/s^2]. */
export const SATURN_GM = 37_931_207;

/** Radial extent of the candidate's ring model. Beyond these radii tau is exactly zero. */
export const RING_EXTENT = { inner: 66_000, outer: 141_400 } as const;

export type Provenance = 'NSSDC' | 'recalled' | 'modeled' | 'illustrative';

export interface RingRegion { name: string; inner: number; outer: number; tau: string; source: Provenance; note?: string }
export interface RingGap { name: string; inner: number; outer: number; source: Provenance; kind: 'gap' }
export interface Ringlet { name: string; centre: number; width: number; tau: number; source: Provenance; dusty?: boolean }

/** Region boundaries. Optical depths are the model's ranges; NSSDC ranges are listed in SCIENCE.md. */
export const REGIONS: readonly RingRegion[] = [
  { name: 'D ring', inner: 66_900, outer: 74_510, tau: '1e-5 background, faint ringlets 3e-4', source: 'NSSDC', note: 'ringlets illustrative' },
  { name: 'C ring', inner: 74_658, outer: 91_975, tau: '0.05-0.12, plateaus 0.28-0.42', source: 'NSSDC', note: 'plateau radii recalled' },
  { name: 'B ring', inner: 91_975, outer: 117_507, tau: 'B1 0.9-1.8, B2 ~2.5, B3 ~4.5, B4 ~2.3', source: 'NSSDC', note: 'NSSDC lists 0.4-2.5; Cassini occultations show >4 in the core [recalled]' },
  { name: 'Cassini Division', inner: 117_507, outer: 122_050, tau: '0.05-0.15, ramp to 0.5', source: 'recalled', note: 'NSSDC places the A inner edge at 122,340' },
  { name: 'A ring', inner: 122_050, outer: 136_780, tau: '0.45-0.9', source: 'NSSDC', note: 'outer edge NSSDC; inner edge recalled' },
  { name: 'Roche Division', inner: 136_780, outer: 139_800, tau: '5e-4 dust', source: 'illustrative' },
  { name: 'F ring', inner: 139_900, outer: 140_550, tau: 'core 0.35, envelope 0.01', source: 'recalled', note: 'core at 140,220 (Bosh et al. 2002); NSSDC lists 139,826' },
];

/** Empty gaps. Edges are the gap edges; the profile drops to zero across a 1.5 km edge. */
export const GAPS: readonly RingGap[] = [
  { name: 'Colombo gap', inner: 77_750, outer: 77_990, source: 'recalled', kind: 'gap' },
  { name: 'Maxwell gap', inner: 87_345, outer: 87_615, source: 'recalled', kind: 'gap' },
  { name: 'Bond gap', inner: 88_690, outer: 88_722, source: 'recalled', kind: 'gap' },
  { name: 'Dawes gap', inner: 90_198, outer: 90_220, source: 'recalled', kind: 'gap' },
  { name: 'Huygens gap', inner: 117_507, outer: 117_890, source: 'recalled', kind: 'gap' },
  { name: 'Herschel gap', inner: 118_183, outer: 118_285, source: 'recalled', kind: 'gap' },
  { name: 'Russell gap', inner: 118_597, outer: 118_630, source: 'recalled', kind: 'gap' },
  { name: 'Jeffreys gap', inner: 118_931, outer: 118_969, source: 'recalled', kind: 'gap' },
  { name: 'Kuiper gap', inner: 119_402, outer: 119_406, source: 'recalled', kind: 'gap' },
  { name: 'Laplace gap', inner: 119_845, outer: 120_086, source: 'recalled', kind: 'gap' },
  { name: 'Bessel gap', inner: 120_231, outer: 120_244, source: 'recalled', kind: 'gap' },
  { name: 'Barnard gap', inner: 120_304, outer: 120_316, source: 'recalled', kind: 'gap' },
  { name: 'Encke gap', inner: 133_410, outer: 133_735, source: 'NSSDC', kind: 'gap' },
  { name: 'Keeler gap', inner: 136_487, outer: 136_529, source: 'NSSDC', kind: 'gap' },
];

/** Narrow ringlets inside gaps (axisymmetric here; several are eccentric in reality). */
export const RINGLETS: readonly Ringlet[] = [
  { name: 'Titan ringlet', centre: 77_871, width: 25, tau: 0.6, source: 'NSSDC' },
  { name: 'Maxwell ringlet', centre: 87_491, width: 64, tau: 1.2, source: 'NSSDC' },
  { name: 'Bond ringlet', centre: 88_706, width: 16, tau: 0.6, source: 'recalled' },
  { name: 'Huygens ringlet', centre: 117_815, width: 17, tau: 0.9, source: 'recalled' },
  { name: 'Encke ringlets (dusty)', centre: 133_585, width: 60, tau: 0.008, source: 'illustrative', dusty: true },
  { name: 'D72 ringlet', centre: 71_700, width: 40, tau: 3e-4, source: 'illustrative', dusty: true },
  { name: 'D73 ringlet', centre: 73_200, width: 60, tau: 3e-4, source: 'illustrative', dusty: true },
];

/** C ring plateaus: flat, sharp-edged bands of raised optical depth. Radii are a representative set [recalled, approximate]. */
export const PLATEAUS: readonly [number, number, number][] = [
  [84_650, 84_790, 0.33], [85_670, 85_760, 0.28], [86_380, 86_590, 0.40],
  [88_320, 88_600, 0.36], [89_190, 89_940, 0.42], [90_410, 90_590, 0.30],
];

/**
 * Spiral density waves at strong satellite resonances [modeled]. Each is a damped wavetrain launched at the resonance and
 * propagating outward with shortening wavelength. Locations [recalled]; amplitudes and wavelengths illustrative of their character.
 */
export const DENSITY_WAVES: readonly { name: string; at: number; length: number; amplitude: number }[] = [
  { name: 'Janus 2:1', at: 96_234, length: 260, amplitude: 0.18 },
  { name: 'Janus 4:3', at: 125_270, length: 170, amplitude: 0.30 },
  { name: 'Janus 5:4', at: 130_700, length: 150, amplitude: 0.28 },
  { name: 'Mimas 5:3', at: 132_300, length: 120, amplitude: 0.22 },
  { name: 'Janus 6:5', at: 134_265, length: 120, amplitude: 0.26 },
];

/** Deterministic generator (mulberry32). The profile depends only on this seed. */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const smooth = (e0: number, e1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Piecewise-linear interpolation through [r, value] anchors. */
function anchors(points: readonly [number, number][], r: number): number {
  if (r <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++)
    if (r <= points[i][0]) return lerp(points[i - 1][1], points[i][1], (r - points[i - 1][0]) / (points[i][0] - points[i - 1][0]));
  return points[points.length - 1][1];
}

/** Large-scale base optical depth of the dense rings, before structure [modeled from published ranges]. */
const BASE: readonly [number, number][] = [
  [74_658, 0.05], [77_000, 0.07], [80_000, 0.09], [84_000, 0.08], [88_000, 0.09], [90_600, 0.10], [91_975, 0.20],
  [91_976, 0.9], [93_500, 1.4], [96_000, 1.6], [99_000, 1.8], [99_800, 2.4], [103_000, 2.8], [104_200, 4.2],
  [109_500, 4.6], [110_300, 2.6], [114_000, 2.3], [116_500, 2.0], [117_507, 2.2],
  [117_508, 0.08], [119_000, 0.10], [120_300, 0.08], [120_900, 0.12], [122_049, 0.50],
  [122_050, 0.62], [123_000, 0.90], [125_000, 0.85], [127_500, 0.72], [131_000, 0.60], [133_400, 0.55],
  [133_736, 0.52], [136_000, 0.46], [136_486, 0.45], [136_530, 0.30], [136_780, 0.30],
];

/**
 * Irregular step structure: piecewise-constant multiplicative levels with exponentially distributed lengths, as seen in
 * the B ring ("irregular structure") and, much weaker, elsewhere [modeled]. Built once, deterministically.
 */
interface Steps { start: number; edges: Float64Array; levels: Float32Array }
function steps(seed: number, start: number, end: number, meanLength: number, sigma: number): Steps {
  const next = rng(seed), edges: number[] = [start], levels: number[] = [];
  for (let r = start; r < end;) {
    const length = -Math.log(1 - next() * 0.999) * meanLength + meanLength * 0.15;
    // Correlated levels: the B ring alternates between flatter, denser bands and thinner ones.
    const g = Math.sqrt(-2 * Math.log(1 - next() * 0.9999)) * Math.cos(2 * Math.PI * next());
    levels.push(Math.exp(sigma * g - sigma * sigma / 2));
    r += length;
    edges.push(r);
  }
  return { start, edges: Float64Array.from(edges), levels: Float32Array.from(levels) };
}
function stepAt(s: Steps, r: number, edge: number): number {
  const { edges, levels } = s;
  if (r < edges[0] || r >= edges[edges.length - 1]) return 1;
  let lo = 0, hi = edges.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (edges[m] <= r) lo = m; else hi = m; }
  // Soften each step over `edge` km so the profile has no infinitely sharp internal edges.
  const v = levels[lo];
  const prev = lo > 0 ? levels[lo - 1] : v, next = lo + 1 < levels.length ? levels[lo + 1] : v;
  const a = r - edges[lo], b = edges[lo + 1] - r;
  if (a < edge) return lerp(prev, v, 0.5 + 0.5 * smooth(0, edge, a));
  if (b < edge) return lerp(next, v, 0.5 + 0.5 * smooth(0, edge, b));
  return v;
}

const B_STEPS = steps(0x5a7e01, 91_975, 117_507, 38, 0.34);
const B_FINE = steps(0x5a7e02, 91_975, 117_507, 6, 0.12);
const C_FINE = steps(0x5a7e03, 74_658, 91_975, 22, 0.10);
const CD_FINE = steps(0x5a7e04, 117_890, 122_050, 18, 0.18);
const A_FINE = steps(0x5a7e05, 122_050, 136_780, 14, 0.05);

function densityWaves(r: number): number {
  let f = 1;
  for (const w of DENSITY_WAVES) {
    const x = r - w.at;
    if (x < 0 || x > w.length) continue;
    // Wavelength shortens from ~14 km to ~3 km outward; phase is the integral of 1/lambda.
    const u = x / w.length, lambda0 = 14, lambda1 = 3;
    const phase = 2 * Math.PI * w.length * (Math.log(lambda0 + (lambda1 - lambda0) * u) - Math.log(lambda0)) / (lambda1 - lambda0);
    const envelope = smooth(0, 0.08, u) * (1 - smooth(0.45, 1, u));
    f *= 1 + w.amplitude * envelope * Math.sin(phase);
  }
  return f;
}

/** Normal optical depth at radius r (km). The single source of truth for L0, L1 and the ring shadow on Saturn. */
export function opticalDepth(r: number): number {
  if (r < RING_EXTENT.inner || r > RING_EXTENT.outer) return 0;
  let tau = 0;
  // D ring: almost nothing, a faint dusty background [NSSDC 1e-5].
  if (r >= 66_900 && r < 74_658) tau = 1e-5 * smooth(66_900, 67_400, r);
  // Dense rings.
  if (r >= 74_658 && r <= 136_780) {
    tau = anchors(BASE, r);
    if (r < 91_975) {
      tau *= stepAt(C_FINE, r, 2);
      for (const [a, b, level] of PLATEAUS) tau = Math.max(tau, level * smooth(a - 2, a + 2, r) * (1 - smooth(b - 2, b + 2, r)));
      tau *= smooth(74_658, 74_700, r);
    } else if (r < 117_507) {
      tau *= stepAt(B_STEPS, r, 3) * stepAt(B_FINE, r, 1);
      tau *= smooth(91_975, 91_990, r) * (1 - smooth(117_495, 117_507, r));
    } else if (r < 122_050) {
      tau *= stepAt(CD_FINE, r, 2);
    } else {
      tau *= stepAt(A_FINE, r, 2);
      tau *= 1 - smooth(136_770, 136_781, r);
    }
    tau *= densityWaves(r);
  }
  // Roche Division and F ring: tenuous dust and the narrow F ring core.
  if (r > 136_780 && r < RING_EXTENT.outer) {
    tau += 5e-4 * smooth(136_780, 137_400, r) * (1 - smooth(139_000, 139_900, r));
    const x = r - 140_220;
    tau += 0.35 * Math.exp(-0.5 * (x / 7) ** 2) + 0.01 * Math.exp(-0.5 * (x / 220) ** 2);
    tau *= 1 - smooth(140_950, RING_EXTENT.outer, r);
  }
  for (const g of GAPS) if (r > g.inner - 2 && r < g.outer + 2) tau *= 1 - smooth(g.inner - 1.5, g.inner, r) * (1 - smooth(g.outer, g.outer + 1.5, r));
  for (const l of RINGLETS) {
    const x = Math.abs(r - l.centre), half = l.width / 2;
    if (x < half + 3) tau = Math.max(tau, l.tau * (1 - smooth(half - 1.5, half + 1.5, x)));
  }
  return Math.max(0, tau);
}

/** Fraction of the ring's light from fine, forward-scattering dust (0 = all macroscopic ice) [illustrative]. */
export function dustFraction(r: number): number {
  if (r < 74_658) return 0.95;                                   // D ring
  if (r < 91_975) return 0.08;                                   // C ring
  if (r < 117_507) return 0.02;                                  // B ring
  if (r < 122_050) return 0.10;                                  // Cassini Division
  if (r > 133_410 && r < 133_735) return 0.95;                   // Encke gap ringlets
  if (r < 136_780) return 0.04;                                  // A ring
  return 0.95;                                                   // Roche Division and F ring
}

/**
 * Particle single-scattering albedo and colour (linear RGB, reflectance-normalised) [modeled]. Water ice dominates; the B and A
 * rings are brighter and redder than the C ring and the Cassini Division, which carry more non-icy material (Cuzzi et al. 2009,
 * recalled). Absolute albedos follow the NSSDC albedo ranges (C 0.12-0.30, B 0.4-0.6, CD 0.2-0.4, A 0.4-0.6, F 0.6).
 */
export function particleColour(r: number, out: number[] = [0, 0, 0, 0]): number[] {
  type Stop = [number, number, number, number, number];
  const stops: readonly Stop[] = [
    // radius, R, G, B, albedo
    [66_000, 0.86, 0.87, 0.90, 0.55], [74_600, 0.86, 0.87, 0.90, 0.55],
    [74_700, 0.80, 0.77, 0.72, 0.20], [91_900, 0.84, 0.79, 0.72, 0.26],
    [92_100, 0.95, 0.85, 0.71, 0.52], [104_000, 0.97, 0.86, 0.70, 0.58], [117_400, 0.95, 0.86, 0.73, 0.52],
    [117_600, 0.82, 0.79, 0.75, 0.26], [121_900, 0.84, 0.80, 0.74, 0.30],
    [122_100, 0.93, 0.86, 0.75, 0.48], [133_000, 0.93, 0.87, 0.78, 0.50], [136_780, 0.92, 0.87, 0.79, 0.48],
    [136_900, 0.86, 0.87, 0.90, 0.60], [141_400, 0.86, 0.87, 0.90, 0.60],
  ];
  let i = 1;
  while (i < stops.length - 1 && r > stops[i][0]) i++;
  const a = stops[i - 1], b = stops[i], t = Math.min(1, Math.max(0, (r - a[0]) / (b[0] - a[0])));
  for (let k = 0; k < 4; k++) out[k] = lerp(a[k + 1], b[k + 1], t);
  // Subtle colour banding in the B ring that follows its density structure [modeled].
  if (r > 91_975 && r < 117_507) {
    const s = Math.log(stepAt(B_STEPS, r, 3));
    out[0] *= 1 + 0.035 * s; out[2] *= 1 - 0.04 * s;
  }
  return out;
}

/** Inverse cosines (1/mu) at which transmission is tabulated. Between them log T is interpolated linearly in 1/mu. */
export const INVERSE_MU = [1, 2, 4, 8, 16, 32, 64, 128] as const;

export interface RingTables {
  width: number;
  /** Transmission exp(-tau/mu) for each INVERSE_MU, box-averaged over each texel: two RGBA levels per mip. */
  transmission: [Float32Array[], Float32Array[]];
  /** Particle colour (RGB) and albedo, then the dust fraction, as 8-bit RGBA mip levels. */
  colour: Uint8Array[];
  colourDust: Uint8Array[];
  /** The underlying normal optical depth at each texel centre (for inventories and tests). */
  tau: Float32Array;
  kmPerTexel: number;
}

/**
 * Tabulate the profile for the GPU. Each texel holds the mean of exp(-tau/mu) over its radial span (eight sub-samples per texel),
 * and every coarser mip level is the mean of the finer one. Averaging transmission rather than optical depth keeps a gap narrower
 * than a pixel transmitting light in proportion to its width, rather than vanishing.
 */
export function buildRingTables(width: number): RingTables {
  const span = RING_EXTENT.outer - RING_EXTENT.inner, km = span / width, sub = 8;
  const t0 = new Float32Array(width * 4), t1 = new Float32Array(width * 4), tau = new Float32Array(width);
  const colour = new Uint8Array(width * 4), dust = new Uint8Array(width * 4), c = [0, 0, 0, 0];
  for (let i = 0; i < width; i++) {
    const acc = new Float64Array(8);
    let dustAcc = 0, weight = 0;
    for (let s = 0; s < sub; s++) {
      const r = RING_EXTENT.inner + (i + (s + 0.5) / sub) * km, t = opticalDepth(r);
      for (let k = 0; k < 8; k++) acc[k] += Math.exp(-t * INVERSE_MU[k]);
      // Dust share weighted by the material present.
      dustAcc += dustFraction(r) * (1 - Math.exp(-t)); weight += 1 - Math.exp(-t);
    }
    for (let k = 0; k < 4; k++) { t0[i * 4 + k] = acc[k] / sub; t1[i * 4 + k] = acc[k + 4] / sub; }
    const r = RING_EXTENT.inner + (i + 0.5) * km;
    tau[i] = opticalDepth(r);
    particleColour(r, c);
    for (let k = 0; k < 4; k++) colour[i * 4 + k] = Math.round(Math.min(1, c[k]) * 255);
    const d = weight > 1e-9 ? dustAcc / weight : dustFraction(r);
    dust[i * 4] = Math.round(d * 255); dust[i * 4 + 3] = 255;
  }
  const mips = <T extends Float32Array | Uint8Array>(base: T): T[] => {
    const levels: T[] = [base];
    let w = width;
    while (w > 1) {
      const prev = levels[levels.length - 1], n = w >> 1, next = new (base.constructor as { new(n: number): T })(n * 4);
      const round = next instanceof Uint8Array ? 1 : 0;
      for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) next[i * 4 + k] = (prev[i * 8 + k] + prev[i * 8 + 4 + k] + round) / 2;
      levels.push(next);
      w = n;
    }
    return levels;
  };
  return { width, transmission: [mips(t0), mips(t1)], colour: mips(colour), colourDust: mips(dust), tau, kmPerTexel: km };
}

/** Keplerian angular velocity (rad/s) at radius r (km). */
export const keplerOmega = (r: number) => Math.sqrt(SATURN_GM / (r * r * r));
