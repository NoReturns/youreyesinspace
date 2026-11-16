import { Vector3 } from 'three';
import type { CelestialBody } from '../core/CelestialBody';

/** Frame the existing disc at an authored viewing angle; never change its physical parameters. */
export function reachBlackHoleVantage(body: CelestialBody, incoming: Vector3,
  presentation: { observationDistanceRadii: number; inclinationDeg: number }): {
    distanceKm: number; direction: Vector3; up: Vector3;
  } {
  const a = body.data.appearance;
  const { observationDistanceRadii: distance, inclinationDeg } = presentation;
  if (a.kind !== 'blackhole' || !Number.isFinite(distance) || distance <= a.disk.outer * 1.8
    || !Number.isFinite(inclinationDeg) || inclinationDeg <= 0 || inclinationDeg >= 85)
    throw new Error(`Invalid black-hole presentation: ${body.id}`);
  const up = body.pole.clone().normalize();
  const side = incoming.clone().addScaledVector(up, -incoming.dot(up));
  if (side.lengthSq() < 1e-10) side.crossVectors(up, Math.abs(up.y) < 0.9 ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0));
  side.normalize();
  const angle = inclinationDeg * Math.PI / 180;
  return { distanceKm: body.radius * distance,
    direction: side.multiplyScalar(Math.sin(angle)).addScaledVector(up, Math.cos(angle)).normalize(), up };
}
