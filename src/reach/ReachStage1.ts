import { Matrix4, Vector3 } from 'three';
import type { ReachStop } from './ReachDestinations';
import type { LandmarkDef } from '../data/landmarks';
import { reachImageAxes } from './ReachEncounterImages';

import {
  isReachStage3Encounter, REACH_STAGE3_INFO, reachStage3Axes, reachStage3Pose, type ReachStage3Encounter,
} from './ReachStage3';
import { REACH_STAGE2_INFO, reachStage2Axes, reachStage2Pose, type ReachStage2Encounter } from './ReachStage2';
import { isReachV12Encounter, REACH_V12_STAGE1_INFO, reachV12Axes, reachV12Pose,
  type ReachV12Encounter } from './ReachV12Stage1';
import { isReachV12Stage2Encounter, REACH_V12_STAGE2_INFO, reachV12Stage2Pose,
  type ReachV12Stage2Encounter } from './ReachV12Stage2';
import { isReachV12Stage3Encounter, REACH_V12_STAGE3_INFO, reachV12Stage3Pose,
  type ReachV12Stage3Encounter } from './ReachV12Stage3';
import { isReachV12Stage4Encounter, REACH_V12_STAGE4_INFO, reachV12Stage4Pose,
  type ReachV12Stage4Encounter } from './ReachV12Stage4';

import { isReachV13Stage1Encounter, REACH_V13_STAGE1_INFO, reachV13Stage1Pose,
  type ReachV13Stage1Encounter } from './ReachV13Stage1';
import { isReachV13Stage2Encounter, REACH_V13_STAGE2_INFO, reachV13Stage2Pose,
  type ReachV13Stage2Encounter } from './ReachV13Stage2';
import { isReachV13Stage3Encounter, REACH_V13_STAGE3_INFO, reachV13Stage3Pose,
  type ReachV13Stage3Encounter } from './ReachV13Stage3';
import { isReachV13Stage4Encounter, REACH_V13_STAGE4_INFO, reachV13Stage4Axes, reachV13Stage4Pose,
  type ReachV13Stage4Encounter } from './ReachV13Stage4';
import { isReachV14Stage1Encounter, REACH_V14_STAGE1_INFO, reachV14Stage1Pose,
  type ReachV14Stage1Encounter } from './ReachV14Stage1';
import { isReachV14Stage2Encounter, REACH_V14_STAGE2_INFO, reachV14Stage2Pose,
  type ReachV14Stage2Encounter } from './ReachV14Stage2';
import { isReachV14Stage3Encounter, REACH_V14_STAGE3_INFO, reachV14Stage3Pose,
  type ReachV14Stage3Encounter } from './ReachV14Stage3';
import { isReachV14Stage4Encounter, REACH_V14_STAGE4_INFO, reachV14Stage4Pose,
  type ReachV14Stage4Encounter } from './ReachV14Stage4';

import { isReachV15Stage3Encounter, REACH_V15_STAGE3_INFO, reachV15Stage3Pose, type ReachV15Stage3Encounter } from './ReachV15Stage3';
import { isReachV15Stage4Encounter, REACH_V15_STAGE4_INFO, reachV15Stage4Pose, type ReachV15Stage4Encounter } from './ReachV15Stage4';

import { isReachV15Encounter } from './ReachV15Preview';
import { ORC1_ENCOUNTER, ORC1_INFO, reachOrc1Pose } from './ReachV15Orc1';
import { isReachV15BatchEncounter, REACH_V15_BATCH_INFO, reachV15BatchPose, type ReachV15BatchEncounter } from './ReachV15Stage1Batch';
import { isReachV15Stage2Encounter, REACH_V15_STAGE2_INFO, reachV15Stage2Pose, type ReachV15Stage2Encounter } from './ReachV15Stage2';

import { REACH_WHIRLPOOL_INFO, reachWhirlpoolPose } from './ReachLegacyMaintenance';
import { isReachV17Encounter, REACH_V17_INFO, reachV17Pose, type ReachV17Encounter } from './ReachV17';
import { isReachV17Body, isReachV17Stage3Encounter, reachV17Stage3Axes } from './ReachV17Stage3';
import { isReachV17Stage4Encounter, reachV17Stage4Axes } from './ReachV17Stage4';
import { isReachV18Batch1Encounter, reachV18Batch1Axes } from './ReachV18Batch1';
import { bootesReachPoseFromChoreography } from './survey/BootesVoidChoreography';
import { comaReachPoseFromChoreography } from './survey/ComaClusterChoreography';
import { isReachV18Batch2Encounter } from './ReachV18Batch2';
import { isReachV16Encounter, REACH_V16_INFO, reachV16Pose, type ReachV16Encounter } from './ReachV16Stage1';

import { isReachV16Stage4Encounter, REACH_V16_STAGE4_INFO, reachV16Stage4Pose, type ReachV16Stage4Encounter } from './ReachV16Stage4';
import { isReachV16Stage3Encounter, REACH_V16_STAGE3_INFO, reachV16Stage3Pose, type ReachV16Stage3Encounter } from './ReachV16Stage3';
import { isReachV16Stage2Encounter, REACH_V16_STAGE2_INFO, reachV16Stage2Pose, reachMilkyWayAxes, type ReachV16Stage2Encounter } from './ReachV16Stage2';

export type ReachDeveloperEncounter = ReachV17Encounter | ReachV16Stage4Encounter | ReachV16Stage3Encounter | ReachV16Stage2Encounter | ReachV16Encounter | typeof ORC1_ENCOUNTER | ReachV15BatchEncounter | ReachV15Stage2Encounter | ReachV15Stage4Encounter | ReachV15Stage3Encounter | ReachV14Stage4Encounter | ReachV14Stage3Encounter | ReachV14Stage2Encounter | ReachV14Stage1Encounter | ReachV13Stage4Encounter | ReachV13Stage3Encounter | ReachV13Stage2Encounter | ReachV13Stage1Encounter | ReachV12Stage4Encounter | ReachV12Stage3Encounter | ReachV12Stage2Encounter | ReachV12Encounter
  | 'whirlpool-companion' | ReachStage3Encounter | ReachStage2Encounter | 'm82-wind' | 'sn1987a-shock' | 'markarian-chain' | 'v838-echo'
  | 'coma-inside-crowd';

export const REACH_STAGE1_LANDMARKS: readonly LandmarkDef[] = [
  {
    id: 'l-v838-echo', name: 'V838 Monocerotis', kind: 'nebula', galaxy: null,
    ra: 106.027, dec: -3.850, distancePc: 6130, radiusPc: 0.94,
    absMag: 65, color: [0, 0, 0],
    summary: 'A light echo from an eruptive star.',
    description: 'A pulse of light sweeps through pre-existing dust. This time-compressed view uses original, illustrative geometry.',
    facts: { 'Distance': 'About 20,000 light-years', 'Encounter': 'Illumination through dust' },
  },
  {
    id: 'l-markarian-chain', name: "Markarian's Chain", kind: 'cluster', galaxy: null,
    ra: 186.85, dec: 13.20, distancePc: 16_200_000, radiusPc: 290_000,
    absMag: 65, color: [0, 0, 0],
    summary: 'A chain of galaxies seen toward Virgo.',
    description: 'A lateral camera move shows a selected field in depth. Sizes, spacing and depth are adjusted for visibility.',
    facts: { 'Distance': 'About 53 million light-years', 'Encounter': 'Illustrative galaxy parallax' },
  },
];

export const REACH_DEVELOPER_INFO: Record<ReachDeveloperEncounter, {
  kind: string; name: string; distance: string; description: string; calibratedDescription?: string;
}> = {
  ...REACH_STAGE2_INFO,
  ...REACH_STAGE3_INFO,
  ...REACH_V12_STAGE1_INFO,
  ...REACH_V12_STAGE2_INFO,
  ...REACH_V12_STAGE3_INFO,
  ...REACH_V12_STAGE4_INFO,
  ...REACH_V13_STAGE1_INFO,
  ...REACH_V13_STAGE2_INFO,
  ...REACH_V13_STAGE3_INFO,
  ...REACH_V13_STAGE4_INFO,
  ...REACH_V14_STAGE1_INFO,
  ...REACH_V14_STAGE2_INFO,
  ...REACH_V14_STAGE3_INFO,
  ...REACH_V14_STAGE4_INFO,
  [ORC1_ENCOUNTER]: ORC1_INFO,
  ...REACH_V16_INFO,
  ...REACH_V16_STAGE2_INFO,
  ...REACH_V16_STAGE3_INFO,
  ...REACH_V16_STAGE4_INFO,
  ...REACH_V17_INFO,
  'whirlpool-companion': REACH_WHIRLPOOL_INFO,
  ...REACH_V15_BATCH_INFO,
  ...REACH_V15_STAGE2_INFO,
  ...REACH_V15_STAGE3_INFO,
  ...REACH_V15_STAGE4_INFO,
  'm82-wind': { kind: 'Starburst galaxy', name: 'M82 Galactic Wind', distance: 'About 12 million light-years',
    description: 'A bipolar outflow rises from the star-forming disc. The filament density, color and scale are illustrative.' },
  'sn1987a-shock': { kind: 'Supernova remnant', name: 'SN 1987A Shock Illumination', distance: 'About 168,000 light-years',
    description: 'Hot spots brighten where the shock meets the equatorial ring. This time-compressed model illustrates illumination across decades.' },
  'markarian-chain': { kind: 'Galaxy field', name: "Markarian's Chain", distance: 'About 53 million light-years',
    description: 'A lateral camera move separates the near and far galaxies. The model adjusts member scale, spacing and depth for visibility.' },
  'v838-echo': { kind: 'Stellar light echo', name: 'V838 Monocerotis', distance: 'About 20,000 light-years',
    description: 'As light from the outburst reaches different parts of the dust, the illuminated pattern moves. This model compresses the time between observations.' },
  'coma-inside-crowd': { kind: 'Galaxy cluster', name: 'Coma Cluster — Inside the Crowd', distance: 'About 325 million light-years',
    description: 'Cross from the outer field into a crowd of elliptical galaxies. Accepted Stage 05B-3B presentation; DESI-only population when integration flag ships.' },
};

export const REACH_STAGE1_STOPS: readonly ReachStop[] = [
  { id: 'l-v838-echo', label: 'V838 Monocerotis Light Echo', profile: 'landmark',
    ref: { kind: 'landmark', landmarkId: 'l-v838-echo' }, developerEncounter: 'v838-echo' },
  { id: 'l-sn1987a', label: 'SN 1987A Shock Illumination', profile: 'landmark',
    ref: { kind: 'landmark', landmarkId: 'l-sn1987a' }, developerEncounter: 'sn1987a-shock' },
  { id: 'galaxy:g20', label: 'M82 Galactic Wind', profile: 'galaxy',
    ref: { kind: 'galaxy', galaxyId: 'g20' }, developerEncounter: 'm82-wind' },
  { id: 'l-markarian-chain', label: "Markarian's Chain", profile: 'landmark',
    ref: { kind: 'landmark', landmarkId: 'l-markarian-chain' }, developerEncounter: 'markarian-chain' },
];

export function reachEncounterEase(value: number): number {
  const t = Math.min(1, Math.max(0, value));
  return t * t * (3 - 2 * t);
}

/** Author all poses in the same right/up/depth frame used by the point layers. */
export function reachDeveloperPose(encounter: ReachDeveloperEncounter, center: Vector3,
  radius: number, verticalFovRad: number, progress: number, inbound: boolean, pole?: Vector3,
  options?: { choreographySeconds?: number }): { offset: Vector3; up: Vector3; aim?: Vector3; orientation: Matrix4 } {
  if (encounter === 'coma-inside-crowd' && options?.choreographySeconds !== undefined)
    return comaReachPoseFromChoreography(center, radius, options.choreographySeconds);
  if (encounter === 'bootes-void' && options?.choreographySeconds !== undefined)
    return bootesReachPoseFromChoreography(center, radius, options.choreographySeconds);
  if (isReachV14Stage3Encounter(encounter))
    return reachV14Stage3Pose(encounter, center, radius, verticalFovRad, progress, inbound);
  if (encounter === ORC1_ENCOUNTER)
    return reachOrc1Pose(center, radius, verticalFovRad, progress, inbound);
  if (encounter === 'whirlpool-companion') return reachWhirlpoolPose(center,radius,verticalFovRad,progress,inbound);
  if (isReachV17Encounter(encounter) && !isReachV18Batch2Encounter(encounter))
    return reachV17Pose(encounter, center, radius, verticalFovRad, progress, inbound);
  if (isReachV16Stage4Encounter(encounter))
    return reachV16Stage4Pose(encounter, center, radius, verticalFovRad, progress, inbound);
  if (isReachV16Stage3Encounter(encounter))
    return reachV16Stage3Pose(encounter, center, radius, verticalFovRad, progress, inbound);
  if (isReachV16Stage2Encounter(encounter))
    return reachV16Stage2Pose(encounter, center, radius, verticalFovRad, progress, inbound);
  if (isReachV16Encounter(encounter))
    return reachV16Pose(encounter, center, radius, verticalFovRad, progress, inbound);
  if (isReachV15BatchEncounter(encounter))
    return reachV15BatchPose(encounter, center, radius, verticalFovRad, progress, inbound);
  if (isReachV15Stage2Encounter(encounter))
    return reachV15Stage2Pose(encounter, center, radius, verticalFovRad, progress, inbound);
  if (isReachV15Stage4Encounter(encounter))
    return reachV15Stage4Pose(encounter, center, radius, verticalFovRad, progress, inbound);
  if (isReachV15Stage3Encounter(encounter))
    return reachV15Stage3Pose(encounter, center, radius, verticalFovRad, progress, inbound);
  if (isReachV14Stage4Encounter(encounter))
    return reachV14Stage4Pose(encounter, center, radius, verticalFovRad, progress, inbound);
  if (isReachV14Stage2Encounter(encounter))
    return reachV14Stage2Pose(encounter, center, radius, verticalFovRad, progress, inbound);
  if (isReachV14Stage1Encounter(encounter))
    return reachV14Stage1Pose(encounter, center, radius, verticalFovRad, progress, inbound);
  if (isReachV13Stage4Encounter(encounter))
    return reachV13Stage4Pose(encounter, center, radius, verticalFovRad, progress, inbound);
  if (isReachV13Stage3Encounter(encounter))
    return reachV13Stage3Pose(encounter, center, radius, verticalFovRad, progress, inbound);
  if (isReachV13Stage2Encounter(encounter))
    return reachV13Stage2Pose(encounter, center, radius, verticalFovRad, progress, inbound);
  if (isReachV13Stage1Encounter(encounter))
    return reachV13Stage1Pose(encounter, center, radius, verticalFovRad, progress, inbound);
  if (isReachV12Stage4Encounter(encounter))
    return reachV12Stage4Pose(encounter, center, radius, verticalFovRad, progress, inbound);
  if (isReachV12Stage3Encounter(encounter))
    return reachV12Stage3Pose(encounter, center, radius, verticalFovRad, progress, inbound);
  if (isReachV12Stage2Encounter(encounter))
    return reachV12Stage2Pose(encounter, center, radius, verticalFovRad, progress, inbound);
  if (isReachV12Encounter(encounter))
    return reachV12Pose(encounter, center, radius, verticalFovRad, progress, inbound);
  if (encounter === 'sagittarius-stream' || encounter === 'ngc4650a-polar-ring')
    return reachStage2Pose(encounter, center, radius, verticalFovRad, progress, inbound);
  if (isReachStage3Encounter(encounter))
    return reachStage3Pose(encounter, center, radius, verticalFovRad, progress, inbound);
  const { direction, up, right } = reachDeveloperAxes(encounter, center, pole);
  const travel = reachEncounterEase(progress);
  const lateral = encounter === 'markarian-chain'
    ? (inbound ? 1 : -1) * 0.88 * (1 - 2 * travel)
    : encounter === 'm82-wind' ? 0.27 * travel : 0;
  const rise = encounter === 'm82-wind' ? 0.27 * travel : 0;
  const size = encounter === 'markarian-chain' ? 1.08
    : encounter === 'm82-wind' ? 1.70 : encounter === 'v838-echo' ? 1.54 : 1.42;
  const distance = radius * size / Math.tan(verticalFovRad / 2);
  const offset = direction.clone().multiplyScalar(distance)
    .addScaledVector(right, lateral * radius).addScaledVector(up, rise * radius);
  const headroom = encounter === 'markarian-chain' ? 0
    : 0.27 * reachEncounterEase(progress / 0.20);
  const aim = up.clone().multiplyScalar(radius * (headroom + rise * 0.38));
  return {
    offset, up, aim,
    orientation: new Matrix4().lookAt(offset, aim, up),
  };
}

export function reachDeveloperAxes(encounter: ReachDeveloperEncounter, center: Vector3, pole?: Vector3) {
  if (encounter === 'milky-way-exterior') return reachMilkyWayAxes();
  if (encounter === 'zigzag') {
    const { direction, up } = reachImageAxes(center, true);
    return { direction, up, right: new Vector3().crossVectors(up, direction).normalize() };
  }
  if (encounter === 'whirlpool-companion') return reachV12Axes(center);
  // Stage 3 and 4 geometry is authored in the camera's rolled frame. Earlier V17 stages are authored in plain west and north.
  if (isReachV17Stage3Encounter(encounter) && !isReachV17Body(encounter)) return reachV17Stage3Axes(encounter, center);
  if (isReachV17Stage4Encounter(encounter)) return reachV17Stage4Axes(encounter, center);
  if (isReachV18Batch1Encounter(encounter)) return reachV18Batch1Axes(center);
  if (isReachV16Stage4Encounter(encounter) || isReachV16Stage3Encounter(encounter) || isReachV16Stage2Encounter(encounter) || isReachV16Encounter(encounter) || isReachV15Encounter(encounter) || isReachV14Stage1Encounter(encounter) || isReachV14Stage2Encounter(encounter)
    || isReachV14Stage3Encounter(encounter) || isReachV14Stage4Encounter(encounter))
    return reachV12Axes(center);
  if (isReachV13Stage4Encounter(encounter)) return reachV13Stage4Axes(encounter, center);
  if (isReachV13Stage3Encounter(encounter) || isReachV13Stage2Encounter(encounter) || isReachV13Stage1Encounter(encounter) || isReachV12Encounter(encounter) || isReachV12Stage2Encounter(encounter)
    || isReachV12Stage3Encounter(encounter) || isReachV12Stage4Encounter(encounter))
    return reachV12Axes(center);
  if (encounter === 'sagittarius-stream' || encounter === 'ngc4650a-polar-ring')
    return reachStage2Axes(encounter, center);
  if (isReachStage3Encounter(encounter)) return reachStage3Axes(encounter, center);
  const { direction, up } = reachImageAxes(center);
  if (pole) {
    if (encounter === 'm82-wind') direction.applyAxisAngle(pole, 0.39);
    direction.addScaledVector(pole, 0.11 - direction.dot(pole)).normalize();
    up.copy(pole).addScaledVector(direction, -pole.dot(direction)).normalize();
  }
  return { direction, up, right: new Vector3().crossVectors(up, direction).normalize() };
}
