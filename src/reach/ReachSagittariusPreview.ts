import { Matrix4, Vector3 } from 'three';
import type { CameraController } from '../camera/CameraController';
import type { CelestialBody } from '../core/CelestialBody';
import { SAGITTARIUS_SEQUENCE_R1, type SagittariusSequenceDefinition } from './ReachRecipeRevisions';

// Segment constants come from the executable recipe revision (ReachRecipeRevisions.ts); a restored
// sequence uses its saved revision's constants, never newer ones.
const _matrix = new Matrix4();

function ease(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

/** Reversible observation path shared by the standalone preview and the voyage. */
export class ReachSagittariusPreview {
  readonly duration: number;
  elapsed = 0;
  readonly body: CelestialBody;
  private readonly pole: Vector3;
  private readonly axis: Vector3;
  private readonly side: Vector3;
  private readonly shots: SagittariusSequenceDefinition['shots'];
  private readonly hold: number;
  private readonly leg: number;
  private readonly segments: number;

  constructor(body: CelestialBody, private readonly camera: CameraController,
    sequence: SagittariusSequenceDefinition = SAGITTARIUS_SEQUENCE_R1) {
    this.shots = sequence.shots;
    this.hold = sequence.holdSeconds;
    this.leg = sequence.holdSeconds + sequence.moveSeconds;
    this.segments = (sequence.shots.length - 1) * 2;
    this.duration = this.segments * this.leg;
    this.body = body;
    this.pole = body.pole.clone().normalize();
    this.axis = new Vector3(0, 1, 0).addScaledVector(this.pole, -this.pole.y);
    if (this.axis.lengthSq() < 0.01)
      this.axis.set(1, 0, 0).addScaledVector(this.pole, -this.pole.x);
    this.axis.normalize();
    this.side = new Vector3().crossVectors(this.pole, this.axis).normalize();
  }

  get entryOffset(): Vector3 { return this.offset(this.shots[0]); }
  get up(): Vector3 { return this.pole; }

  start(elapsed = 0): void {
    this.elapsed = elapsed;
    this.camera.placeAt(this.body, this.entryOffset);
    this.camera.autoOrbit = 0;
    this.pose();
  }

  get shot(): string {
    const SHOTS = this.shots, SEGMENTS = this.segments;
    const leg = Math.min(SEGMENTS - 1, Math.floor((this.elapsed % this.duration) / this.leg));
    return SHOTS[leg < SHOTS.length - 1 ? leg : SEGMENTS - leg]!.name;
  }

  update(dt: number): void {
    this.elapsed += Math.max(0, dt);
    this.pose();
  }

  private offset(shot: { radius: number; latitude: number; azimuth: number }): Vector3 {
    const lat = shot.latitude * Math.PI / 180;
    const az = shot.azimuth * Math.PI / 180;
    return this.axis.clone().multiplyScalar(Math.cos(lat) * Math.cos(az))
      .addScaledVector(this.side, Math.cos(lat) * Math.sin(az))
      .addScaledVector(this.pole, Math.sin(lat))
      .multiplyScalar(shot.radius * this.body.radius);
  }

  private pose(): void {
    const SHOTS = this.shots, SEGMENTS = this.segments, LEG_S = this.leg, HOLD_S = this.hold, MOVE_S = LEG_S - HOLD_S;
    const phase = (this.elapsed % this.duration) / LEG_S;
    const leg = Math.min(SEGMENTS - 1, Math.floor(phase));
    const forward = leg < SHOTS.length - 1;
    const from = SHOTS[forward ? leg : SEGMENTS - leg]!;
    const to = SHOTS[forward ? leg + 1 : SEGMENTS - leg - 1]!;
    const t = ease(Math.max(0, (phase - leg) * LEG_S - HOLD_S) / MOVE_S);
    const shot = {
      radius: Math.exp(Math.log(from.radius) * (1 - t) + Math.log(to.radius) * t),
      latitude: from.latitude + (to.latitude - from.latitude) * t,
      azimuth: from.azimuth + (to.azimuth - from.azimuth) * t,
    };
    this.camera.position.copy(this.body.position).add(this.offset(shot));
    this.camera.quaternion.setFromRotationMatrix(
      _matrix.lookAt(this.camera.position, this.body.position, this.pole));
  }
}
