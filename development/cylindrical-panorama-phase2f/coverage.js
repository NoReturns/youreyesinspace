import { DESKTOP, DISPLAYS, SHIFT, CYLINDER_SOURCE_FOV_DEG,
  CYLINDER_HALF_SECTOR_DEG, sectors, deg } from '../cylindrical-panorama-phase1/geometry.js';

export function coverage(focal = 2316) {
  const centers = sectors(focal);
  return DISPLAYS.map(display => {
    // Cylindrical horizontal coordinate is angle, not atan of rectilinear x.
    const angle = x => (x - DESKTOP.width / 2 - SHIFT) / focal;
    const elevation = y => Math.atan((DESKTOP.height / 2 - y) / focal);
    const left = angle(display.x), right = angle(display.x + display.width);
    const used = centers.filter((center, i) => {
      const from = i ? (centers[i - 1] + center) / 2 : -Infinity;
      const to = i + 1 < centers.length ? (centers[i + 1] + center) / 2 : Infinity;
      return to >= left - 1e-8 && from <= right + 1e-8;
    });
    const maxOffset = Math.max(...[left,right,...centers.slice(0,-1).map((c,i)=>(c+centers[i+1])/2)
      .filter(v=>v>=left&&v<=right)].map(a=>Math.min(...used.map(c=>Math.abs(a-c)))));
    const maxElevation = Math.max(Math.abs(elevation(display.y)),
      Math.abs(elevation(display.y + display.height)));
    const sourceVerticalLimit = Math.atan(Math.cos(maxOffset) *
      Math.tan(CYLINDER_SOURCE_FOV_DEG * Math.PI / 360));
    return { id:display.id,rect:display,
      angleDeg:[+deg(left).toFixed(3),+deg(right).toFixed(3)],
      elevationDeg:[+deg(elevation(display.y + display.height)).toFixed(3),
        +deg(elevation(display.y)).toFixed(3)],
      sectorCentersDeg:used.map(c=>+deg(c).toFixed(3)),
      sourceHorizontalFovDeg:2*CYLINDER_HALF_SECTOR_DEG,
      worstNearestOffsetDeg:+deg(maxOffset).toFixed(3),
      sourceVerticalLimitAtWorstOffsetDeg:+deg(sourceVerticalLimit).toFixed(3),
      verticalMarginDeg:+deg(sourceVerticalLimit-maxElevation).toFixed(3),
      cubeFallbackRequiredForDeflectedRays:true};
  });
}
