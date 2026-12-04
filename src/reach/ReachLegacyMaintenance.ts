import { Matrix4, Vector3 } from 'three';
import type { CelestialBody } from '../core/CelestialBody';
import { milkyWayBasis } from '../galaxy/frames';
import type { GalaxyModel } from '../galaxy/GalaxyModel';
import type { Rng } from '../gen/SystemGenerator';
import { PARSEC_KM } from '../core/constants';
import { raDecToScene } from '../math/frames';
import { reachV12Axes } from './ReachV12Stage1';

export const REACH_MAINTENANCE_IDS = ['lmcx1','lmcx3','galaxy:g23','galaxy:g24','galaxy:g48','star:l17'] as const;
export const REACH_MAINTENANCE_IDS_SET: ReadonlySet<string> = new Set(REACH_MAINTENANCE_IDS);

export const REACH_MAINTENANCE_CARDS: Readonly<Record<string, string>> = {
  lmcx1: 'A hot O-type donor feeds the stellar-mass black hole by its wind. The camera looks past the accretion flow toward the donor behind it.',
  lmcx3: 'A hot B-type donor feeds the stellar-mass black hole through Roche-lobe overflow. The accretion flow is in the foreground, with the Milky Way seen from the Large Magellanic Cloud.',
  'galaxy:g23': 'The Whirlpool has two prominent spiral arms. The compact, warmer NGC 5195 lies beyond its northern arm in projection. The companion depth is illustrative.',
  'galaxy:g24': 'An extended stellar halo surrounds the warm bulge. The inclined disc carries a dark dust lane that absorbs starlight on its far side.',
  'galaxy:g48': 'The narrow stellar disc is seen nearly edge-on. Its dark central dust lane absorbs light in front of the bulge and midplane.',
  'star:l17': 'Historical photosphere schematic based on the cool M7.5 I spectrum. The obscuring asymmetric dust seen in 2020 near-infrared interferometry is outside this portrait. Recent spectra allow competing evolutionary interpretations.',
};

/** Centre the accretion source and register the exterior backdrop in the same scene. */
export function reachLmcClosePose(body: CelestialBody, donor: CelestialBody, milkyWay: Vector3, fov: number, progress = 0) {
  const x1 = body.id === 'lmcx1';
  const direction = body.position.clone().sub(x1 ? donor.position : milkyWay).normalize();
  const pole = x1 ? body.pole : new Vector3().setFromMatrix3Column(milkyWayBasis(), 1);
  const up = pole.clone().addScaledVector(direction, -pole.dot(direction)).normalize();
  const right = new Vector3().crossVectors(up, direction).normalize();
  if (x1) direction.addScaledVector(right, -.24).addScaledVector(up, .08);
  else direction.addScaledVector(right, -.08).addScaledVector(up, -.13);
  direction.normalize();
  up.addScaledVector(direction, -up.dot(direction)).normalize();

  // Ease the change in viewpoint in and out of the hold, while keeping
  // the aim registered on the foreground source.
  const t = Math.max(0,Math.min(1,progress));
  const eased = t*t*(3-2*t);
  direction.applyAxisAngle(up,(x1 ? .115 : -.095)*eased);
  const dolly = 1 - .16 * Math.sin(Math.PI*t)**2;
  const distance = body.radius * (x1 ? 82 : 205) * Math.tan(Math.PI/4) / Math.tan(fov/2) * dolly;
  const offset = direction.multiplyScalar(distance);
  const aim = reachLmcCruiseAim(distance, up);
  return { offset, aim, up, orientation: new Matrix4().lookAt(offset, aim, up) };
}

/** The primary display occupies the lower part of the shared panorama. */
export function reachLmcCruiseAim(distance: number, up: Vector3): Vector3 {
  return up.clone().multiplyScalar(.155 * distance);
}

export const REACH_WHIRLPOOL_INFO = {
  name: 'Whirlpool Galaxy (M51)',
  kind: 'Interacting galaxies | Optical reconstruction',
  distance: 'About 28 million light-years',
  description: REACH_MAINTENANCE_CARDS['galaxy:g23'],
};

export function reachWhirlpoolPose(center: Vector3, radius: number, fov: number, progress: number, inbound: boolean) {
  const { direction, right, up } = reachV12Axes(center);
  const distance = (6.25 - .72 * Math.sin(Math.PI * progress)) * radius * Math.tan(25*Math.PI/180)/Math.tan(fov*.5);
  const offset = direction.multiplyScalar(distance).addScaledVector(right,(inbound ? -1 : 1)*.24*Math.sin(Math.PI*progress)*radius);
  const aim = up.clone().multiplyScalar(.62 * radius);
  return { offset, aim, up, orientation: new Matrix4().lookAt(offset,aim,up) };
}

/** In optical projection the eastern offset is small compared with the
 * northward offset of NGC 5195. Its negative local z puts it behind M51.
 * The foreground arm masks its southern boundary in the reconstruction. */
export function reachWhirlpoolCompanion(add: (x:number,y:number,z:number,size:number,gain:number,
  r:number,g:number,b:number,channel:number)=>void, rng: Rng, model?: GalaxyModel): void {
  if (!model) return;
  const { right,up,direction } = reachV12Axes(model.center);
  const companion = raDecToScene(202.499,47.2661).multiplyScalar(model.center.length()).sub(model.center);
  const eastWest = companion.dot(right)/model.radius;
  const north = companion.dot(up)/model.radius;
  const z = -.23 + companion.dot(direction)/model.radius;
  for(let i=0;i<3800;i++){
    const radial = Math.sqrt(-2*Math.log(Math.max(.001,rng.next())));
    const angle = rng.range(0,2*Math.PI);
    const core = i < 620;
    const x = radial*Math.cos(angle)*(core?.044:.139);
    const y = radial*Math.sin(angle)*(core?.035:.130);
    const sx = eastWest+.96*x+.28*y;
    const sy = north-.28*x+.96*y;
    const dust = sy < north-.095 && sx > eastWest-.18 ? .24 : 1;
    add(sx,sy,z+rng.range(-.085,.085),rng.range(.016,.041),
      rng.range(.035,core?.27:.15)*dust,.98,core?.81:.67,core?.63:.47,-1);
  }
}

/** The Earth-facing catalogue sightline is about six degrees above the disc. */
export function reachSombreroVantage(model: Pick<GalaxyModel,'center'|'radius'|'basis'>, fov: number) {
  const direction = model.center.clone().normalize().negate();
  const up = new Vector3().setFromMatrix3Column(model.basis,1).normalize();
  if (up.dot(direction)<0) up.negate();
  up.addScaledVector(direction,-up.dot(direction)).normalize();
  const distanceKm = model.radius * PARSEC_KM * 2.14 / Math.tan(fov/2);
  const aim = up.clone().multiplyScalar(.12 * model.radius * PARSEC_KM);
  return { direction,distanceKm,up,aim };
}
