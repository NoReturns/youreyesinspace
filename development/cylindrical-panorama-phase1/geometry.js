export const DESKTOP = Object.freeze({ width: 8320, height: 2160 });
export const DISPLAYS = Object.freeze([
  Object.freeze({ id: 'left', label: 'Left 4K', x: 0, y: 0, width: 3840, height: 2160, dpr: 1.5 }),
  Object.freeze({ id: 'primary', label: 'Primary 1440p', x: 3840, y: 720, width: 2560, height: 1440, dpr: 1 }),
  Object.freeze({ id: 'right', label: 'Right 1080p', x: 6400, y: 1080, width: 1920, height: 1080, dpr: 1 }),
]);
export const SHIFT = 1216;
export const RECT_FOV_DEG = 50;
export const RECT_FOCAL = (DESKTOP.height / 2) / Math.tan(RECT_FOV_DEG * Math.PI / 360);
export const CYLINDER_HALF_SECTOR_DEG = 35;
export const CYLINDER_SECTOR_STEP_DEG = 50;
export const CYLINDER_SOURCE_FOV_DEG = 60;
export const MAX_SECTORS = 8;

export const rad = deg => deg * Math.PI / 180;
export const deg = radians => radians * 180 / Math.PI;
export const centerX = () => DESKTOP.width / 2 + SHIFT;
export const direction = (theta, phi = 0) => [
  Math.sin(theta) * Math.cos(phi),
  Math.sin(phi),
  -Math.cos(theta) * Math.cos(phi),
];
export const rectPoint = (theta, phi = 0) => ({
  x: centerX() + RECT_FOCAL * Math.tan(theta),
  y: DESKTOP.height / 2 - RECT_FOCAL * Math.tan(phi) / Math.cos(theta),
});
export const cylinderPoint = (theta, phi = 0, focal = RECT_FOCAL) => ({
  x: centerX() + focal * theta,
  y: DESKTOP.height / 2 - focal * Math.tan(phi),
});
export const expectedRectRatio = (theta, phi = 0) => {
  // Axis-aligned silhouette width/height. The principal stretch ratio is
  // sqrt(1 + tan(theta)^2 + (tan(phi)/cos(theta))^2), which differs when tilted.
  const c = Math.cos(theta);
  const xScale = 1 / (c * c * Math.cos(phi));
  const yFromTheta = Math.tan(phi) * Math.tan(theta) / (c * Math.cos(phi));
  const yFromPhi = 1 / (Math.cos(phi) ** 2 * c);
  const yScale = Math.hypot(yFromTheta, yFromPhi);
  return Math.max(xScale, yScale) / Math.min(xScale, yScale);
};
export const expectedCylinderRatio = phi => 1 / Math.cos(phi);

// Centers cover the entire requested azimuth range, including rearward rays.
// The 20-degree angular overlap is selected deterministically by closest center.
export function sectors(focal) {
  const first = (0 - centerX()) / focal;
  const last = (DESKTOP.width - centerX()) / focal;
  const half = rad(CYLINDER_HALF_SECTOR_DEG);
  const step = rad(CYLINDER_SECTOR_STEP_DEG);
  const centers = [];
  for (let c = first + rad(25); ; c += step) {
    centers.push(c);
    if (c + half >= last) break;
  }
  if (centers.length > MAX_SECTORS) throw new Error('Angular scale needs more than eight sectors');
  return centers;
}

export const REFERENCES = Object.freeze([
  { id: 'outer', label: 'Left outer', theta: rad(-64), phi: 0, color: 0xff2020 },
  { id: 'left', label: 'Left centre', theta: rad(-56), phi: 0, color: 0x20ff20 },
  { id: 'inner', label: 'Left inner', theta: rad(-34), phi: 0, color: 0x2020ff },
  { id: 'primary', label: 'Primary centre', theta: rad(-6), phi: rad(-9), color: 0xffff20 },
  { id: 'right', label: 'Right centre', theta: rad(41), phi: rad(-13), color: 0xff20ff },
  { id: 'elevated', label: 'Elevated left', theta: rad(-48), phi: rad(20), color: 0x20ffff },
]);

export function nearestSectors(angle, centers) {
  return centers.map((center, index) => ({ center, index, distance: Math.abs(angle - center) }))
    .sort((a, b) => a.distance - b.distance || a.index - b.index);
}
