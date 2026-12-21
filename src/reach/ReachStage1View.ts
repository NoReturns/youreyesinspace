import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Matrix3, Matrix4, Mesh, Points,
  Scene, ShaderMaterial, SphereGeometry, Vector2, Vector3,
} from 'three';
import { renderReadiness } from '../render/RenderReadiness';
import type { Engine } from '../core/Engine';
import type { GalaxyModel } from '../galaxy/GalaxyModel';
import { SKY_RADIUS_KM } from '../core/constants';
import { Rng } from '../gen/SystemGenerator';
import { Shaders } from '../render/shaders';
import { reachDeveloperAxes, reachEncounterEase, type ReachDeveloperEncounter } from './ReachStage1';

import { reachStage3Samples } from './ReachStage3Samples';
import { reachV12Stage1Samples } from './ReachV12Stage1Samples';
import { reachV12Stage2Samples } from './ReachV12Stage2Samples';
import { reachV12Stage3Samples } from './ReachV12Stage3Samples';
import { fireworksCue, MIRACH_PC } from './ReachV12Stage4';
import { reachV12Stage4Samples } from './ReachV12Stage4Samples';
import { reachV13Stage1Samples } from './ReachV13Stage1Samples';
import { reachSn1993jEpoch, SN1993J_EPOCHS } from './ReachV13Stage2';
import { reachV13Stage2Samples } from './ReachV13Stage2Samples';
import { reachV13Stage3Samples } from './ReachV13Stage3Samples';
import { reachV13Stage4Samples } from './ReachV13Stage4Samples';
import { reachV14Stage1Samples } from './ReachV14Stage1Samples';
import { reachV14Stage2Samples } from './ReachV14Stage2Samples';
import { reachV14Stage3Samples } from './ReachV14Stage3Samples';
import { reachV14Stage4Samples } from './ReachV14Stage4Samples';
import { reachV14FlareCue, reachV14KilonovaCue } from './ReachV14Stage4';
import { makeReachContactSurface, reachContactRotation } from './ReachV14ContactSurface';
import { ORC1_ENCOUNTER } from './ReachV15Orc1';
import { reachOrc1Samples } from './ReachV15Orc1Samples';
import { reachV15BatchSamples } from './ReachV15Stage1BatchSamples';
import { reachV15Stage2Samples } from './ReachV15Stage2Samples';
import { reachV15Stage3Samples } from './ReachV15Stage3Samples';
import { reachV15Stage4Samples } from './ReachV15Stage4Samples';
import { isReachV16Encounter, reachV16Visibility } from './ReachV16Stage1';
import { reachV16Stage1Samples } from './ReachV16Stage1Samples';
import { reachWhirlpoolCompanion } from './ReachLegacyMaintenance';
import { isReachV17Encounter, reachV17Visibility } from './ReachV17';
import { makeReachV17Layers, makeReachV17LayerMeshes, reachV17Samples, updateReachV17Layers } from './ReachV17Layers';
import { periodicObservation, periodicProgress } from './recipes/PeriodicObservation04B4';
import { subjectMotion, updateSubjectMotionLayers } from './recipes/V17SubjectMotion';
import { isReachV18Batch1Encounter, V18_CLOCK_LEAD } from './ReachV18Batch1';
import { updateReachV18Batch1Materials } from './ReachV18Batch1Layers';
import { isReachV17Stage1Encounter, reachV17BandMix } from './ReachV17Stage1';
import { isReachV16Stage4Encounter, reachV16Stage4Visibility } from './ReachV16Stage4';
import { reachV16Stage4Samples } from './ReachV16Stage4Samples';
import { isReachV16Stage3Encounter, reachV16Stage3Visibility } from './ReachV16Stage3';
import { reachV16Stage3Samples } from './ReachV16Stage3Samples';
import { isReachV16Stage2Encounter, reachV16Stage2Visibility } from './ReachV16Stage2';
import { reachV16Stage2Samples } from './ReachV16Stage2Samples';
import { reachStreamTrack } from './ReachStage2';

type Sample = [x: number, y: number, depth: number, size: number, weight: number,
  red: number, green: number, blue: number, delay: number];
type Append = (...sample: Sample) => void;

const tau = 2 * Math.PI;
const noise = (rng: Rng) => (rng.next() + rng.next() + rng.next() - 1.5) * 1.15;

function wind(add: Append, rng: Rng): void {
  for (const side of [-1, 1]) {
    for (let strand = 0; strand < 42; strand++) {
      const azimuth = rng.range(0, tau);
      const length = rng.range(0.32, 1.13);
      const curl = rng.range(-0.65, 0.65);
      const launch = rng.range(0.07, 0.21);
      for (let i = 0; i < 155; i++) {
        const t = rng.next();
        const angle = azimuth + curl * t + 0.1 * Math.sin(t * 7 + azimuth);
        const r = launch + t * (0.23 + launch) + t * t * 0.18;
        const width = 0.006 + t * 0.009;
        const filament = 0.6 + 0.4 * Math.sin(t * 20 + azimuth);
        add(Math.cos(angle) * r + noise(rng) * width, side * (t * length + 0.04),
          Math.sin(angle) * r * 0.76 + noise(rng) * width,
          rng.range(0.013, 0.027), (1 - t * 0.68) * filament * rng.range(0.18, 0.52),
          1, rng.range(0.23, 0.43), rng.range(0.14, 0.31), -1);
      }
    }
  }
  // A compact exponential disc feathers away in every direction.
  for (let i = 0; i < 6000; i++) {
    const radius = -Math.log(Math.max(1e-5, rng.next() * rng.next())) * 0.16;
    const angle = rng.range(0, tau);
    const fade = 1 - reachEncounterEase((radius - 0.48) / 0.40);
    add(radius * Math.cos(angle), noise(rng) * (0.035 + radius * 0.06),
      radius * Math.sin(angle) * 0.85, rng.range(0.009, 0.024), rng.range(0.07, 0.24) * fade,
      0.94, 0.77, 0.56, -1);
  }
  // A small warm launch region remains inside the disc.
  for (let i = 0; i < 1800; i++) {
    const x = noise(rng) * 0.31;
    add(x, noise(rng) * 0.023, noise(rng) * 0.13, rng.range(0.010, 0.025),
      0.09, 1, 0.70, 0.39, -1);
  }
}

function shock(add: Append, rng: Rng): void {
  const hotspots = Array.from({ length: 22 }, (_, i) => ({
    angle: i * tau / 22 + rng.range(-0.105, 0.105),
    time: i === 0 ? 0 : rng.range(0.12, 0.87),
  }));
  for (let i = 0; i < 2800; i++) {
    const t = rng.range(0, tau);
    const r = 0.31 + noise(rng) * 0.031;
    add(r * Math.cos(t), r * Math.sin(t) * 0.68, r * Math.sin(t) * 0.65,
      rng.range(0.004, 0.015), rng.range(0.07, 0.24), 0.94, 0.26, 0.16, -1);
  }
  for (const site of hotspots) {
    for (let i = 0; i < 64; i++) {
      const t = site.angle + noise(rng) * 0.15;
      const r = 0.31 + noise(rng) * 0.044;
      add(r * Math.cos(t), r * Math.sin(t) * 0.68, r * Math.sin(t) * 0.65,
        rng.range(0.005, 0.019), rng.range(0.1, 0.42), 1, rng.range(0.46, 0.86), 0.28, site.time);
    }
  }
  for (const side of [-1, 1]) for (let i = 0; i < 2300; i++) {
    const t = rng.range(0, tau);
    const r = 0.49 + noise(rng) * 0.033;
    const x = r * Math.cos(t);
    const y = r * Math.sin(t) * 0.59;
    add(x + side * 0.23 + y * 0.32, y + side * 0.39 - 0.13 * x,
      side * 0.42 + r * Math.sin(t) * 0.37, rng.range(0.005, 0.021),
      rng.range(0.052, 0.18), 0.68, 0.20, 0.18, -1);
  }
  for (let i = 0; i < 850; i++) {
    const x = noise(rng) * 0.16;
    const y = noise(rng) * 0.17;
    add(x + 0.24 * y, y, noise(rng) * 0.15, rng.range(0.006, 0.023),
      rng.range(0.08, 0.26), 0.48, 0.29, 0.77, -1);
  }
}

function chain(add: Append, rng: Rng): void {
  // Selected visual sequence from M84 and M86 through the Eyes to the northeastern field.
  // Offsets are intentionally compressed and footprints enlarged for the parallax demonstration.
  const members = [
    [-0.91, -0.34, 0.25, 0.25, 0.78, 0.2, 0],
    [-0.49, -0.28, 0.55, 0.23, 0.65, -0.7, 0],
    [-0.20, 0.01, 0.22, 0.13, 0.48, 0.5, 1],
    [-0.02, 0.13, 0.13, 0.17, 0.34, -0.66, 1],
    [0.39, 0.26, -0.33, 0.16, 0.46, 1.0, 1],
    [0.74, 0.34, -0.51, 0.14, 0.72, -0.6, 0],
    [1.06, 0.30, -0.67, 0.23, 0.54, 0.58, 1],
  ];
  for (const [x, y, depth, extent, flatten, roll, spiral] of members) {
    for (let i = 0; i < 2750; i++) {
      const r = extent * Math.pow(rng.next(), 1.43);
      const isArm = spiral && r > extent * 0.18 && rng.next() < 0.79;
      const a = isArm ? 10 * r / extent + (i % 2) * Math.PI + noise(rng) : rng.range(0, tau);
      const v = Math.cos(a) * r;
      const w = Math.sin(a) * r * flatten;
      const c = r < extent * 0.20 ? 1 : 0.78;
      add(x + v * Math.cos(roll) - w * Math.sin(roll), y + v * Math.sin(roll) + w * Math.cos(roll),
        depth + noise(rng) * extent * 0.24, rng.range(0.004, 0.020),
        rng.range(0.075, 0.25), isArm ? c * 0.62 : c, c * 0.79, isArm ? 1 : 0.56, -1);
    }
  }
}

function lightEcho(add: Append, rng: Rng): void {
  // The dust is fixed in space. Delay follows excess path length (d - z) for an observer on +z.
  for (let sheet = 0; sheet < 27; sheet++) {
    const phase = rng.range(0, tau);
    const base = rng.range(0.15, 1.12);
    const depth = rng.range(-0.35, 1.15);
    const width = rng.range(0.024, 0.13);
    const hue = rng.next();
    for (let i = 0; i < 500; i++) {
      const a = phase + rng.range(-1.8, 1.8);
      const r = base * (1 + 0.15 * Math.sin(3 * a + phase) + 0.08 * Math.sin(7 * a - phase))
        + width * noise(rng);
      const x = r * Math.cos(a) + 0.10 * depth;
      const y = 0.81 * r * Math.sin(a) - 0.08 * depth;
      const z = depth + 0.17 * Math.cos(a + phase) + noise(rng) * 0.12;
      const delay = (Math.hypot(x, y, z) - z) / 1.47;
      add(x, y, z, rng.range(0.012, 0.028), rng.range(0.16, 0.39),
        0.58 + 0.41 * hue, 0.35 + 0.22 * hue, 0.68 - 0.34 * hue, delay);
    }
  }
  // One continuous foreground sheet makes the outward travel of the light front readable
  // between the brighter clumps on the independently warped sheets.
  for (let i = 0; i < 5600; i++) {
    const angle = rng.range(0, tau);
    const r = Math.sqrt(rng.next()) * 1.07;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r * 0.86;
    const warp = Math.sin(5 * angle + 4 * r) * Math.cos(2 * angle - 8 * r);
    const z = 0.38 + 0.18 * warp + noise(rng) * 0.10;
    const delay = (Math.hypot(x, y, z) - z) / 1.03;
    const weight = (0.18 + 0.27 * (1 + warp)) * rng.range(0.5, 1.0);
    add(x, y, z, rng.range(0.012, 0.032), weight, 0.48, 0.55, 0.87, delay);
  }
  for (let i = 0; i < 65; i++)
    add(noise(rng) * 0.015, noise(rng) * 0.015, 0, rng.range(0.003, 0.012), 0.21, 1, 0.69, 0.4, -1);
}

function tidalStream(add: Append, rng: Rng): void {
  const track = new Vector3();
  const strands = Array.from({ length: 13 }, (_, i) => ({
    phase: i * tau / 13, radius: rng.range(0.023, 0.11), twist: rng.range(0.7, 2.7),
  }));
  for (const { phase, radius, twist } of strands) {
    for (let i = 0; i < 1500; i++) {
      const angle = rng.range(-1.91, 2.14);
      reachStreamTrack(angle, track);
      const edge = 1 - reachEncounterEase((Math.abs(angle) - 1.46) / 0.68);
      const radial = radius * (0.74 + Math.abs(angle) * 0.29);
      const spiral = phase + angle * twist;
      const width = 0.018 + Math.abs(angle) * 0.017;
      const x = track.x + (Math.cos(spiral) * radial + noise(rng) * width) * Math.cos(angle);
      const y = track.y - (Math.cos(spiral) * radial + noise(rng) * width) * Math.sin(angle);
      const z = track.z + Math.sin(spiral) * radial + noise(rng) * width;
      const knot = 0.66 + 0.34 * Math.sin(angle * 17 + phase);
      add(x, y, z, rng.range(0.0030, 0.010), edge * knot * rng.range(0.085, 0.35),
        rng.range(0.24, 0.57), rng.range(0.59, 0.84), 1, -1);
    }
  }
  // The partially disrupted core gives the ribbon a recognizable origin.
  for (let i = 0; i < 3500; i++) {
    const x = noise(rng) * 0.074;
    const y = noise(rng) * 0.18;
    const z = noise(rng) * 0.065 + y * 0.22;
    const brightness = Math.exp(-Math.hypot(x * 8, y * 3, z * 9));
    add(x, y, z, rng.range(0.003, 0.011), brightness * rng.range(0.055, 0.17), 1, 0.73, 0.50, -1);
  }
}

function polarRing(add: Append, rng: Rng): void {
  // Old host stars occupy a thin x/z disc around an oblate bulge.
  for (let i = 0; i < 9300; i++) {
    const bulge = i < 2800;
    const radius = Math.pow(rng.next(), bulge ? 1.45 : 1.11) * (bulge ? 0.28 : 0.73);
    const angle = rng.range(0, tau);
    const x = radius * Math.cos(angle);
    const z = radius * Math.sin(angle) * 0.84;
    const y = noise(rng) * (bulge ? 0.103 : 0.025 + radius * 0.032);
    const edge = 1 - reachEncounterEase((radius - 0.48) / 0.25);
    add(x, y + z * 0.085, z, rng.range(0.004, 0.017), edge * rng.range(0.035, bulge ? 0.20 : 0.24),
      1, rng.range(0.64, 0.85), rng.range(0.42, 0.64), -1);
  }
  // Draw a broad, slightly warped polar structure in a distinct plane.
  const slope = 0.31;
  const turn = 0.16;
  for (let i = 0; i < 11700; i++) {
    const angle = rng.range(0, tau);
    const arm = 0.60 + 0.37 * Math.pow(0.5 + 0.5 * Math.sin(angle * 3 + 0.4), 2);
    const radius = arm + noise(rng) * 0.16;
    const across = Math.cos(angle) * radius * 0.72;
    const along = Math.sin(angle) * radius * 1.14;
    const depth = Math.sin(angle * 2 + 0.63) * radius * 0.12 + noise(rng) * 0.038;
    const x = Math.cos(slope) * across + Math.sin(slope) * along;
    const y = Math.cos(slope) * along - Math.sin(slope) * across;
    const knot = 0.44 + 0.56 * Math.pow(0.5 + 0.5 * Math.sin(13 * angle + radius * 8), 3);
    add(x, y * Math.cos(turn) - depth * Math.sin(turn), y * Math.sin(turn) + depth * Math.cos(turn),
      rng.range(0.007, 0.023), rng.range(0.07, 0.32) * knot, rng.range(0.32, 0.52),
      rng.range(0.57, 0.83), 1, -1);
  }
}

const buildSamples: Record<ReachDeveloperEncounter, (add: Append, rng: Rng, model?: GalaxyModel) => void> = {
  ...reachV12Stage1Samples,
  ...reachV12Stage2Samples,
  ...reachV12Stage3Samples,
  ...reachV12Stage4Samples,
  ...reachV13Stage1Samples,
  ...reachV13Stage2Samples,
  ...reachV13Stage3Samples,
  ...reachV13Stage4Samples,
  ...reachV14Stage1Samples,
  ...reachV14Stage2Samples,
  ...reachV14Stage3Samples,
  ...reachV14Stage4Samples,
  [ORC1_ENCOUNTER]: reachOrc1Samples,
  ...reachV15BatchSamples,
  ...reachV15Stage2Samples,
  ...reachV15Stage3Samples,
  ...reachV15Stage4Samples,
  ...reachV16Stage1Samples,
  ...reachV16Stage2Samples,
  ...reachV16Stage3Samples,
  ...reachV16Stage4Samples,
  ...reachV17Samples,
  'whirlpool-companion': reachWhirlpoolCompanion,
  ...reachStage3Samples,
  'm82-wind': wind, 'sn1987a-shock': shock, 'markarian-chain': chain, 'v838-echo': lightEcho,
  'sagittarius-stream': tidalStream, 'ngc4650a-polar-ring': polarRing,
  'coma-inside-crowd': () => {},
};

const visibleRadiusByEncounter: Partial<Record<ReachDeveloperEncounter, number>> = {
  'whirlpool-companion': 16,
  'ngc6240-nuclei': 6.1, 'at2022tsd-flares': 5.1, 'gw170817-kilonova': 5.4,
  'ugc3697-warp': 7.0, 'ngc5291-debris': 6.2, 'ngc1052df2-clusters': 6.1,
  'bootes-void': 5.2, 'sloan-wall': 5.6, 'hercules-rings': 6.7, 'quasar-273': 5.5,
  'j0313-shell': 6.65, 'perseus-filaments': 6.1,
  'refsdal-delay': 5.25, 'einstein-cross': 6.6, 'sunburst-arcs': 6.9,
  [ORC1_ENCOUNTER]: 16,
  'ngc3314-overlap': 15, 'cloud9-hi': 13, 'ngc4651-umbrella': 15, 'ngc55-hii': 15, 'am0644-ring': 15,
  'arp194-splash': 16, 'jo206-tendrils': 16, 'ic3418-fireballs': 16, 'ngc4490-bridge': 16, 'ngc4676-mice': 16,
  'infinity-rings': 19, 'leda074886-box': 17, 'rbh1-wake': 19,
  'n6946bh1-fade': 17, 'ngc4214-cavities': 17, 'ngc1569-clusters': 17,
  'at2022cmc-beamed': 17, 'ngc3079-bubbles': 16, 'pictora-hotspot': 17,
  'holmberg2x1-knots': 16, 'at2018cow-decay': 16,
  'abell3376-relics': 5.7, 'abell1367-cloud': 5.3,
  'bullet-cluster': 5.0, 'quipu-survey': 5.2, 'voorwerp-echo': 4.55, 'vfts352-contact': 4.2,
  'm77-cone': 4.05, 'virgo-hydrogen': 8.2, 'm31-recurrent-nova': 3.5, 'n44-superbubble': 3.6,
  'ngc4625-uv': 10.2, 'm60-ucd1': 20.6, 'wlm-sparse': 4.75, 'ic342-infrared': 10,
  'barnard-dust': 4.9, 'ngc5474-offset': 6.4, 'ngc5253-radio': 5.2, 'n49-shock': 4.8,
  'mirach-depth': 4.9, 'fireworks-history': 5.1, 'ngc4449-starburst': 4.9,
  's26-cocoon': 4.7, 'ngc300-ulx-funnel': 4.7, 'ngc4631-radio-halo': 4.9,
  'm49-shells': 5.0, 'ngc4522-stripping': 4.8,
  'frb-cluster': 4.5, 'circinus-masers': 4.7, 'boomerang-outflow': 4.9,
  'fermi-bubbles': 5.2, 'ngc4550-counterrotation': 4.8,
  'hh1177-disc': 4.7, 'sn1885-absorption': 4.6, 'smcx1-warp': 4.7, 'sn1993j-radio': 4.1, 'mrk71-channel': 4.6,
  'ngc247-void': 4.25, 'e0102-bands': 4.2, 'snr0540-wind': 4.0, 'ngc185-dust': 4.25, 'fornax5-nested': 4.65,
  'm82-wind': 3.9, 'sagittarius-stream': 3.9,
  'halley-coma': 3.5, 'eta-homunculus': 3.5, 'virgo-jet': 3.5, 'centaurus-outflow': 3.5,
  'fornax-lobes': 5.8, 'antennae-tails': 4.3, 'tadpole-tail': 4.3,
  'm33-eclipse': 3.5, 'ngc602-nursery': 3.5, 'hoag-ring': 4.7,
};

const effectByEncounter: Partial<Record<ReachDeveloperEncounter, number>> = {
  'ngc6240-nuclei': 43, 'at2022tsd-flares': 44, 'gw170817-kilonova': 45,
  'n6946bh1-fade': 52,
  'ngc3314-overlap': 53, 'cloud9-hi': 54, 'dragon-arc': 55,
  '3c236': 56, 'ar-scorpii': 57,
  barnard68: 61, radioarc: 62,
  'at2019qiz': 58, '3c279': 59, 'double-pulsar': 60,
  'at2018cow-decay': 49, 'at2022cmc-beamed': 50, 'holmberg2x1-knots': 51,
  'ugc3697-warp': 46, 'ngc5291-debris': 47, 'ngc1052df2-clusters': 48,
  'hercules-rings': 39, 'quasar-273': 40, 'j0313-shell': 41, 'perseus-filaments': 42,
  'refsdal-delay': 34, 'einstein-cross': 35, 'sunburst-arcs': 36, 'abell3376-relics': 37, 'abell1367-cloud': 38,
  'bullet-cluster': 30, 'quipu-survey': 31, 'vfts352-contact': 32, 'voorwerp-echo': 33,
  'virgo-hydrogen': 9, 'm31-recurrent-nova': 10,
  'ngc4625-uv': 11, 'ic342-infrared': 12, 'm60-ucd1': 13,
  'ngc5253-radio': 14,
  'mirach-depth': 15, 'fireworks-history': 16,
  'ngc300-ulx-funnel': 23, 'ngc4631-radio-halo': 24,
  'frb-cluster': 25, 'circinus-masers': 26, 'boomerang-outflow': 27,
  'fermi-bubbles': 28, 'ngc4550-counterrotation': 29,
  'sn1885-absorption': 20, 'smcx1-warp': 21, 'sn1993j-radio': 22,
  'e0102-bands': 17, 'ngc185-dust': 18, 'fornax5-nested': 19,
  'sn1987a-shock': 1, 'v838-echo': 2, 'sagittarius-stream': 3,
  'halley-coma': 4, 'virgo-jet': 5, 'fornax-lobes': 6, 'm33-eclipse': 7, 'centaurus-outflow': 8,
};

// SMC X-1 carries local distance order inside its sky layer. The rest of the
// distant sky remains behind it, and ordinary scene geometry can pass in front.
const binaryDepth = `float binaryDepth(float distance, float centerDistance) {
  return (0.977 + 0.0025 * clamp(distance - centerDistance, -1.5, 1.5)) / 0.980;
}`;

// Uses the normal panorama projection. True relative directions retain parallax even though
// the far layer itself is drawn on the sky sphere to fit the floating-origin depth range.
const vertex = `
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec3 color;
attribute vec3 sampleParams;
uniform mat3 basis;
uniform vec3 center;
uniform vec3 foreground;
uniform vec2 transientCue;
uniform float pxPerRad;
uniform float skyRadius;
uniform float maxPx;
uniform float progress;
uniform float motionProgress;
uniform float opacity;
uniform int effect;
varying vec3 vColor;
varying float vAlpha;
#ifdef STAR_POINTS
varying float vStarSize;
#endif
#ifdef REACH_CLOSE_TRANSIENT_OPTICS
varying float vCloseOptics;
#endif
${binaryDepth}
${reachContactRotation}
void main() {
  vec3 point = position;
  float gain = 1.0;
  float channel = sampleParams.z;
  if (effect == 11 && channel >= 0.0)
    gain = smoothstep(channel, channel + 0.21, progress);
  if (effect == 12) {
    float infrared = smoothstep(0.23, 0.61, progress);
    if (channel < -2.5) {
      gain = mix(1.0, 0.60, infrared);
    } else if (channel < -1.5) {
      gain = mix(1.0, 0.39, infrared);
    } else {
      vec3 observer = -(transpose(basis) * center);
      float along = clamp((observer.z - 4.2) / max(0.0001, observer.z - point.z), 0.0, 1.0);
      vec3 hit = mix(observer, point, along);
      float sightline = hit.y - 0.36 * hit.x - 0.20 * sin(2.2 * hit.x);
      float thickness = exp(-1.7 * abs(sightline));
      float extinction = mix(1.0, 0.055, thickness);
      gain = channel < 0.0 ? mix(extinction, 0.72, infrared)
        : max(0.045 * extinction, smoothstep(channel, channel + 0.25, progress));
    }
  }
  if (effect == 13 && length(point) < 0.12) {
    float resolved = 1.0 - smoothstep(0.34, 1.32, length(center));
    gain = channel < -1.5 ? 1.0 - resolved : resolved;
  }
  if (effect == 14) {
    float closeView = 1.0 - smoothstep(0.12, 0.68, length(center));
    float radioView = smoothstep(channel, channel + 0.18, progress) * closeView;
    gain = channel >= 0.0 ? radioView : mix(1.0, channel < -1.5 ? 0.10 : 0.22, closeView);
  }
  if (effect == 4 && channel >= 0.0)
    gain = 0.74 + 0.26 * sin(channel * 34.0 - progress * 30.0);
  if (effect == 5 && channel >= 0.0)
    gain = 0.76 + 0.24 * sin(channel * 21.0 - progress * 15.0);
  if (effect == 6 && channel >= 0.0)
    gain = smoothstep(channel, channel + 0.36, progress);
  if (effect == 9 && channel >= 0.0)
    gain = smoothstep(channel, channel + 0.16, progress);
  if (effect == 10 && channel >= 0.0) {
    float rise = smoothstep(0.36, 0.46, progress);
    float decay = 1.0 - smoothstep(0.47, 0.64, progress);
    gain = rise * decay;
  }
  if (effect == 7) {
    vec3 observer = -(transpose(basis) * center);
    if (channel >= 0.0) {
      float phase = (motionProgress - 0.5) * 4.0;
      point += vec3(0.80 * sin(phase), 0.085 * cos(phase), -0.72 * cos(phase));
      vec3 ray = point - observer;
      float along = clamp(-dot(observer, ray) / dot(ray, ray), 0.0, 1.0);
      gain = smoothstep(0.303, 0.318, length(observer + ray * along));
    } else if (channel < -1.5) {
      float limb = dot(normalize(point), normalize(observer - point));
      gain = 0.06 * smoothstep(0.03, 0.70, limb);
      point *= 1.004;
    }
  }
  if (effect == 8 && channel >= 0.0) {
    // Attenuate stellar light behind the inclined dust slab at its ray crossing.
    vec3 observer = -(transpose(basis) * center);
    vec3 normal = vec3(-0.15, 1.0, -0.24);
    float front = dot(normal, observer);
    float back = dot(normal, point);
    vec3 hit = mix(observer, point, clamp(front / (front - back + 0.000001), 0.0, 1.0));
    float extent = length(hit.xz * vec2(0.92, 2.5));
    float dustDensity = 0.90 + 0.10 * sin(hit.x * 23.0 + sin(hit.z * 19.0));
    if (front * back < 0.0) gain *= 1.0 - 0.96 * dustDensity * (1.0 - smoothstep(0.79, 0.99, extent));
    float midplane = abs(back - 0.077 * sin(point.x * 6.4 + point.z * 5.0));
    gain *= mix(0.08, 1.0, smoothstep(0.029, 0.14, midplane));
  }
  if (effect == 17) {
    // Keep the transition legible while retaining a faint optical context.
    float xray = smoothstep(0.25, 0.53, progress) * (1.0 - smoothstep(0.76, 0.97, progress));
    gain = channel > 0.5 ? 0.035 + 0.965 * xray : 1.0 - 0.78 * xray;
  }
  if (effect == 18) {
    // Apply absorption where the sightline to a star crosses a small, fractured central dust screen.
    vec3 observer = -(transpose(basis) * center);
    float plane = 0.088;
    if (observer.z > plane && point.z < plane) {
      vec2 hit = mix(point, observer, (plane - point.z) / (observer.z - point.z)).xy;
      float warp = sin(hit.x * 113.0 + sin(hit.y * 79.0)) * 0.009;
      vec2 p = vec2(hit.x, hit.y + warp - 0.34 * hit.x);
      float cloudA = 1.0 - smoothstep(0.62, 1.08, length((p - vec2(-0.051, 0.031)) / vec2(0.065, 0.023)));
      float cloudB = 1.0 - smoothstep(0.48, 1.06, length((p - vec2(0.033, -0.036)) / vec2(0.049, 0.017)));
      float cloudC = 1.0 - smoothstep(0.40, 1.00, length((p - vec2(0.086, 0.038)) / vec2(0.036, 0.025)));
      gain *= 1.0 - 0.96 * max(cloudA, max(cloudB, cloudC));
    }
  }
  if (effect == 19) {
    float resolved = 1.0 - smoothstep(0.10, 0.55, length(center));
    gain = channel > 0.5 ? 1.0 - resolved : channel < -0.5 ? resolved : 1.0;
  }
  if (effect == 20) {
    vec3 observer = -(transpose(basis) * center);
    if (observer.z > 0.04 && point.z < 0.04) {
      vec2 p = mix(point, observer, (0.04 - point.z) / (observer.z - point.z)).xy;
      p = mat2(0.94, -0.34, 0.34, 0.94) * (p - vec2(-0.13, 0.055));
      vec2 q = p / vec2(0.56, 0.47);
      float a = atan(q.y, q.x);
      float r = length(q);
      float rim = 0.94 + 0.075 * sin(a*7.0) + 0.06 * cos(a*3.0);
      float texture = 0.90 + 0.10 * sin(q.x*16.0+sin(q.y*11.0))*cos(q.y*13.0);
      float calcium = (1.0-smoothstep(rim-0.13, rim+0.08, r)) * texture;
      float iron = (1.0-smoothstep(0.56, 1.11, r)) * (0.39 + 0.61 * pow(abs(cos(a*2.0 + r*0.5)), 2.0));
      gain *= 1.0 - 0.99 * mix(calcium, iron, smoothstep(0.49, 0.57, progress));
    }
  }
  if (effect == 21) {
    vec3 observer = -(transpose(basis) * center);
    if (channel < -0.5) {
      float limb = dot(normalize(point), normalize(observer - point));
      gain = 0.23 * smoothstep(0.03, 0.70, limb);
      point *= 1.004;
    } else {
      float phase = (motionProgress - 0.40) * 4.3;
      point += vec3(1.03*sin(phase), 0.015 + 0.05*cos(phase), -0.73*cos(phase));
      vec3 ray = point-observer;
      float along = clamp(-dot(observer,ray)/dot(ray,ray),0.0,1.0);
      gain = smoothstep(0.394,0.412,length(observer+ray*along));
      if (channel > 0.5 && channel < 1.5) gain *= 1.0 - 0.76 * smoothstep(0.59,0.71,progress)
        * (1.0 - smoothstep(0.76,0.91,progress));
    }
  }
  if (effect == 22) {
    float delta = transientCue.x - channel;
    gain = delta < 0.0 ? 0.0 : delta < 0.5 ? transientCue.y
      : delta < 1.5 ? mix(0.92,0.19,transientCue.y) : 0.13;
  }
  if (effect == 23 && channel >= 0.0) {
    float phase = motionProgress > 1.0 ? 50.0 + 62.0 * (motionProgress - 1.0)
      : 38.0 * progress + 12.0 * progress * progress;
    gain = 0.61 + 0.39 * pow(0.5 + 0.5 * cos(channel - phase), 3.0);
  }
  if (effect == 24 && channel >= 0.0)
    gain = 0.24 + 0.76 * smoothstep(0.08,0.58,progress);
  if (effect == 25) {
    if (channel < -1.5) gain = smoothstep(0.13,0.30,progress);
    if (channel < -0.5 && channel > -1.5)
      gain = mix(1.0,0.64,smoothstep(0.14,0.30,progress)*(1.0-smoothstep(0.12,0.27,length(point.xy))));
    if (channel >= 0.0) {
      float first = smoothstep(0.29,0.40,progress) * (1.0-smoothstep(0.42,0.56,progress));
      float second = smoothstep(0.64,0.74,progress) * (1.0-smoothstep(0.76,0.93,progress));
      point.xy *= 1.0 + 0.11 * (first + second);
      gain = 0.04 + (0.65-0.14*channel)*(first+second);
    }
  }
  if (effect == 26) {
    float velocity = smoothstep(0.12,0.44,progress);
    gain = channel < 0.0 ? mix(1.0,0.36,velocity)
      : mix(0.13,1.0,smoothstep(0.12+channel*0.23,0.44+channel*0.19,progress));
  }
  if (effect == 27 && channel >= 0.0)
    gain = 0.12 + 0.88 * smoothstep(0.14,0.56,progress);
  if (effect == 28 && channel >= 0.0)
    gain = 0.15 + 0.78 * smoothstep(0.12,0.60,progress);
  if (effect == 29 && channel >= 0.0) {
    float signOfMotion = mod(channel,2.0)<0.5 ? -1.0 : 1.0;
    float reveal = smoothstep(0.14,0.45,progress);
    float angle = signOfMotion * (1.7*motionProgress) / (0.62+0.44*length(point.xz));
    if (motionProgress > 1.0) angle = mod(angle, 6.2831853);
    point.xz = mat2(cos(angle),sin(angle),-sin(angle),cos(angle)) * point.xz;
    gain = channel > 2.5 ? reveal : 0.39+0.61*reveal;
  }
  if (effect == 30) {
    float gas = smoothstep(0.23,0.39,progress);
    float mass = smoothstep(0.51,0.68,progress);
    gain = channel < 0.0 ? mix(1.0,0.56,gas) : channel < 0.5 ? gas * mix(1.0,0.80,mass) : mass;
  }
  if (effect == 31 && channel >= 0.0) gain = mix(0.27,1.0,smoothstep(0.22,0.58,progress));
  if (effect == 32) point = contactRotation(point,motionProgress);
  if (effect == 33) {
    float echo = smoothstep(0.16,0.42,progress);
    gain = channel < 0.0 ? mix(1.0,0.56,echo) : mix(0.055,1.0,echo);
  }
  if (effect == 34 && channel >= 0.0) {
    // The same light-curve shape repeats. The long gap is compressed separately from the quad.
    // S3 leads S2 in the combined fit. Their brief gap is enlarged for readability.
    float start = channel >= 3.5 ? 0.681 : channel >= 2.5 ? 0.191
      : channel >= 1.5 ? 0.154 : channel >= 0.5 ? 0.160 : 0.130;
    float elapsed = progress - start;
    gain = smoothstep(0.0,0.078,elapsed) * (1.0-smoothstep(0.095,0.36,elapsed));
  }
  if (effect == 35 && channel >= 0.0)
    gain = 0.94 + 0.055*cos(progress*3.0+channel*1.8);
  if (effect == 36) {
    float counterarc = smoothstep(0.40,0.68,progress);
    if (channel > 0.5) gain = mix(0.14,1.0,counterarc);
    else if (channel > -0.5) gain = mix(0.72,1.0,smoothstep(0.08,0.36,progress));
  }
  if (effect == 37 && channel >= 0.0) gain = mix(0.36,1.0,smoothstep(0.08,0.40,progress));
  if (effect == 38) {
    float band = smoothstep(0.31,0.57,progress);
    if (channel > 0.5) gain = mix(0.05,1.0,band);
    else if (channel >= 0.0) gain = mix(1.0,0.76,band);
  }
  if (effect == 39 && channel >= 0.0) {
    float radio = smoothstep(0.12,0.43,progress);
    gain = channel > 0.5 ? mix(0.24,1.0,radio) : mix(0.42,0.90,radio);
  }
  if (effect == 40) {
    float mask = smoothstep(0.20,0.42,progress);
    if (channel > 1.5) gain = mix(0.04,1.0,mask);
    else if (channel > 0.5) gain = mix(1.0,0.014,mask);
    else if (channel >= 0.0) gain = mix(0.11,0.92,mask);
    else gain = mix(1.0,0.32,mask);
  }
  if (effect == 41 && channel >= 0.0) gain = mix(0.05,1.0,smoothstep(0.22,0.51,progress));
  if (effect == 42 && channel >= 0.0) gain = mix(0.40,1.0,smoothstep(0.08,0.35,progress));
  if (effect == 43) {
    float xray = smoothstep(0.16,0.44,progress);
    if (channel < 0.0) {
      float middle = abs(point.x - 0.31*point.y + 0.08 + 0.095*sin(point.y*6.2));
      gain = (0.16 + 0.84*smoothstep(0.015,0.26,middle)) * mix(1.0,0.64,xray);
    } else if (channel > 1.5) gain = smoothstep(0.51,0.73,progress);
    else gain = channel > 0.5 ? mix(0.13,0.95,xray) : mix(0.045,1.0,xray);
  }
  bool focusedTransient = effect == 44 || effect == 45;
  if (focusedTransient) {
    if (channel >= 0.0) {
      gain = mod(channel,2.0) < 0.5 ? transientCue.x : transientCue.y;
      if (channel >= 2.0) gain *= gain;
    } else if (channel > -1.5) {
      float focus = smoothstep(0.09,0.25,progress) * (1.0-smoothstep(0.87,1.0,progress));
      gain = mix(0.84, effect == 44 ? 0.19 : 0.25,focus);
    }
  }
  if (effect == 46 && channel >= 0.0) gain = 0.02 + 0.93*smoothstep(0.28,0.61,progress);
  if (effect == 47 && channel >= 0.0) {
    if (channel < 0.5) gain = 0.75 - 0.36*smoothstep(0.27,0.66,progress);
    else gain = 0.35 + 0.65*smoothstep(0.11 + 0.16*(channel-1.0),0.36 + 0.12*(channel-1.0),progress);
  }
  if (effect == 48) gain = channel < 0.0 ? 0.90 + 0.10*smoothstep(0.65,0.92,progress)
    : 0.62 + 0.38*smoothstep(0.14,0.37,progress);
  if (effect == 53 && channel > 0.0) {
    // Trace the background sample through the tilted foreground dust disc.
    vec3 observer = -(transpose(basis) * center);
    vec3 origin = vec3(-0.24, -0.09, 0.58);
    vec3 normal = vec3(0.172, -0.538, 0.825);
    float front = dot(normal, observer - origin);
    float back = dot(normal, point - origin);
    if (front > 0.0 && back < 0.0) {
      vec2 p = (mix(observer, point, front / (front - back)) - origin).xy;
      vec2 local = vec2(dot(p, vec2(0.952, 0.305)), dot(p, vec2(-0.305, 0.952)) / 0.55);
      float r = length(local) / 0.94;
      float azimuth = atan(local.y, local.x);
      float lane = pow(0.5 + 0.5 * cos(2.0 * (azimuth - 3.15 * log(r + 0.20)) + 1.1), 4.0);
      float fragments = 0.72 + 0.28 * sin(local.x * 21.0 + local.y * 13.0);
      gain *= 1.0 - (0.25 + 0.68 * lane * fragments) *
        smoothstep(0.14, 0.36, r) * (1.0 - smoothstep(0.76, 1.02, r));
    }
  }
  if (effect == 55 && channel >= 0.0) {
    float epoch = smoothstep(0.18, 0.77, progress);
    gain = channel < 0.5 ? mix(1.0, 0.52, epoch) : mix(0.52, 1.0, epoch);
  }
  if (effect == 54)
    gain = mix(0.20, 1.0, smoothstep(0.04, 0.43, progress));
  // One uninterrupted optical decline. Progress stays at one throughout departure.
  if (effect == 49 && channel >= 0.0)
    gain = 0.018 + 0.982 * pow(1.0 + 7.5 * progress * progress, -1.82);
  if (effect == 50 && channel >= 0.0)
    gain = mix(1.0, channel < 0.5 ? 0.32 : 0.61, smoothstep(0.08, 0.97, progress));
  if (effect == 51 && channel >= 0.0)
    gain = mix(0.29, 1.0, smoothstep(0.10, 0.58, progress));
  if (effect == 52 && channel >= 0.0) {
    float fade = smoothstep(0.20, 0.58, progress);
    gain = channel < 0.5 ? mix(1.0, 0.007, fade) : smoothstep(0.40, 0.65, progress);
  }
  if (effect == 56) {
    float radius = length(center);
    if (channel < 0.5) gain = smoothstep(0.45, 1.4, radius);
    else if (channel < 1.5) gain = 1.0 - smoothstep(0.006, 0.035, radius);
    else gain = smoothstep(0.008, 0.04, radius);
    if (gain <= 0.0001) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      gl_PointSize = 1.0;
      vAlpha = 0.0;
      vColor = color;
      return;
    }
  }
  if (effect == 57) {
    if (channel >= 0.0) {
      float beat = 0.5 - 0.5 * cos((5.0 * motionProgress - 0.11 * channel) * 6.2831853);
      gain = channel < 0.5 ? 0.83 + 0.17 * beat : 0.64 + 0.36 * beat;
    } else if (channel < -1.5) {
      vec3 offset = vec3(0.38,0.08,0.0);
      vec3 observer = -(transpose(basis) * center);
      vec3 normal = normalize(point - offset);
      gain = 0.12 * smoothstep(0.04,0.70,dot(normal,normalize(observer-point)));
      point += 0.0015 * normal;
    }
  }
  if (effect == 58 && channel >= 0.0) {
    // A roughly quadratic rise, then slower decline. Progress compresses the
    // observed month-long rise and subsequent fading into one hold.
    float rise = clamp(progress / 0.34, 0.0, 1.0);
    gain = 0.17 + 0.83 * rise * rise * exp(-3.9 * max(0.0, progress - 0.34));
  }
  if (effect == 59) {
    float radius = length(center);
    if (channel < 0.5) gain = smoothstep(0.19, 0.85, radius);
    else if (channel < 1.5) gain = 1.0 - smoothstep(0.085, 0.29, radius);
    else if (channel < 2.5) gain = smoothstep(0.35, 2.8, radius);
    else gain = smoothstep(0.085, 0.18, radius) * (1.0 - smoothstep(0.32, 0.64, radius));
  }
  if (effect == 60) {
    // Relative Keplerian orbit, with the axes registered to the observed
    // near-edge-on view. Phase is deliberate and independent of frame rate.
    float eccentricity = 0.08778;
    float minorAxis = sqrt(1.0 - eccentricity * eccentricity);
    float conjunction = acos(eccentricity) - eccentricity * minorAxis;
    float mean = 6.2831853 * (motionProgress - 0.58) + conjunction;
    float anomaly = mean + eccentricity * sin(mean + eccentricity * sin(mean));
    anomaly -= (anomaly - eccentricity * sin(anomaly) - mean) / (1.0 - eccentricity * cos(anomaly));
    vec2 orbit = vec2(cos(anomaly) - eccentricity, minorAxis * sin(anomaly));
    point += vec3(orbit.x, 0.02286*orbit.y, 0.99974*orbit.y)
      * (channel < 0.5 ? -0.48273 : 0.51727);
    // Stretch the brief conjunction envelope for readability. A alone dips.
    if (channel < 0.5) gain = mix(0.12, 1.0, smoothstep(0.009, 0.036, abs(motionProgress - 0.58)));
  }
  // Barnard 68 uses transientCue.x for its infrared share. Channel 1 is invisible in visible light.
  if (effect == 61) gain = transientCue.x * (channel > 0.5 ? 2.6 : 0.7) + (channel > 0.5 ? 0.0 : 1.0);
  if (effect == 62) gain = 1.0 - transientCue.x;
  vec3 rel = basis * point + center;
  if (effect == 16 && channel >= 0.0)
    gain = channel == transientCue.x ? transientCue.y : 0.0;
  float magnification = 1.0;
  if (effect == 15) {
    if (channel >= 0.0) {
      rel = foreground;
      gain = (1.0 - smoothstep(0.19, 0.255, progress))
        * (1.0 - smoothstep(0.033, 0.050, length(foreground)));
    }
    magnification += 47.0 * (1.0 - smoothstep(0.27, 0.56, progress));
  }
  float distance = max(length(rel), 1e-4);
#ifdef REACH_CLOSE_TRANSIENT_OPTICS
  vCloseOptics = channel >= 0.0 ? 1.0 - smoothstep(0.55, 1.15, distance) : 0.0;
#endif
  vec3 ray = rel / distance;
  if (effect == 15) {
    vec3 axis = normalize(center);
    ray = normalize(axis + (ray - axis) * magnification);
  }
  float depth = effect == 7 || effect == 21 || effect == 32 || effect == 57
    ? binaryDepth(distance,length(center)) : 1.0;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(ray * (skyRadius*depth), 1.0);
  float rawPx = sampleParams.x * pxPerRad / distance
    * (effect == 15 && channel >= 0.0 ? 1.0 : magnification);
  if (focusedTransient && channel >= 0.0) rawPx *= mix(0.60,1.0,clamp(gain,0.0,1.0));
  float pointLimit = focusedTransient && channel >= 2.0 ? 320.0 : maxPx;
  gl_PointSize = clamp(rawPx, 1.65, pointLimit);
  float delay = sampleParams.z;
  if (delay >= 0.0) {
    if (effect == 1) gain = 0.02 + 0.98 * smoothstep(delay - 0.045, delay + 0.09, progress);
    if (effect == 2) {
      float time = progress * 0.86 + 0.035;
      float pulse = (time - delay) / 0.15;
      float lingering = smoothstep(-0.06, 0.10, time - delay)
        * exp(-1.8 * max(0.0, time - delay));
      gain = 0.025 + 0.82 * exp(-pulse * pulse) + 0.20 * lingering;
    }
  }
  vColor = color;
  if (effect == 58 && channel >= 0.0) {
    float cooling = smoothstep(0.28, 0.45, progress) * (1.0 - smoothstep(0.48, 0.69, progress));
    vColor *= mix(vec3(0.79,0.91,1.0), vec3(1.0,0.87,0.76), cooling);
  }
  if (effect == 3) gain *= smoothstep(0.035, 0.13, distance);
  vAlpha = sampleParams.y * opacity * gain * min(1.0, rawPx * rawPx / 2.72);
#ifdef STAR_POINTS
  // The catalogue star kernel conserves light below three pixels.
  vStarSize = min(rawPx, 30.0);
  gl_PointSize = max(vStarSize, 3.0);
  vAlpha = sampleParams.y * opacity * gain;
#endif
  #include <logdepthbuf_vertex>
}
`;

type EncounterProgram = {
  isReady(): boolean;
  getUniforms(): unknown;
  getAttributes(): unknown;
};

function frameUniforms({ uniforms: { basis, center, pxPerRad, skyRadius, opacity } }: ShaderMaterial) {
  return { basis, center, pxPerRad, skyRadius, opacity };
}

function makePointGeometry(positions: Float32Array<ArrayBuffer>, colors: Float32Array<ArrayBuffer>,
  params: Float32Array<ArrayBuffer>): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  geometry.setAttribute('sampleParams', new BufferAttribute(params, 3));
  return geometry;
}

const _forward = new Vector3();
const _direction = new Vector3();

/** Longest wait for a prepared layer program that is still compiling when the layer becomes eligible. */
const LAYER_PREPARATION_WAIT_MS = 1000;

export class ReachDeveloperEncounterView {
  private active: ReachDeveloperEncounter | null = null;
  private points: Points<BufferGeometry, ShaderMaterial> | null = null;
  private donor: Mesh<SphereGeometry, ShaderMaterial> | null = null;
  private contactSurface: Mesh<SphereGeometry, ShaderMaterial> | null = null;
  private layers: Mesh[] = [];
  private layerMaterials: ShaderMaterial[] = [];
  private readonly relative = new Vector3();
  private readonly movingBasis = new Matrix4();
  opacity = 0;

  private attempted: string | null = null;
  private prepared: { encounter: ReachDeveloperEncounter; material: ShaderMaterial;
    layers: ShaderMaterial[]; timer: number; ready: boolean; deferredSince: number;
    settled?: Promise<void> } | null = null;

  constructor(private readonly scene: Scene, private readonly engine: Engine) {
    const canvas = engine.renderer.domElement;
    canvas.addEventListener('webglcontextlost', () => this.cancelPreparation());
    canvas.addEventListener('webglcontextrestored', () => { this.attempted = null; });
  }

  prepareUpcoming(destination: string | null, encounter: ReachDeveloperEncounter | null, cruising: boolean): void {
    if (this.attempted !== destination) {
      this.cancelPreparation();
      this.attempted = null;
    }
    if (!destination || !encounter || !cruising || this.active === encounter || this.attempted === destination) return;
    this.attempted = destination;
    renderReadiness.mark(`layer:${encounter}`, 'requested');
    const renderer = this.engine.renderer;
    if (this.engine.projectionMode !== 'rectilinear' || renderer.getContext().isContextLost()
      || !renderer.extensions.has('KHR_parallel_shader_compile')) return;

    const material = this.makePointMaterial(encounter);
    const empty = new Float32Array();
    const geometry = makePointGeometry(empty, empty, empty);
    const probe = new Scene();
    probe.add(new Points(geometry, material));
    const layers = isReachV17Encounter(encounter) ? makeReachV17Layers(encounter, frameUniforms(material)) : [];
    for (const layer of layers) probe.add(new Mesh(geometry, layer));
    const attempt: NonNullable<typeof this.prepared> = { encounter, material, layers, timer: 0, ready: false, deferredSince: 0 };
    this.prepared = attempt;
    attempt.timer = window.setTimeout(() => {
      if (this.prepared === attempt) this.cancelPreparation();
    }, 2000);
    try {
      const compiled = this.engine.prepareEncounterProgram(probe);
      if (!compiled) { this.cancelPreparation(); return; }
      attempt.settled = compiled.then(() => {
        if (this.prepared !== attempt || renderer.getContext().isContextLost()) return;
        for (const entry of [material, ...layers]) {
          const program = (renderer.properties.get(entry) as { currentProgram?: EncounterProgram }).currentProgram;
          if (!program?.isReady()) { this.cancelPreparation(); return; }
          // Three defers shader diagnostics and reflection until first use.
          program.getUniforms();
          program.getAttributes();
        }
        window.clearTimeout(attempt.timer);
        attempt.ready = true;
        renderReadiness.mark(`layer:${encounter}`, 'program-ready');
      }).catch(() => {
        if (this.prepared === attempt) this.cancelPreparation();
      });
    } catch {
      this.cancelPreparation();
    } finally {
      geometry.dispose();
    }
  }

  /** The pending parallel compile of the prepared encounter, if one is still in flight. */
  get preparation(): Promise<void> | null {
    return this.prepared && !this.prepared.ready ? this.prepared.settled ?? null : null;
  }

  private cancelPreparation(): void {
    const attempt = this.prepared;
    if (!attempt) return;
    this.prepared = null;
    window.clearTimeout(attempt.timer);
    attempt.material.dispose();
    for (const layer of attempt.layers) layer.dispose();
  }

  get residentPoints(): number { return this.points?.geometry.getAttribute('position').count ?? 0; }

  update(encounter: ReachDeveloperEncounter, centerPc: Vector3, radiusPc: number,
    cameraPc: Vector3, pxPerRad: number, pixelRatio: number, progress: number, phaseOpacity = 1,
    pole?: Vector3, galaxy?: GalaxyModel, subject?: { motion: string; seconds: number }): void {
    this.relative.copy(centerPc).sub(cameraPc).divideScalar(radiusPc);
    const visibleRadius = isReachV17Encounter(encounter) ? reachV17Visibility(encounter)
      : isReachV16Stage4Encounter(encounter) ? reachV16Stage4Visibility(encounter)
      : isReachV16Stage3Encounter(encounter) ? reachV16Stage3Visibility(encounter)
      : isReachV16Stage2Encounter(encounter) ? reachV16Stage2Visibility(encounter)
      : isReachV16Encounter(encounter) ? reachV16Visibility(encounter)
      : encounter === 'mirach-depth' && progress < 0.63
      ? centerPc.length() / radiusPc + 0.25 : visibleRadiusByEncounter[encounter] ?? 2.5;
    const distance = this.relative.length();
    const exterior = encounter === 'milky-way-exterior' ? reachEncounterEase((distance - .94) / 1.42) : 1;
    // A planetary system spans thousands of units around its planet, so it fades over a fourfold distance.
    const opacity = exterior * phaseOpacity * (1 - (isReachV18Batch1Encounter(encounter)
      ? reachEncounterEase(1 + Math.log2(distance / visibleRadius) / 2) : reachEncounterEase((distance - visibleRadius) / 3.0)));
    if (opacity <= 0) { this.releaseActive(); return; }
    renderReadiness.mark(`layer:${encounter}`, 'eligible');
    // A prepared program that is still compiling is worth a short wait: adopting it now would link
    // it synchronously on the first draw. The wait is bounded; the layer then fades in as before.
    const pending = this.prepared?.encounter === encounter && !this.prepared.ready ? this.prepared : null;
    if (encounter !== this.active && pending) {
      const now = performance.now();
      if (!pending.deferredSince) pending.deferredSince = now;
      if (now - pending.deferredSince < LAYER_PREPARATION_WAIT_MS) { this.opacity = 0; return; }
    }
    if (encounter !== this.active) this.create(encounter, centerPc, pole, galaxy);
    const uniforms = this.points!.material.uniforms;
    if (encounter === 'halley-coma') {
      const { right, up, direction } = reachDeveloperAxes(encounter, centerPc);
      uniforms.basis.value.setFromMatrix4(this.movingBasis.makeBasis(right, up, direction));
    }
    uniforms.center.value.copy(this.relative);
    if (encounter === 'mirach-depth')
      uniforms.foreground.value.copy(MIRACH_PC).sub(cameraPc).divideScalar(radiusPc);
    if (encounter === 'fireworks-history') {
      const cue = fireworksCue(progress);
      uniforms.transientCue.value.set(cue?.index ?? -1, cue?.gain ?? 0);
    }
    if (isReachV17Stage1Encounter(encounter)) uniforms.transientCue.value.set(reachV17BandMix(encounter, progress), 0);
    if (isReachV17Encounter(encounter)) {
      // Stage 04B-1/04B-2: a revision 2 subject clock replaces the accepted timeline only for its own encounter.
      const motion = subjectMotion(subject?.motion);
      if (isReachV18Batch1Encounter(encounter))
        updateReachV18Batch1Materials(encounter, this.layerMaterials,
          motion?.encounter === encounter ? subject!.seconds - V18_CLOCK_LEAD : 0);
      else if (motion && !('system' in motion) && !('historicalEndpoint' in motion) && !('radiansPerDemo' in motion) && motion.encounter === encounter) updateSubjectMotionLayers(motion, this.layerMaterials, subject!.seconds);
      else updateReachV17Layers(encounter, this.layerMaterials, progress,
        this.relative.dot(centerPc) / (distance * centerPc.length()));
    }
    if (encounter === 'sn1993j-radio') {
      const index = reachSn1993jEpoch(progress);
      const blend = index === 0 ? 1 : reachEncounterEase((progress - SN1993J_EPOCHS[index].start) / 0.06);
      uniforms.transientCue.value.set(index, blend);
    }
    if (encounter === 'at2022tsd-flares') {
      const { original, pulse } = reachV14FlareCue(progress);
      uniforms.transientCue.value.set(original, pulse);
    }
    if (encounter === 'gw170817-kilonova') {
      const { blue, red } = reachV14KilonovaCue(progress);
      uniforms.transientCue.value.set(blue, red);
    }
    uniforms.pxPerRad.value = pxPerRad * pixelRatio;
    const periodic = periodicObservation(subject?.motion);
    uniforms.progress.value = progress;
    uniforms.motionProgress.value = subject && periodic?.encounter === encounter
      ? periodicProgress(periodic, subject.seconds) : progress;
    uniforms.opacity.value = opacity;
    if (this.donor) this.donor.material.uniforms.opacity.value = opacity;
    this.opacity = opacity;
    if (renderReadiness.enabled) this.markGeometry(encounter, distance, opacity, pxPerRad);
  }

  /**
   * Development framing milestones from geometry alone: the encounter's unit sphere seen from the
   * camera. 'first-visible' needs some opacity and an on-screen sphere of at least 2 px radius;
   * 'recognizable' needs near-full opacity, a centre inside the middle half of the view and a
   * radius of at least 15% of the half-height. Extended or elongated scenes can read earlier or
   * later than this sphere suggests, so rendered stills remain the visual evidence.
   */
  private markGeometry(encounter: ReachDeveloperEncounter, distance: number, opacity: number, pxPerRad: number): void {
    const subject = `layer:${encounter}`;
    _forward.set(0, 0, -1).applyQuaternion(this.engine.camera.quaternion);
    const offAxis = Math.acos(Math.min(1, Math.max(-1, _direction.copy(this.relative).normalize().dot(_forward))));
    const angular = Math.asin(Math.min(1, 1 / Math.max(distance, 1)));
    const half = this.engine.localVerticalFovRad / 2;
    const radiusPx = angular * pxPerRad;
    renderReadiness.sample(subject, offAxis * 180 / Math.PI, radiusPx, opacity);
    if (opacity > 0.05 && radiusPx >= 2 && offAxis - angular < half * 1.8) renderReadiness.mark(subject, 'first-visible');
    if (opacity > 0.9 && offAxis < half * 0.5 && radiusPx >= 0.15 * pxPerRad * Math.tan(half))
      renderReadiness.mark(subject, 'recognizable');
  }

  dispose(): void {
    this.cancelPreparation();
    this.attempted = null;
    this.releaseActive();
  }

  private releaseActive(): void {
    this.opacity = 0;
    if (!this.points) return;
    this.scene.remove(this.points);
    this.points.geometry.dispose();
    this.points.material.dispose();
    for (const layer of this.layers) {
      this.scene.remove(layer);
      layer.geometry.dispose();
    }
    for (const layer of this.layerMaterials) layer.dispose();
    this.layers = [];
    this.layerMaterials = [];
    if (this.donor) {
      this.scene.remove(this.donor);
      this.donor.geometry.dispose();
      this.donor.material.dispose();
      this.donor = null;
    }
    if (this.contactSurface) {
      this.scene.remove(this.contactSurface);
      this.contactSurface.geometry.dispose();
      this.contactSurface.material.dispose();
      this.contactSurface = null;
    }
    this.points = null;
    this.active = null;
  }

  private create(encounter: ReachDeveloperEncounter, center: Vector3, pole?: Vector3, galaxy?: GalaxyModel): void {
    this.releaseActive();
    const positions: number[] = [];
    const colors: number[] = [];
    const params: number[] = [];
    buildSamples[encounter]((x, y, depth, size, weight, red, green, blue, delay) => {
      positions.push(x, y, depth);
      colors.push(red, green, blue);
      params.push(size, weight, delay);
    }, new Rng(0x82401987), galaxy);
    const geometry = makePointGeometry(new Float32Array(positions), new Float32Array(colors), new Float32Array(params));
    const { right, up, direction } = reachDeveloperAxes(encounter, center, pole);
    const selected = this.prepared?.encounter === encounter ? this.prepared : null;
    if (selected) {
      this.prepared = null;
      window.clearTimeout(selected.timer);
    } else this.cancelPreparation();
    renderReadiness.mark(`layer:${encounter}`, 'attached');
    renderReadiness.note(`layer:${encounter}`, 'material', selected ? (selected.ready ? 'prepared' : 'prepared-pending') : 'unprepared');
    const material = selected?.material ?? this.makePointMaterial(encounter);
    material.uniforms.basis.value.setFromMatrix4(new Matrix4().makeBasis(right, up, direction));
    this.points = new Points(geometry, material);
    this.points.frustumCulled = false;
    this.points.renderOrder = -10;
    this.scene.add(this.points);
    if (renderReadiness.enabled)
      this.points.onBeforeRender = () => renderReadiness.mark(`layer:${encounter}`, 'first-submit');
    if (isReachV17Encounter(encounter)) {
      this.layerMaterials = selected?.layers ?? makeReachV17Layers(encounter, frameUniforms(material));
      this.layers = makeReachV17LayerMeshes(encounter, this.layerMaterials);
      this.scene.add(...this.layers);
    }
    if (encounter === 'smcx1-warp') {
      this.donor = makeDonorPhotosphere(material);
    } else if (encounter === 'm33-eclipse') {
      this.donor = makeDonorPhotosphere(material, 0.312);
    } else if (encounter === 'ar-scorpii') {
      this.donor = makeDonorPhotosphere(material, 0.245, new Vector3(0.38, 0.08, 0),
        new Vector3(0.21, 0.044, 0.018), new Vector3(0.53, 0.15, 0.053));
    }
    if (this.donor) this.scene.add(this.donor);
    if (encounter === 'vfts352-contact') {
      this.contactSurface = makeReachContactSurface(material, binaryDepth);
      this.scene.add(this.contactSurface);
    }
    this.active = encounter;
  }

  private makePointMaterial(encounter: ReachDeveloperEncounter): ShaderMaterial {
    return new ShaderMaterial({
      vertexShader: vertex, fragmentShader: Shaders.pointsFrag,
      defines: encounter === 'at2022tsd-flares' || encounter === 'gw170817-kilonova'
        ? { REACH_CLOSE_TRANSIENT_OPTICS: 1 }
        : encounter === 'barnard68' ? { STAR_POINTS: 1, QUADRATIC_STAR_POINTS: 1 } : {},
      uniforms: {
        basis: { value: new Matrix3() }, center: { value: new Vector3() },
        foreground: { value: new Vector3() }, transientCue: { value: new Vector2(-1, 0) },
        pxPerRad: { value: 1 }, skyRadius: { value: SKY_RADIUS_KM * 0.980 },
        maxPx: { value: encounter === 'sagittarius-stream' ? 38 : encounter === 'at2019qiz' ? 136 : 56 }, progress: { value: 0 }, opacity: { value: 0 },
        motionProgress: { value: 0 },
        effect: { value: effectByEncounter[encounter] ?? 0 },
        uSoftness: { value: 1 }, uTint: { value: [0, 0, 0, 0] },
      },
      transparent: true, blending: AdditiveBlending, depthWrite: false,
    });
  }
}

// The ordinary stellar mesh uses km-space and expensive solar granulation.
// This small opaque surface fits the binary's apparent-depth layer and uses
// independent low-frequency mottling with limb darkening.
function makeDonorPhotosphere(points: ShaderMaterial, radius = 0.40, offset = new Vector3(),
  cool = new Vector3(0.026, 0.093, 0.20), hot = new Vector3(0.12, 0.30, 0.56)): Mesh<SphereGeometry, ShaderMaterial> {
  const { basis, center, skyRadius } = points.uniforms;
  const material = new ShaderMaterial({
    uniforms: { basis, center, skyRadius, opacity: { value: 0 },
      donorOffset: { value: offset }, cool: { value: cool }, hot: { value: hot } },
    vertexShader: `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      uniform mat3 basis;
      uniform vec3 center;
      uniform float skyRadius;
      uniform vec3 donorOffset;
      varying vec3 localSurface;
      varying vec3 viewDirection;
      ${binaryDepth}
      void main() {
        vec3 relative=basis*(position+donorOffset)+center;
        float distance=length(relative);
        float depth=binaryDepth(distance,length(center));
        localSurface=position;
        viewDirection=-transpose(basis)*relative;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(relative/distance*skyRadius*depth,1.0);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: `
      #include <logdepthbuf_pars_fragment>
      uniform float opacity;
      uniform vec3 cool;
      uniform vec3 hot;
      varying vec3 localSurface;
      varying vec3 viewDirection;
      void main() {
        // Dither only the distant activation envelope; the resolved disc is fully opaque.
        float coverage=fract(dot(floor(gl_FragCoord.xy),vec2(0.75487766,0.56984029)));
        if (coverage>opacity) discard;
        #include <logdepthbuf_fragment>
        vec3 n=normalize(localSurface);
        float mu=max(0.0,dot(n,normalize(viewDirection)));
        float limb=0.20+0.80*pow(mu,0.55);
        float granules=sin(16.0*n.x+7.0*n.y+9.0*n.z+sin(15.0*n.y))
          * sin(13.0*n.y-10.0*n.z+sin(17.0*n.x));
        float broad=cos(7.0*n.x-5.0*n.y+8.0*n.z)*sin(8.0*n.y+3.0*n.z);
        gl_FragColor=vec4(mix(cool,hot,0.45+0.11*granules+0.09*broad)*limb,1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    depthTest: true, depthWrite: true,
  });
  const mesh = new Mesh(new SphereGeometry(radius, 72, 48), material);
  mesh.frustumCulled = false;
  return mesh;
}
