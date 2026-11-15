// Named static states for disposable native WebView2 visual comparisons.
// All distances called "radii" below are multiples of the synthetic
// black-hole body's radius, which is 1 in the A1/Phase 2G fixture.
export const NATIVE_FIXTURE_REVISION = 1;
export const NATIVE_FIXTURES = Object.freeze({
  'sphere-left': { yaw: 0, roll: 0, referenceAngle: -56 },
  'sphere-seam': { yaw: 0, roll: 0, referenceAngle: -38 },
  'earth-seam': { yaw: 0, roll: 0 },
  'saturn-sector': { yaw: 0, roll: 0 },
  'galaxy-sector': { yaw: 23, roll: 0 },
  'hole-240-left': { yaw: 0, roll: 0, holeAngle: -38, holeDistanceRadii: 240 },
  'hole-26-left': { yaw: 0, roll: 0, holeAngle: -38, holeDistanceRadii: 26 },
  'hole-26-away': { yaw: -7, roll: 0, holeAngle: -38, holeDistanceRadii: 26 },
  'hole-primary-right': { yaw: 0, roll: 0, holeAngle: 25.33, holeDistanceRadii: 240 },
  'hole-26-primary-right': { yaw: 0, roll: 0, holeAngle: 25.33, holeDistanceRadii: 26 },
  'hole-26-sector': { yaw: 0, roll: 0, holeAngle: -33, holeDistanceRadii: 26 },
  'galaxy-left-seam': { yaw: -78, roll: 0 },
  'roll-15': { yaw: 0, roll: 15, holeAngle: -38, holeDistanceRadii: 26 },
  'rearward': { yaw: 160, roll: 0, referenceAngle: -56 },
});
