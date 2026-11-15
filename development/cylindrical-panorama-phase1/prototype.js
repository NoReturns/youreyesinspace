import {
  AmbientLight, BufferGeometry, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute,
  Group, Line, LineBasicMaterial, Mesh, MeshBasicMaterial, MeshPhongMaterial,
  OrthographicCamera, PerspectiveCamera, PlaneGeometry, Points, PointsMaterial, Quaternion,
  RGBAFormat, RingGeometry, Scene, ShaderMaterial, SphereGeometry, SRGBColorSpace,
  UnsignedByteType, Vector3, WebGLRenderTarget, WebGLRenderer,
} from 'three';
import {
  DESKTOP, DISPLAYS, SHIFT, RECT_FOV_DEG, RECT_FOCAL, REFERENCES, MAX_SECTORS,
  CYLINDER_HALF_SECTOR_DEG, CYLINDER_SOURCE_FOV_DEG, rad, deg, direction,
  sectors, nearestSectors, expectedRectRatio, expectedCylinderRatio,
} from './geometry.js';

const $ = id => document.getElementById(id);
const controls = {
  mode: $('mode'), view: $('view'), scale: $('scale'), focal: $('focal'),
  yaw: $('yaw'), roll: $('roll'), diagnostics: $('diagnostics'),
  animate: $('animate'), measure: $('measure'), capture: $('capture'),
};
const canvas = $('scene');
const overlay = $('overlay');
const status = $('status');
const renderer = new WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.outputColorSpace = SRGBColorSpace;
renderer.setClearColor(0x000000);
const gl = renderer.getContext();
const timerExtension = gl.getExtension('EXT_disjoint_timer_query_webgl2');
const pendingGpuQueries = [];
const timing = { rect: [], cyl: [], gpuRect: [], gpuCyl: [], frameRect: [], frameCyl: [] };

const scene = new Scene();
scene.background = new Color(0x030813);
scene.add(new AmbientLight(0xffffff, 2));
const maskScene = new Scene();
maskScene.background = new Color(0x000000);
const seamScene = new Scene();
seamScene.background = new Color(0x000000);
const sphereGeo = new SphereGeometry(1, 48, 32);
const unitDirection = (theta, phi = 0) => new Vector3(...direction(theta, phi));
const addSphere = (parent, theta, phi, dist, radius, material) => {
  const mesh = new Mesh(sphereGeo, material);
  mesh.position.copy(unitDirection(theta, phi)).multiplyScalar(dist);
  mesh.scale.setScalar(radius);
  parent.add(mesh);
  return mesh;
};
for (const ref of REFERENCES) {
  addSphere(scene, ref.theta, ref.phi, 30, 0.65,
    new MeshBasicMaterial({ color: ref.color, toneMapped: false }));
  addSphere(maskScene, ref.theta, ref.phi, 30, 0.65,
    new MeshBasicMaterial({ color: ref.color, toneMapped: false }));
}
const big = addSphere(scene, rad(-45), rad(-7), 70, 9,
  new MeshPhongMaterial({ color: 0x417dcd, shininess: 28 }));
const largeMaskScene = new Scene();
largeMaskScene.background = new Color(0x000000);
addSphere(largeMaskScene, rad(-45), rad(-7), 70, 9,
  new MeshBasicMaterial({ color: 0xff2020, toneMapped: false }));
const atmosphere = new Mesh(sphereGeo,
  new MeshBasicMaterial({ color: 0x68b9ff, transparent: true, opacity: 0.22,
    side: DoubleSide, depthWrite: false }));
atmosphere.scale.setScalar(1.10);
big.add(atmosphere);
const ringed = addSphere(scene, rad(31), rad(-19), 75, 5,
  new MeshPhongMaterial({ color: 0xd4aa75, shininess: 15 }));
const rings = new Mesh(new RingGeometry(6.3, 10, 96),
  new MeshBasicMaterial({ color: 0xc7b78d, side: DoubleSide, transparent: true,
    opacity: 0.72, depthWrite: false }));
rings.rotation.set(rad(64), rad(15), rad(20));
ringed.add(rings);
const referenceBar = new Mesh(new CylinderGeometry(0.12, 0.12, 180, 8),
  new MeshBasicMaterial({ color: 0xffffff, toneMapped: false }));
referenceBar.rotation.z = Math.PI / 2;
referenceBar.position.set(0, -5.5, -35);
scene.add(referenceBar);
const seamBar = referenceBar.clone();
seamScene.add(seamBar);
const starPositions = [];
let seed = 27352;
const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
for (let i = 0; i < 450; i++) {
  const theta = (random() * 2 - 1) * rad(155);
  const phi = (random() * 2 - 1) * rad(38);
  starPositions.push(...unitDirection(theta, phi).multiplyScalar(350).toArray());
}
const starGeometry = new BufferGeometry();
starGeometry.setAttribute('position', new Float32BufferAttribute(starPositions, 3));
scene.add(new Points(starGeometry, new PointsMaterial({ color: 0xdce8ff, size: 2.5, sizeAttenuation: false })));
const moving = addSphere(scene, rad(-45), rad(-6), 36, 0.85,
  new MeshBasicMaterial({ color: 0xffffff, toneMapped: false }));
// A sparse line of fixed markers makes coverage beyond the forward hemisphere obvious.
const rearMarks = new Group();
for (const angle of [-125, -110, -95, 85]) {
  const mark = addSphere(rearMarks, rad(angle), rad(8), 70, 0.9,
    new MeshBasicMaterial({ color: 0x8899aa, toneMapped: false }));
  mark.userData.angle = angle;
}
scene.add(rearMarks);

const screenScene = new Scene();
const screenCamera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
const sourceTextures = Array(MAX_SECTORS).fill(null);
const warpUniforms = {
  uSources: { value: sourceTextures },
  uCenters: { value: Array(MAX_SECTORS).fill(0) },
  uCount: { value: 0 },
  uForce: { value: -1 },
  uDesktop: { value: [DESKTOP.width, DESKTOP.height] },
  uShift: { value: SHIFT },
  uFocal: { value: RECT_FOCAL },
  uScale: { value: 0.25 },
  uTanHalfH: { value: Math.tan(rad(CYLINDER_HALF_SECTOR_DEG)) },
  uTanHalfV: { value: Math.tan(rad(CYLINDER_SOURCE_FOV_DEG / 2)) },
};
const warpMaterial = new ShaderMaterial({
  uniforms: warpUniforms,
  depthTest: false,
  depthWrite: false,
  vertexShader: 'void main(){gl_Position=vec4(position,1.0);}',
  fragmentShader: `
    uniform sampler2D uSources[8];
    uniform float uCenters[8];
    uniform int uCount;
    uniform int uForce;
    uniform vec2 uDesktop;
    uniform float uShift;
    uniform float uFocal;
    uniform float uScale;
    uniform float uTanHalfH;
    uniform float uTanHalfV;
    vec4 sampleSource(int i, vec2 uv) {
      if(i==0) return texture2D(uSources[0],uv);
      if(i==1) return texture2D(uSources[1],uv);
      if(i==2) return texture2D(uSources[2],uv);
      if(i==3) return texture2D(uSources[3],uv);
      if(i==4) return texture2D(uSources[4],uv);
      if(i==5) return texture2D(uSources[5],uv);
      if(i==6) return texture2D(uSources[6],uv);
      return texture2D(uSources[7],uv);
    }
    void main() {
      vec2 p=vec2(gl_FragCoord.x/uScale,uDesktop.y-gl_FragCoord.y/uScale);
      float theta=(p.x-uDesktop.x*0.5-uShift)/uFocal;
      float vertical=(uDesktop.y*0.5-p.y)/uFocal;
      int chosen=0;
      float best=100.0;
      for(int i=0;i<8;i++) {
        if(i<uCount) {
          float d=abs(theta-uCenters[i]);
          if(d<best) { best=d; chosen=i; }
        }
      }
      if(uForce>=0) chosen=uForce;
      float delta=theta-uCenters[chosen];
      if(abs(delta)>0.6108652382) { gl_FragColor=vec4(0.8,0.0,0.0,1.0); return; }
      vec2 uv=vec2(0.5+tan(delta)/(2.0*uTanHalfH),
        0.5+vertical/(cos(delta)*2.0*uTanHalfV));
      if(any(lessThan(uv,vec2(0.0)))||any(greaterThan(uv,vec2(1.0)))) {
        gl_FragColor=vec4(0.8,0.0,0.0,1.0); return;
      }
      gl_FragColor=sampleSource(chosen,uv);
    }`,
});
screenScene.add(new Mesh(new PlaneGeometry(2, 2), warpMaterial));
let targets = [];
let centers = [];
let lastTargetKey = '';
let currentLayout = null;
const pose = new Quaternion();
const yawQuaternion = new Quaternion();
const up = new Vector3(0, 1, 0);
const forward = new Vector3(0, 0, -1);
const rectCamera = new PerspectiveCamera(RECT_FOV_DEG, DESKTOP.width / DESKTOP.height, 0.1, 1000);
const sectorCamera = new PerspectiveCamera(CYLINDER_SOURCE_FOV_DEG, 1, 0.1, 1000);
function releaseTargets() {
  for (const target of targets) target.dispose();
  targets = [];
  centers = [];
  lastTargetKey = '';
}

function layout() {
  if (controls.view.value === 'single') return {
    width: 2560, height: 1440, shift: 0,
    focal: Number(controls.focal.value) * 1440 / DESKTOP.height,
    displays: [{ id: 'single', x: 0, y: 0, width: 2560, height: 1440, dpr: 1 }],
  };
  return {
    ...DESKTOP, shift: SHIFT, focal: Number(controls.focal.value),
    displays: DISPLAYS,
  };
}
function makeCenters(cfg) {
  if (cfg.width === DESKTOP.width) return sectors(cfg.focal);
  const left = -(cfg.width / 2 + cfg.shift) / cfg.focal;
  const right = (cfg.width / 2 - cfg.shift) / cfg.focal;
  const result = [];
  for (let c = left + rad(25); ; c += rad(50)) {
    result.push(c);
    if (c + rad(CYLINDER_HALF_SECTOR_DEG) >= right) break;
  }
  return result;
}
function updatePose() {
  pose.setFromAxisAngle(up, rad(Number(controls.yaw.value)));
  pose.multiply(new Quaternion().setFromAxisAngle(forward, rad(Number(controls.roll.value))));
  $('yawValue').textContent = controls.yaw.value + ' deg';
  $('rollValue').textContent = controls.roll.value + ' deg';
  $('focalValue').textContent = controls.focal.value + ' px';
}
function ensureTargets(cfg) {
  const scale = Number(controls.scale.value);
  const newCenters = makeCenters(cfg);
  if (newCenters.length > MAX_SECTORS) throw new Error('Angular scale requires more than eight sectors');
  const sourceH = Math.ceil(2 * cfg.focal * Math.tan(rad(CYLINDER_SOURCE_FOV_DEG / 2)) * scale);
  const sourceW = Math.ceil(2 * cfg.focal * Math.tan(rad(CYLINDER_HALF_SECTOR_DEG)) * scale);
  const key = [cfg.width, cfg.height, cfg.focal, scale, newCenters.length, sourceW, sourceH].join(':');
  if (key !== lastTargetKey) {
    for (const target of targets) target.dispose();
    targets = newCenters.map(() => {
      const target = new WebGLRenderTarget(sourceW, sourceH, {
        format: RGBAFormat, type: UnsignedByteType, depthBuffer: true, stencilBuffer: false,
      });
      target.texture.colorSpace = SRGBColorSpace;
      return target;
    });
    lastTargetKey = key;
  }
  centers = newCenters;
  warpUniforms.uSources.value = Array.from({ length: MAX_SECTORS }, (_, i) => targets[i]?.texture ?? targets[0].texture);
  warpUniforms.uCenters.value = Array.from({ length: MAX_SECTORS }, (_, i) => centers[i] ?? 0);
  warpUniforms.uCount.value = centers.length;
  warpUniforms.uDesktop.value = [cfg.width, cfg.height];
  warpUniforms.uShift.value = cfg.shift;
  warpUniforms.uFocal.value = cfg.focal;
  warpUniforms.uScale.value = scale;
  sectorCamera.aspect = sourceW / sourceH;
  sectorCamera.updateProjectionMatrix();
  return { sourceW, sourceH };
}
function resize(cfg) {
  const scale = Number(controls.scale.value);
  const width = Math.round(cfg.width * scale);
  const height = Math.round(cfg.height * scale);
  if (canvas.width !== width || canvas.height !== height) {
    renderer.setSize(width, height, false);
    overlay.width = width;
    overlay.height = height;
  }
  currentLayout = cfg;
  const display = cfg.width !== DESKTOP.width ? null : DISPLAYS.find(d => d.id === controls.view.value);
  const x = display?.x ?? 0, y = display?.y ?? 0;
  const w = display?.width ?? cfg.width, h = display?.height ?? cfg.height;
  $('stage').style.aspectRatio = w + ' / ' + h;
  for (const element of [canvas, overlay]) {
    element.style.width = (cfg.width / w * 100) + '%';
    element.style.left = (-x / w * 100) + '%';
    element.style.top = (-y / h * 100) + '%';
  }
}
function beginGpu(mode) {
  if (!timerExtension || pendingGpuQueries.length > 6) return null;
  const query = gl.createQuery();
  gl.beginQuery(timerExtension.TIME_ELAPSED_EXT, query);
  return { query, mode };
}
function endGpu(item) {
  if (!item) return;
  gl.endQuery(timerExtension.TIME_ELAPSED_EXT);
  pendingGpuQueries.push(item);
}
function pollGpu() {
  while (pendingGpuQueries.length) {
    const item = pendingGpuQueries[0];
    if (!gl.getQueryParameter(item.query, gl.QUERY_RESULT_AVAILABLE)) break;
    pendingGpuQueries.shift();
    if (!gl.getParameter(timerExtension.GPU_DISJOINT_EXT)) {
      const ms = gl.getQueryParameter(item.query, gl.QUERY_RESULT) / 1e6;
      const values = timing[item.mode === 'rect' ? 'gpuRect' : 'gpuCyl'];
      values.push(ms);
      if (values.length > 120) values.shift();
    }
    gl.deleteQuery(item.query);
  }
}
function renderMode(mode, subject = scene, forceSector = -1) {
  const cfg = layout();
  updatePose();
  resize(cfg);
  const scale = Number(controls.scale.value);
  const outputH = Math.round(cfg.height * scale);
  renderer.setRenderTarget(null);
  renderer.setScissorTest(false);
  renderer.setViewport(0, 0, canvas.width, canvas.height);
  renderer.clear();
  if (mode === 'rect') {
    if (targets.length) releaseTargets();
    rectCamera.quaternion.copy(pose);
    for (const display of cfg.displays) {
      rectCamera.setViewOffset(cfg.width, cfg.height, display.x - cfg.shift, display.y,
        display.width, display.height);
      const x = Math.round(display.x * scale);
      const y = outputH - Math.round((display.y + display.height) * scale);
      const w = Math.round(display.width * scale);
      const h = Math.round(display.height * scale);
      renderer.setViewport(x, y, w, h);
      renderer.setScissor(x, y, w, h);
      renderer.setScissorTest(true);
      renderer.render(subject, rectCamera);
    }
  } else {
    ensureTargets(cfg);
    renderer.setScissorTest(false);
    for (let i = 0; i < centers.length; i++) {
      sectorCamera.quaternion.copy(pose).multiply(yawQuaternion.setFromAxisAngle(up, -centers[i]));
      renderer.setRenderTarget(targets[i]);
      renderer.setViewport(0, 0, targets[i].width, targets[i].height);
      renderer.clear();
      renderer.render(subject, sectorCamera);
    }
    renderer.setRenderTarget(null);
    warpUniforms.uForce.value = forceSector;
    for (const display of cfg.displays) {
      const x = Math.round(display.x * scale);
      const y = outputH - Math.round((display.y + display.height) * scale);
      const w = Math.round(display.width * scale);
      const h = Math.round(display.height * scale);
      renderer.setViewport(x, y, w, h);
      renderer.setScissor(x, y, w, h);
      renderer.setScissorTest(true);
      renderer.render(screenScene, screenCamera);
    }
    warpUniforms.uForce.value = -1;
  }
  renderer.setScissorTest(false);
  renderer.setViewport(0, 0, canvas.width, canvas.height);
}
function outputPixels() {
  const pixels = new Uint8Array(canvas.width * canvas.height * 4);
  gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
  return pixels;
}
function classify(r, g, b) {
  if (r > 180 && g < 100 && b < 100) return 0;
  if (g > 180 && r < 100 && b < 100) return 1;
  if (b > 180 && r < 100 && g < 100) return 2;
  if (r > 180 && g > 180 && b < 100) return 3;
  if (r > 180 && b > 180 && g < 100) return 4;
  if (g > 180 && b > 180 && r < 100) return 5;
  return -1;
}
function projectedDirection(ref) {
  const d = unitDirection(ref.theta, ref.phi).applyQuaternion(pose.clone().invert());
  const theta = Math.atan2(d.x, -d.z);
  const phi = Math.atan2(d.y, Math.hypot(d.x, d.z));
  return { d, theta, phi };
}
function sphereMeasurements(mode) {
  renderMode(mode, maskScene);
  const pixels = outputPixels();
  const boxes = REFERENCES.map(() => ({ minX: Infinity, minY: Infinity, maxX: -1, maxY: -1, pixels: 0 }));
  const w = canvas.width, h = canvas.height;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const k = (y * w + x) * 4;
    const index = classify(pixels[k], pixels[k + 1], pixels[k + 2]);
    if (index < 0) continue;
    const box = boxes[index];
    box.minX = Math.min(box.minX, x);
    box.maxX = Math.max(box.maxX, x);
    box.minY = Math.min(box.minY, y);
    box.maxY = Math.max(box.maxY, y);
    box.pixels++;
  }
  const cfg = layout(), scale = Number(controls.scale.value);
  const rectFocal = (cfg.height / 2) / Math.tan(rad(RECT_FOV_DEG / 2));
  return REFERENCES.map((ref, i) => {
    const box = boxes[i];
    const { d, theta, phi } = projectedDirection(ref);
    const center = mode === 'rect'
      ? { x: (cfg.width / 2 + cfg.shift) + rectFocal * (d.x / -d.z),
          y: cfg.height / 2 - rectFocal * (d.y / -d.z) }
      : { x: cfg.width / 2 + cfg.shift + cfg.focal * theta,
          y: cfg.height / 2 - cfg.focal * Math.tan(phi) };
    if (!box.pixels) return { id: ref.id, visible: false, expected: mode === 'rect' ? expectedRectRatio(theta, phi) : expectedCylinderRatio(phi), center };
    const width = (box.maxX - box.minX + 1) / scale;
    const height = (box.maxY - box.minY + 1) / scale;
    return {
      id: ref.id, visible: true, width: +width.toFixed(2), height: +height.toFixed(2),
      ratio: +(Math.max(width, height) / Math.min(width, height)).toFixed(3),
      expected: +(mode === 'rect' ? expectedRectRatio(theta, phi) : expectedCylinderRatio(phi)).toFixed(3),
      center: { x: +center.x.toFixed(1), y: +center.y.toFixed(1) }, pixels: box.pixels,
    };
  });
}
function largeBodyMeasurement(mode) {
  renderMode(mode, largeMaskScene);
  const pixels = outputPixels();
  let minX = Infinity, minY = Infinity, maxX = -1, maxY = -1, count = 0;
  for (let y = 0; y < canvas.height; y++) for (let x = 0; x < canvas.width; x++) {
    const k = (y * canvas.width + x) * 4;
    if (pixels[k] > 180 && pixels[k + 1] < 100 && pixels[k + 2] < 100) {
      minX = Math.min(minX, x); maxX = Math.max(maxX, x);
      minY = Math.min(minY, y); maxY = Math.max(maxY, y); count++;
    }
  }
  if (!count) return { visible: false };
  const scale = Number(controls.scale.value);
  const width = (maxX - minX + 1) / scale;
  const height = (maxY - minY + 1) / scale;
  return { visible: true, width, height,
    ratio: +(Math.max(width, height) / Math.min(width, height)).toFixed(3),
    pixels: count, angularRadiusDeg: +deg(Math.asin(9 / 70)).toFixed(2) };
}
function whiteBandAt(x, pixels) {
  const w = canvas.width, h = canvas.height;
  let minY = Infinity, maxY = -1, count = 0;
  for (let y = 0; y < h; y++) {
    const k = (y * w + x) * 4;
    if (pixels[k] > 180 && pixels[k + 1] > 180 && pixels[k + 2] > 180) {
      minY = Math.min(minY, y); maxY = Math.max(maxY, y); count++;
    }
  }
  return count ? { center: (minY + maxY) / 2, count } : null;
}
function seamMeasurements(mode) {
  if (layout().width !== DESKTOP.width) return [];
  const scale = Number(controls.scale.value);
  const results = [];
  for (const seamX of [3840, 6400]) {
    const x = Math.round(seamX * scale);
    renderMode(mode, seamScene);
    const pixels = outputPixels();
    const left = whiteBandAt(Math.max(0, x - 1), pixels);
    const right = whiteBandAt(x, pixels);
    const result = { seamX, monitorEdgeDeltaPx: left && right ? +Math.abs(left.center - right.center).toFixed(2) / scale : null };
    if (mode === 'cyl') {
      const angle = (seamX - (DESKTOP.width / 2 + SHIFT)) / layout().focal;
      const candidates = nearestSectors(angle, centers).filter(item => item.distance < rad(CYLINDER_HALF_SECTOR_DEG) - rad(1));
      if (candidates.length >= 2) {
        renderMode(mode, seamScene, candidates[0].index);
        const a = whiteBandAt(x, outputPixels());
        renderMode(mode, seamScene, candidates[1].index);
        const b = whiteBandAt(x, outputPixels());
        result.overlapSectorPair = [candidates[0].index, candidates[1].index];
        result.samePixelSectorDeltaPx = a && b ? +((Math.abs(a.center - b.center)) / scale).toFixed(2) : null;
      } else result.samePixelSectorDeltaPx = null;
    }
    results.push(result);
  }
  return results;
}
function stats(values) {
  if (!values.length) return null;
  return { averageMs: +(values.reduce((a, b) => a + b, 0) / values.length).toFixed(2),
    worstMs: +Math.max(...values).toFixed(2), samples: values.length };
}
function diagnosticsText() {
  const cfg = currentLayout ?? layout();
  const scale = Number(controls.scale.value);
  const sourcePixels = targets.reduce((sum, target) => sum + target.width * target.height, 0);
  const left = -(cfg.width / 2 + cfg.shift) / cfg.focal;
  const right = (cfg.width / 2 - cfg.shift) / cfg.focal;
  return {
    mode: controls.mode.value, view: controls.view.value, outputScale: scale,
    virtualDesktop: [cfg.width, cfg.height], outputBuffer: [canvas.width, canvas.height],
    displays: cfg.displays, rectVerticalFovDeg: RECT_FOV_DEG,
    compositionShiftPx: cfg.shift, cylinderFocalPx: cfg.focal,
    cylinderCoverageDeg: [deg(left).toFixed(2), deg(right).toFixed(2)],
    sectorCentersDeg: centers.map(c => +deg(c).toFixed(2)),
    sectorTarget: targets[0] ? [targets[0].width, targets[0].height] : null,
    estimatedSectorColorDepthMiB: +(sourcePixels * 8 / 1048576).toFixed(1),
    estimatedOutputRGBA8MiB: +(canvas.width * canvas.height * 4 / 1048576).toFixed(1),
    frameInterval: { rect: stats(timing.frameRect), cyl: stats(timing.frameCyl) },
    cpuSubmission: { rect: stats(timing.rect), cyl: stats(timing.cyl) },
    gpuElapsed: timerExtension ? { rect: stats(timing.gpuRect), cyl: stats(timing.gpuCyl) } : 'timer query unavailable',
    note: 'Memory values are estimates, not measured GPU allocations. CPU time includes draw submission, not GPU completion.',
  };
}
function drawOverlay() {
  const ctx = overlay.getContext('2d');
  ctx.clearRect(0, 0, overlay.width, overlay.height);
  if (!controls.diagnostics.checked) return;
  const cfg = layout();
  if (cfg.width !== DESKTOP.width) return;
  const s = Number(controls.scale.value);
  ctx.save();
  ctx.scale(s, s);
  ctx.strokeStyle = '#ffffffaa'; ctx.fillStyle = '#ffffff'; ctx.lineWidth = 2 / s;
  ctx.font = '20px system-ui';
  for (const display of DISPLAYS) {
    ctx.strokeRect(display.x, display.y, display.width, display.height);
    ctx.fillText(display.label + ' ' + display.width + 'x' + display.height + ' DPR ' + display.dpr,
      display.x + 22, display.y + 35);
  }
  for (const seamX of [3840, 6400]) {
    ctx.beginPath(); ctx.moveTo(seamX, 0); ctx.lineTo(seamX, cfg.height); ctx.stroke();
    ctx.fillText('SEAM x=' + seamX, seamX + 12, 1100);
  }
  for (const ref of REFERENCES) {
    const { d, theta, phi } = projectedDirection(ref);
    const rectFocal = (cfg.height / 2) / Math.tan(rad(RECT_FOV_DEG / 2));
    const x = controls.mode.value === 'rect'
      ? cfg.width / 2 + cfg.shift + rectFocal * d.x / -d.z
      : cfg.width / 2 + cfg.shift + cfg.focal * theta;
    const y = controls.mode.value === 'rect'
      ? cfg.height / 2 - rectFocal * d.y / -d.z
      : cfg.height / 2 - cfg.focal * Math.tan(phi);
    if (d.z >= 0 && controls.mode.value === 'rect') continue;
    ctx.fillText(ref.label, x + 55, y - 70);
  }
  ctx.restore();
}
let lastFrame = performance.now();
let animationPhase = 0;
let frameCounter = 0;
let measurementDisplayed = false;
function frame(now) {
  try {
    const intervalMs = now - lastFrame;
    const dt = Math.min(0.1, Math.max(0, intervalMs / 1000));
    lastFrame = now;
    if (controls.animate.checked) animationPhase += dt;
    const theta = rad(-45 + 80 * ((Math.sin(animationPhase * 0.65) + 1) / 2));
    moving.position.copy(unitDirection(theta, rad(-6))).multiplyScalar(36);
    const mode = controls.mode.value;
    if (intervalMs > 0 && intervalMs < 1000) {
      const intervals = timing[mode === 'rect' ? 'frameRect' : 'frameCyl'];
      intervals.push(intervalMs);
      if (intervals.length > 120) intervals.shift();
    }
    const gpu = beginGpu(mode);
    const start = performance.now();
    renderMode(mode);
    const ms = performance.now() - start;
    endGpu(gpu);
    pollGpu();
    const values = timing[mode];
    values.push(ms); if (values.length > 120) values.shift();
    drawOverlay();
    if (++frameCounter % 20 === 0 && !measurementDisplayed)
      status.textContent = JSON.stringify(diagnosticsText(), null, 2);
  } catch (error) {
    status.textContent = String(error?.stack ?? error);
    return;
  }
  requestAnimationFrame(frame);
}
controls.measure.addEventListener('click', () => {
  try {
    measurementDisplayed = true;
    controls.animate.checked = false;
    const rect = sphereMeasurements('rect');
    const largeRect = largeBodyMeasurement('rect');
    const rectSeams = seamMeasurements('rect');
    const cyl = sphereMeasurements('cyl');
    const largeCyl = largeBodyMeasurement('cyl');
    const cylSeams = seamMeasurements('cyl');
    const result = { fixture: diagnosticsText(), sphereMeasurements: { rect, cylindrical: cyl },
      largeBody: { rect: largeRect, cylindrical: largeCyl },
      seamMeasurements: { rect: rectSeams, cylindrical: cylSeams } };
    window.__prototypeMeasurements = result;
    status.textContent = JSON.stringify(result, null, 2);
    renderMode(controls.mode.value);
    drawOverlay();
  } catch (error) { status.textContent = String(error?.stack ?? error); }
});
controls.capture.addEventListener('click', () => {
  renderMode(controls.mode.value);
  const a = document.createElement('a');
  a.href = canvas.toDataURL('image/png');
  a.download = 'reach-panorama-' + controls.mode.value + '-' + controls.view.value
    + '-' + controls.scale.value + '.png';
  a.click();
});
window.__prototypeStatus = () => diagnosticsText();
window.__prototypeMeasure = () => { controls.measure.click(); return window.__prototypeMeasurements; };
for (const element of [controls.mode, controls.view, controls.scale, controls.focal,
  controls.yaw, controls.roll, controls.diagnostics, controls.animate]) {
  element.addEventListener('change', () => {
    measurementDisplayed = false;
    for (const key of ['rect', 'cyl', 'gpuRect', 'gpuCyl', 'frameRect', 'frameCyl']) timing[key].length = 0;
  });
}
requestAnimationFrame(frame);
