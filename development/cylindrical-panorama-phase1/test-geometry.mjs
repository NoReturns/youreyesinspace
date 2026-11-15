import assert from 'node:assert/strict';
import {
  DESKTOP, DISPLAYS, SHIFT, RECT_FOCAL, REFERENCES, rad, deg, sectors,
  expectedRectRatio, expectedCylinderRatio, nearestSectors,
} from './geometry.js';

assert.equal(DESKTOP.width, 8320);
assert.equal(DESKTOP.height, 2160);
assert.deepEqual(DISPLAYS.map(d => [d.width, d.height, d.dpr]),
  [[3840, 2160, 1.5], [2560, 1440, 1], [1920, 1080, 1]]);
assert.deepEqual(DISPLAYS.map(d => [d.x, d.y]), [[0, 0], [3840, 720], [6400, 1080]]);
assert.equal(SHIFT, 1216);
assert.ok(Math.abs(RECT_FOCAL - 2316.067474) < 0.001);
const angles = sectors(RECT_FOCAL);
assert.equal(angles.length, 4);
assert.deepEqual(angles.map(a => Math.round(deg(a))), [-108, -58, -8, 42]);
for (let x = 0; x <= DESKTOP.width; x += 10) {
  const theta = (x - DESKTOP.width / 2 - SHIFT) / RECT_FOCAL;
  assert.ok(nearestSectors(theta, angles)[0].distance <= rad(35),
    'Every output column has a sector, including rearward rays');
}
for (const x of [3840, 6400]) {
  const theta = (x - DESKTOP.width / 2 - SHIFT) / RECT_FOCAL;
  assert.ok(nearestSectors(theta, angles).filter(s => s.distance < rad(34)).length >= 2,
    'Both physical seams fall in two-sector overlap');
  const rectTheta = Math.atan((x - DESKTOP.width / 2 - SHIFT) / RECT_FOCAL);
  assert.ok(theta > rad(-45) && theta < rad(35));
  assert.ok(rectTheta > rad(-45) && rectTheta < rad(35),
    'The moving-sphere azimuth range crosses both seams in both modes');
}
assert.ok(REFERENCES.some(ref => ref.id === 'left'));
assert.ok(Math.abs(expectedRectRatio(rad(-56)) - 1.788) < 0.01);
assert.equal(expectedCylinderRatio(0), 1);
assert.ok(Math.abs(expectedCylinderRatio(rad(20)) - 1.064) < 0.001);
assert.ok((DESKTOP.width / RECT_FOCAL) * 180 / Math.PI > 205,
  'The cylinder covers rearward rays at the same central pixel scale');
console.log('PASS physical display fixture, projection geometry, rearward coverage, and seam overlap');
