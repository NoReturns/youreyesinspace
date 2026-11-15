import { Quaternion, Vector3 } from 'three';
import { parseReachPanorama, type ReachPanoramaContract } from './ReachPanorama';

export const CYLINDER_HALF_SECTOR_RAD = 35 * Math.PI / 180;
export const CYLINDER_SECTOR_STEP_RAD = 50 * Math.PI / 180;
export const CYLINDER_SOURCE_FOV_DEG = 60;
export const CYLINDER_BLOOM_GUARD_PX = 128;
export const CYLINDER_MAX_SECTORS = 8;

export interface PhysicalRect { x: number; y: number; width: number; height: number }

export function cylinderFocal(height: number, verticalFovDeg = 50): number {
  return height / (2 * Math.tan(verticalFovDeg * Math.PI / 360));
}

export function validateCylindricalDisplay(view: ReachPanoramaContract): void {
  parseReachPanorama(view);
  const d = view.virtualDesktopBounds;
  const m = view.monitorBounds;
  if (!Number.isSafeInteger(d.width) || !Number.isSafeInteger(d.height)
    || d.width <= 0 || d.height <= 0 || m.width <= 0 || m.height <= 0
    || view.viewportOffsetX < 0 || view.viewportOffsetY < 0
    || view.viewportOffsetX + m.width > d.width
    || view.viewportOffsetY + m.height > d.height
    || !Number.isFinite(view.devicePixelRatio) || view.devicePixelRatio <= 0)
    throw new Error('Invalid cylindrical physical display contract');
}

export function sectorCenters(desktopWidth: number, focal: number, shift: number): number[] {
  const left = (-desktopWidth / 2 - shift) / focal;
  const right = (desktopWidth / 2 - shift) / focal;
  const result: number[] = [];
  for (let center = left + 25 * Math.PI / 180; result.length <= CYLINDER_MAX_SECTORS; center += CYLINDER_SECTOR_STEP_RAD) {
    result.push(center);
    if (center + CYLINDER_HALF_SECTOR_RAD >= right) return result;
  }
  throw new Error('Cylindrical angular coverage exceeds sector capacity');
}

export function displaySectorCenters(all: readonly number[], view: ReachPanoramaContract,
  focal: number, shift: number): number[] {
  const x = view.viewportOffsetX;
  const first = (x - view.totalPanoramaWidth / 2 - shift) / focal;
  const last = (x + view.viewportWidth - view.totalPanoramaWidth / 2 - shift) / focal;
  return all.filter((center, i) => {
    const a = i ? (all[i - 1] + center) / 2 : -Infinity;
    const b = i + 1 < all.length ? (center + all[i + 1]) / 2 : Infinity;
    return b >= first - 1e-8 && a <= last + 1e-8;
  });
}

export function paddedDisplayRect(view: ReachPanoramaContract, guard = CYLINDER_BLOOM_GUARD_PX): PhysicalRect {
  const x = Math.max(0, view.viewportOffsetX - guard);
  const y = Math.max(0, view.viewportOffsetY - guard);
  const right = Math.min(view.totalPanoramaWidth, view.viewportOffsetX + view.viewportWidth + guard);
  const bottom = Math.min(view.totalPanoramaHeight, view.viewportOffsetY + view.viewportHeight + guard);
  return { x, y, width: right - x, height: bottom - y };
}

/** Align all five half-resolution bloom mips to absolute physical pixels. */
export function alignedBloomRect(view: ReachPanoramaContract, guard: number): PhysicalRect {
  const padded = paddedDisplayRect(view, guard);
  const step = 32;
  const x = Math.ceil(padded.x / step) * step;
  const y = Math.ceil(padded.y / step) * step;
  const right = Math.ceil(view.totalPanoramaWidth / step) * step;
  const bottom = Math.ceil(view.totalPanoramaHeight / step) * step;
  const endX = padded.x + padded.width >= view.totalPanoramaWidth
    ? right : Math.floor((padded.x + padded.width) / step) * step;
  const endY = padded.y + padded.height >= view.totalPanoramaHeight
    ? bottom : Math.floor((padded.y + padded.height) / step) * step;
  return { x, y, width: endX - x, height: endY - y };
}

const inv = new Quaternion();
const dir = new Vector3();
export function projectCylindricalDirection(worldDirection: Vector3, pose: Quaternion,
  view: ReachPanoramaContract, shift: number, focal = cylinderFocal(view.totalPanoramaHeight)):
  { x: number; y: number; visible: boolean } {
  dir.copy(worldDirection).applyQuaternion(inv.copy(pose).invert());
  const theta = Math.atan2(dir.x, -dir.z);
  const horizontal = Math.hypot(dir.x, dir.z);
  const absoluteX = view.totalPanoramaWidth / 2 + shift + focal * theta;
  const absoluteY = view.totalPanoramaHeight / 2 - focal * dir.y / Math.max(horizontal, 1e-8);
  const x = absoluteX - view.viewportOffsetX;
  const y = absoluteY - view.viewportOffsetY;
  return { x, y, visible: horizontal > 1e-8 && x >= 0 && x < view.viewportWidth && y >= 0 && y < view.viewportHeight };
}
