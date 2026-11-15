import {
  AmbientLight, BufferGeometry, Color, CubeCamera, CylinderGeometry, DataUtils, DoubleSide, Float32BufferAttribute,
  Group, Line, LineBasicMaterial, Mesh, MeshBasicMaterial, MeshPhongMaterial,
  LinearFilter, Matrix3, Matrix4, OrthographicCamera, PerspectiveCamera, PlaneGeometry, Points, PointsMaterial, Quaternion,
  HalfFloatType, LinearSRGBColorSpace, NoToneMapping, RGBAFormat, RingGeometry, Scene, ShaderMaterial, SphereGeometry, SRGBColorSpace,
  ACESFilmicToneMapping,
  UnsignedByteType, Vector3, Vector4, WebGLCubeRenderTarget, WebGLRenderTarget, WebGLRenderer,
} from 'three';
import {
  DESKTOP, DISPLAYS, SHIFT, RECT_FOV_DEG, RECT_FOCAL, REFERENCES, MAX_SECTORS,
  CYLINDER_HALF_SECTOR_DEG, CYLINDER_SOURCE_FOV_DEG, rad, deg, direction,
  sectors, nearestSectors, expectedRectRatio, expectedCylinderRatio,
} from '../cylindrical-panorama-phase1/geometry.js';
import { installReachMaterials } from './reach-materials.js';
import { installGalaxyCorrection } from './galaxy-correction.js';
import { makePanoramaLensMaterial, makeSectorDebugFragment } from './lens-projection.js';
import { BlackHolePass } from '../../src/render/BlackHolePass.ts';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Vector2 } from 'three';
const browserErrors = [];
const originalConsoleError = console.error;
console.error = (...args) => {
  browserErrors.push(args.map(String).join(' ').slice(0, 3000));
  originalConsoleError(...args);
};

const $ = id => document.getElementById(id);
const requestedDisplay = new URLSearchParams(location.search).get('display');
const independentDisplay = DISPLAYS.find(display => display.id === requestedDisplay) ?? null;
const controls = {
  mode: $('mode'), view: $('view'), scale: $('scale'), focal: $('focal'),
  yaw: $('yaw'), roll: $('roll'), diagnostics: $('diagnostics'), post: $('post'), postMode: $('postMode'), lensPass: $('lensPass'), bloomGuard: $('bloomGuard'), referenceBar: $('referenceBar'), sectorMsaa: $('sectorMsaa'),
  animate: $('animate'), cameraMotion: $('cameraMotion'), measure: $('measure'), capture: $('capture'), layer: $('layer'), sourceScale: $('sourceScale'),
  galaxyShader: $('galaxyShader'), galaxyDistance: $('galaxyDistance'),
  bhMode: $('bhMode'), bhAngle: $('bhAngle'), bhElevation: $('bhElevation'), bhDistance: $('bhDistance'), bhQuality: $('bhQuality'), bhCubeSize: $('bhCubeSize'), bhInvalid: $('bhInvalid'), bhFaces: $('bhFaces'),
};
if (independentDisplay) controls.view.value = independentDisplay.id;
if (independentDisplay) {
  controls.view.disabled = true;
  controls.diagnostics.checked = false;
}
const canvas = $('scene');
const overlay = $('overlay');
const status = $('status');
const renderer = new WebGLRenderer({ canvas, antialias: false, logarithmicDepthBuffer: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.outputColorSpace = SRGBColorSpace;
renderer.toneMapping = ACESFilmicToneMapping;
renderer.toneMappingExposure = 1;
renderer.setClearColor(0x000000);
const gl = renderer.getContext();
const timerExtension = gl.getExtension('EXT_disjoint_timer_query_webgl2');
const pendingGpuQueries = [];
const timing = { rect: [], cyl: [], gpuRect: [], gpuCyl: [], frameRect: [], frameCyl: [] };
const bhBody = {
  radius: 1,
  pole: new Vector3(0.28, 0.92, 0.27).normalize(),
  data: { appearance: { kind: 'blackhole', seed: 43,
    disk: { inner: 3, outer: 14, temperature: 9000, brightness: 0.55 } } },
};
const bhPosition = new Vector3();
const panoramaParameters = new BlackHolePass();
function updateBlackHolePosition() {
  bhPosition.copy(unitDirection(rad(Number(controls.bhAngle.value)), rad(Number(controls.bhElevation.value))))
    .multiplyScalar(Number(controls.bhDistance.value));
  $('bhAngleValue').textContent = controls.bhAngle.value + ' deg';
  $('bhElevationValue').textContent = controls.bhElevation.value + ' deg';
}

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
// Retain the phase-1 seam bar, replacing its visible synthetic bodies with
// production Reach materials. Only this copied harness is changed.
const phase1Visuals = scene.children.filter(object => object !== referenceBar);
const reachFixtures = installReachMaterials(scene);
const setGalaxyShader = installGalaxyCorrection(reachFixtures.galaxy.points);
setGalaxyShader(controls.galaxyShader.value);
window.__reachFixtures = reachFixtures;
scene.remove(...phase1Visuals);
scene.add(moving);
moving.visible = false;
// The seam bar belongs to the geometry-only diagnostic scene. Keep it out of
// the production-material scene unless the explicit control asks for it.
scene.remove(referenceBar);
function setReferenceBarIncluded(included) {
  if (included && referenceBar.parent !== scene) scene.add(referenceBar);
  if (!included && referenceBar.parent === scene) scene.remove(referenceBar);
}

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
  uPixelOrigin: { value: [0, 0] },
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
    uniform vec2 uPixelOrigin;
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
      vec2 p=vec2(uPixelOrigin.x+gl_FragCoord.x/uScale,
        uDesktop.y-uPixelOrigin.y-gl_FragCoord.y/uScale);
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
// The pass classes and tuning match Engine.ts. A composer is retained per
// source-view size, avoiding allocation churn across unequal monitor views.
const postScene = new Scene();
const postMaterial = new ShaderMaterial({
  uniforms: { tDiffuse: { value: null }, uCrop: { value: new Vector4(0,0,1,1) } }, depthTest: false, depthWrite: false,
  vertexShader: 'varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position,1.0);}',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform vec4 uCrop; varying vec2 vUv; void main(){gl_FragColor=texture2D(tDiffuse,uCrop.xy+vUv*uCrop.zw);}',
});
postScene.add(new Mesh(new PlaneGeometry(2, 2), postMaterial));
const lensScene = new Scene();
const lensMaterial = makePanoramaLensMaterial(panoramaParameters.uniforms);
lensScene.add(new Mesh(new PlaneGeometry(2, 2), lensMaterial));
let fallbackCube = null;
let fallbackCamera = null;
function ensureFallbackCube() {
  const size = Number(controls.bhCubeSize.value);
  if (fallbackCube?.width === size) return;
  fallbackCube?.dispose();
  fallbackCube = new WebGLCubeRenderTarget(size, {
    type: HalfFloatType, depthBuffer: true, generateMipmaps: false,
    minFilter: LinearFilter, magFilter: LinearFilter,
  });
  fallbackCube.texture.colorSpace = LinearSRGBColorSpace;
  fallbackCamera = new CubeCamera(0.1, 1e8, fallbackCube);
}
const lensPipelines = new Map();
let collectSeamSource = null;
function readSeamSource(composer, display, padded, scale, stage) {
  if (!collectSeamSource || !['left','primary'].includes(display.id)) return;
  const yTop = 800, yBottom = 1349;
  const xStart = display.id === 'left' ? 3838 : 3840;
  const px = Math.round((xStart - padded.x) * scale);
  const py = Math.round((padded.bottom - 1 - yBottom) * scale);
  const height = Math.round((yBottom-yTop+1)*scale);
  const data = new Uint16Array(2*height*4);
  renderer.readRenderTargetPixels(composer.readBuffer,px,py,2,height,data);
  const rows=[];
  for(let r=0;r<height;r++) {
    const y=yBottom-r;
    const pixels=[];
    for(let x=0;x<2;x++) {
      const k=(r*2+x)*4;
      pixels.push([0,1,2].map(c=>+DataUtils.fromHalfFloat(data[k+c]).toFixed(5)));
    }
    rows.push({y,pixels});
  }
  collectSeamSource[display.id]={stage,format:stage==='raw'||stage==='bloom'?'linear HDR RGB':'OutputPass encoded RGB',
    target:[composer.readBuffer.width,composer.readBuffer.height],sourceX:[xStart,xStart+1],rows};
}
function lensPipeline(width, height, stage = 'both') {
  const key = width + 'x' + height + ':' + stage;
  let pipeline = lensPipelines.get(key);
  if (pipeline) return pipeline;
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(lensScene, screenCamera));
  if (stage === 'both' || stage === 'bloom')
    composer.addPass(new UnrealBloomPass(new Vector2(1, 1), 0.35, 0.4, 0.92));
  if (stage === 'both' || stage === 'output')
    composer.addPass(new OutputPass());
  composer.renderToScreen = false;
  composer.setSize(width, height);
  pipeline = { composer, width, height };
  lensPipelines.set(key, pipeline);
  return pipeline;
}
const postPipelines = new Map();
function postPipeline(width, height, mode = 'both') {
  const key = width + 'x' + height + ':' + mode;
  let pipeline = postPipelines.get(key);
  if (pipeline) return pipeline;
  const composer = new EffectComposer(renderer);
  const renderPass = new RenderPass(scene, null);
  composer.addPass(renderPass);
  let blackHole = null;
  if (mode === 'sectorBH' || mode === 'sectorBHDebug') {
    blackHole = new BlackHolePass();
    if (mode === 'sectorBHDebug') {
      blackHole.material.fragmentShader = makeSectorDebugFragment();
      blackHole.material.needsUpdate = true;
    }
    composer.addPass(blackHole);
  }
  if (mode === 'both' || mode === 'bloom' || mode === 'sectorBH')
    composer.addPass(new UnrealBloomPass(new Vector2(1, 1), 0.35, 0.4, 0.92));
  if (mode === 'both' || mode === 'output' || mode === 'sectorBH') composer.addPass(new OutputPass());
  composer.renderToScreen = false;
  composer.setSize(width, height);
  pipeline = { composer, renderPass, blackHole, width, height, mode };
  postPipelines.set(key, pipeline);
  return pipeline;
}
function renderWithReachPost(subject, camera, width, height, outputTarget = null, outputViewport = null) {
  const postMode = controls.bhMode.value === 'sector' && subject === scene ? 'sectorBH'
    : controls.bhMode.value === 'sectorDebug' && subject === scene ? 'sectorBHDebug' : controls.postMode.value;
  const { composer, renderPass, blackHole } = postPipeline(width, height, postMode);
  renderPass.scene = subject;
  renderPass.camera = camera;
  if (blackHole) {
    updateBlackHolePosition();
    blackHole.quality = Number(controls.bhQuality.value);
    blackHole.target(bhBody, bhPosition, camera.quaternion, camera,
      rad(camera.fov), height, 0);
  }
  renderer.setScissorTest(false);
  composer.render();
  postMaterial.uniforms.tDiffuse.value = composer.readBuffer.texture;
  renderer.setRenderTarget(outputTarget);
  const area = outputViewport ?? { x: 0, y: 0, w: width, h: height };
  renderer.setViewport(area.x, area.y, area.w, area.h);
  if (outputViewport) {
    renderer.setScissor(area.x, area.y, area.w, area.h);
    renderer.setScissorTest(true);
  }
  renderer.render(postScene, screenCamera);
}
let targets = [];
let referenceTarget = null;
let referenceTargetKey = '';
let centers = [];
let lastTargetKey = '';
let currentLayout = null;
const pose = new Quaternion();
let motionYawDeg = 0;
let testYawOffsetDeg = 0;
const yawQuaternion = new Quaternion();
const up = new Vector3(0, 1, 0);
const forward = new Vector3(0, 0, -1);
const rectCamera = new PerspectiveCamera(RECT_FOV_DEG, DESKTOP.width / DESKTOP.height, 0.1, 1e8);
const sectorCamera = new PerspectiveCamera(CYLINDER_SOURCE_FOV_DEG, 1, 0.1, 1e8);
const referenceCamera = new PerspectiveCamera(CYLINDER_SOURCE_FOV_DEG, 1, 0.1, 1e8);
function releaseTargets() {
  for (const target of targets) target.dispose();
  targets = [];
  centers = [];
  lastTargetKey = '';
}

function layout() {
  if (independentDisplay) return {
    ...DESKTOP, shift: SHIFT, focal: Number(controls.focal.value),
    displays: [independentDisplay], localDisplay: independentDisplay,
  };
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
function outputViewport(cfg, display) {
  if (cfg.localDisplay) return { x: 0, y: 0,
    w: Math.round(display.width * Number(controls.scale.value)),
    h: Math.round(display.height * Number(controls.scale.value)) };
  const scale = Number(controls.scale.value);
  return { x: Math.round(display.x * scale),
    y: Math.round((cfg.height - display.y - display.height) * scale),
    w: Math.round(display.width * scale), h: Math.round(display.height * scale) };
}
function sourceRasterScale() {
  return controls.sourceScale.value === 'auto'
    ? (Number(controls.scale.value) < 1 ? 1.25 : 1)
    : Number(controls.sourceScale.value);
}
function makeCenters(cfg) {
  if (cfg.width === DESKTOP.width) {
    const all = sectors(cfg.focal);
    if (!cfg.localDisplay) return all;
    const d = cfg.localDisplay;
    const first = (d.x - cfg.width * .5 - cfg.shift) / cfg.focal;
    const last = (d.x + d.width - cfg.width * .5 - cfg.shift) / cfg.focal;
    return all.filter((center, i) => {
      const left = i ? (all[i - 1] + center) * .5 : -Infinity;
      const right = i + 1 < all.length ? (center + all[i + 1]) * .5 : Infinity;
      return right >= first - 1e-8 && left <= last + 1e-8;
    });
  }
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
  pose.setFromAxisAngle(up, rad(Number(controls.yaw.value) + motionYawDeg + testYawOffsetDeg));
  pose.multiply(new Quaternion().setFromAxisAngle(forward, rad(Number(controls.roll.value))));
  $('yawValue').textContent = (Number(controls.yaw.value) + motionYawDeg + testYawOffsetDeg).toFixed(1) + ' deg';
  $('rollValue').textContent = controls.roll.value + ' deg';
  $('focalValue').textContent = controls.focal.value + ' px';
}
function ensureTargets(cfg) {
  const scale = Number(controls.scale.value);
  const hdr = controls.bhMode.value === 'panorama';
  const sourceScale = sourceRasterScale();
  const newCenters = makeCenters(cfg);
  if (newCenters.length > MAX_SECTORS) throw new Error('Angular scale requires more than eight sectors');
  const sourceH = Math.ceil(2 * cfg.focal * Math.tan(rad(CYLINDER_SOURCE_FOV_DEG / 2)) * scale * sourceScale);
  const sourceW = Math.ceil(2 * cfg.focal * Math.tan(rad(CYLINDER_HALF_SECTOR_DEG)) * scale * sourceScale);
  const sampleCount = controls.sectorMsaa.checked ? Math.min(4, gl.getParameter(gl.MAX_SAMPLES)) : 0;
  const key = [cfg.width, cfg.height, cfg.focal, scale, newCenters.length, sourceW, sourceH, sampleCount, hdr].join(':');
  if (key !== lastTargetKey) {
    for (const target of targets) target.dispose();
    targets = newCenters.map(() => {
      const target = new WebGLRenderTarget(sourceW, sourceH, {
        format: RGBAFormat, type: hdr ? HalfFloatType : UnsignedByteType, depthBuffer: true, stencilBuffer: false,
        samples: sampleCount,
      });
      target.texture.colorSpace = hdr ? LinearSRGBColorSpace : SRGBColorSpace;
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
  const width = Math.round((cfg.localDisplay?.width ?? cfg.width) * scale);
  const height = Math.round((cfg.localDisplay?.height ?? cfg.height) * scale);
  if (canvas.width !== width || canvas.height !== height) {
    renderer.setSize(width, height, false);
    overlay.width = width;
    overlay.height = height;
  }
  currentLayout = cfg;
  if (cfg.localDisplay) {
    $('stage').style.aspectRatio = cfg.localDisplay.width + ' / ' + cfg.localDisplay.height;
    for (const element of [canvas, overlay]) {
      element.style.width = '100%'; element.style.left = '0'; element.style.top = '0';
    }
    return;
  }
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
function renderPanoramaBlackHole(cfg) {
  ensureTargets(cfg);
  ensureFallbackCube();
  updateBlackHolePosition();
  const scale = Number(controls.scale.value);
  const pointRatio = sourceRasterScale();
  for (const mat of [reachFixtures.starMaterial, reachFixtures.nebulaMaterial]) mat.uniforms.uPixelRatio.value = pointRatio;
  reachFixtures.galaxy.points.material.uniforms.uPixelRatio.value = pointRatio;
  const oldTone = renderer.toneMapping;
  renderer.toneMapping = NoToneMapping;
  renderer.setScissorTest(false);
  try {
    for (let i = 0; i < centers.length; i++) {
      sectorCamera.quaternion.copy(pose).multiply(yawQuaternion.setFromAxisAngle(up, -centers[i]));
      renderer.setRenderTarget(targets[i]);
      renderer.setViewport(0, 0, targets[i].width, targets[i].height);
      renderer.clear();
      renderer.render(scene, sectorCamera);
    }
    fallbackCamera.update(renderer, scene);
  } finally { renderer.toneMapping = oldTone; }
  rectCamera.clearViewOffset();
  rectCamera.quaternion.copy(pose);
  panoramaParameters.quality = Number(controls.bhQuality.value);
  panoramaParameters.target(bhBody, bhPosition, pose, rectCamera,
    rad(RECT_FOV_DEG), cfg.height * scale, 0);
  const u = lensMaterial.uniforms;
  u.uSources.value = Array.from({ length: MAX_SECTORS }, (_, i) => targets[i]?.texture ?? targets[0].texture);
  u.uFallbackCube.value = fallbackCube.texture;
  u.uCameraRotation.value.setFromMatrix4(new Matrix4().makeRotationFromQuaternion(pose));
  u.uCenters.value = Array.from({ length: MAX_SECTORS }, (_, i) => centers[i] ?? 0);
  u.uCount.value = centers.length;
  u.uDesktop.value.set(cfg.width, cfg.height);
  u.uShift.value = cfg.shift;
  u.uFocal.value = cfg.focal;
  u.uTanHalfH.value = Math.tan(rad(CYLINDER_HALF_SECTOR_DEG));
  u.uTanHalfV.value = Math.tan(rad(CYLINDER_SOURCE_FOV_DEG / 2));
  u.uDebugInvalid.value = controls.bhInvalid.checked ? 1 : 0;
  u.uDebugCubeFaces.value = controls.bhFaces.checked ? 1 : 0;
  renderer.setRenderTarget(null);
  renderer.setViewport(0, 0, canvas.width, canvas.height);
  renderer.clear();
  const outputH = Math.round(cfg.height * scale);
  for (const display of cfg.displays) {
    const { x, y, w, h } = outputViewport(cfg, display);
    const guard = Number(controls.bloomGuard.value);
    const padded = {
      x: Math.max(0, display.x - guard), y: Math.max(0, display.y - guard),
      right: Math.min(cfg.width, display.x + display.width + guard),
      bottom: Math.min(cfg.height, display.y + display.height + guard),
    };
    const paddedWidth = padded.right - padded.x;
    const paddedHeight = padded.bottom - padded.y;
    const pw = Math.round(paddedWidth * scale), ph = Math.round(paddedHeight * scale);
    u.uDisplayRect.value.set(padded.x, padded.y, paddedWidth, paddedHeight);
    const stage = controls.bhInvalid.checked || controls.bhFaces.checked ? 'raw' : controls.lensPass.value;
    const { composer } = lensPipeline(pw, ph, stage);
    renderer.setScissorTest(false);
    composer.render();
    readSeamSource(composer, display, padded, scale, stage);
    postMaterial.uniforms.tDiffuse.value = composer.readBuffer.texture;
    postMaterial.uniforms.uCrop.value.set(
      (display.x - padded.x) / paddedWidth,
      (padded.bottom - display.y - display.height) / paddedHeight,
      display.width / paddedWidth, display.height / paddedHeight);
    renderer.setRenderTarget(null);
    renderer.setViewport(x, y, w, h);
    renderer.setScissor(x, y, w, h);
    renderer.setScissorTest(true);
    renderer.render(postScene, screenCamera);
  }
  renderer.setScissorTest(false);
  renderer.setViewport(0, 0, canvas.width, canvas.height);
  postMaterial.uniforms.uCrop.value.set(0,0,1,1);
}
function renderMode(mode, subject = scene, forceSector = -1) {
  const cfg = layout();
  updatePose();
  resize(cfg);
  if (mode === 'cyl' && subject === scene && forceSector < 0 && controls.bhMode.value === 'panorama') {
    renderPanoramaBlackHole(cfg);
    return;
  }
  const scale = Number(controls.scale.value);
  renderer.setRenderTarget(null);
  renderer.setScissorTest(false);
  renderer.setViewport(0, 0, canvas.width, canvas.height);
  renderer.clear();
  if (mode === 'rect') {
    for (const mat of [reachFixtures.starMaterial, reachFixtures.nebulaMaterial]) mat.uniforms.uPixelRatio.value = 1;
    reachFixtures.galaxy.points.material.uniforms.uPixelRatio.value = 1;
    if (targets.length) releaseTargets();
    rectCamera.quaternion.copy(pose);
    for (const display of cfg.displays) {
      rectCamera.setViewOffset(cfg.width, cfg.height, display.x - cfg.shift, display.y,
        display.width, display.height);
      const { x, y, w, h } = outputViewport(cfg, display);
      renderer.setViewport(x, y, w, h);
      renderer.setScissor(x, y, w, h);
      renderer.setScissorTest(true);
      if ((controls.post.checked || controls.bhMode.value.startsWith('sector')) && subject === scene)
        renderWithReachPost(subject, rectCamera, w, h, null, { x, y, w, h });
      else renderer.render(subject, rectCamera);
    }
  } else {
    ensureTargets(cfg);
    const pointRatio = sourceRasterScale();
    for (const mat of [reachFixtures.starMaterial, reachFixtures.nebulaMaterial]) mat.uniforms.uPixelRatio.value = pointRatio;
    reachFixtures.galaxy.points.material.uniforms.uPixelRatio.value = pointRatio;
    renderer.setScissorTest(false);
    for (let i = 0; i < centers.length; i++) {
      sectorCamera.quaternion.copy(pose).multiply(yawQuaternion.setFromAxisAngle(up, -centers[i]));
      renderer.setRenderTarget(targets[i]);
      renderer.setViewport(0, 0, targets[i].width, targets[i].height);
      renderer.clear();
      if ((controls.post.checked || controls.bhMode.value.startsWith('sector')) && subject === scene)
        renderWithReachPost(subject, sectorCamera, targets[i].width, targets[i].height, targets[i]);
      else renderer.render(subject, sectorCamera);
    }
    renderer.setRenderTarget(null);
    warpUniforms.uForce.value = forceSector;
    warpUniforms.uPixelOrigin.value = cfg.localDisplay
      ? [cfg.localDisplay.x, cfg.height - cfg.localDisplay.y - cfg.localDisplay.height]
      : [0, 0];
    for (const display of cfg.displays) {
      const { x, y, w, h } = outputViewport(cfg, display);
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
function withSceneLayer(layer, run) {
  if (layer === 'all') return run();
  const saved = [];
  scene.traverse(object => saved.push([object, object.visible]));
  try {
    for (const child of scene.children) child.visible = false;
    if (layer === 'materials') {
      for (const child of scene.children) child.visible = child !== referenceBar;
    } else if (layer === 'surface') {
      for (const { view } of reachFixtures.views) {
        view.group.visible = true;
        view.surface.visible = true;
        if (view.clouds) view.clouds.visible = false;
        if (view.rings) view.rings.visible = false;
      }
    } else if (layer === 'atmosphere') {
      for (const { view } of reachFixtures.views) if (view.atmosphere) view.atmosphere.visible = true;
    } else if (layer === 'rings') {
      const saturn = reachFixtures.views.find(item => item.fixture.id === 'saturn').view;
      saturn.group.visible = true;
      saturn.surface.visible = false;
      saturn.rings.visible = true;
      if (saturn.clouds) saturn.clouds.visible = false;
    } else if (layer === 'stars') reachFixtures.stars.visible = true;
    else if (layer === 'nebula') reachFixtures.nebula.visible = true;
    else if (layer === 'galaxy') reachFixtures.galaxy.points.visible = true;
    return run();
  } finally {
    for (const [object, visible] of saved) object.visible = visible;
  }
}
function materialOverlapMeasurements(layer = controls.layer.value) {
  return withSceneLayer(layer, () => measureCurrentLayer(layer));
}
function measureCurrentLayer(layer) {
  const cfg = layout();
  ensureTargets(cfg);
  const scale = Number(controls.scale.value);
  const result = [];
  // Compare the exact same cylindrical pixels rendered from both overlapping
  // source perspectives. This isolates source-view disagreement from adjacent
  // output-pixel variation. Active pixels include stars, rings, and glow.
  for (let i = 0; i < centers.length - 1; i++) {
    const angle = (centers[i] + centers[i + 1]) / 2;
    const physicalX = cfg.width / 2 + cfg.shift + cfg.focal * angle;
    if (physicalX < 0 || physicalX >= cfg.width) continue;
    renderMode('cyl', scene, i);
    const a = outputPixels();
    renderMode('cyl', scene, i + 1);
    const b = outputPixels();
    const centerX = Math.round(physicalX * scale);
    const halfWidth = Math.max(4, Math.round(32 * scale));
    let active = 0, sum = 0, worst = 0, over20 = 0;
    const differences = [];
    for (let y = 0; y < canvas.height; y++) {
      for (let x = Math.max(0, centerX - halfWidth); x <= Math.min(canvas.width - 1, centerX + halfWidth); x++) {
        const k = (y * canvas.width + x) * 4;
        const bright = Math.max(a[k], a[k+1], a[k+2], b[k], b[k+1], b[k+2]);
        if (bright < 12) continue;
        const delta = (Math.abs(a[k]-b[k]) + Math.abs(a[k+1]-b[k+1]) + Math.abs(a[k+2]-b[k+2])) / 3;
        active++; sum += delta; worst = Math.max(worst, delta); differences.push(delta);
        if (delta > 20) over20++;
      }
    }
    differences.sort((a,b) => a-b);
    const percentile = q => active ? +differences[Math.ceil(q * active)-1].toFixed(2) : null;
    result.push({ layer, boundaryDeg: +deg(angle).toFixed(2), physicalX: +physicalX.toFixed(1),
      sourcePair: [i, i+1], activePixels: active,
      meanRgbDelta8bit: active ? +(sum/active).toFixed(2) : null,
      p95RgbDelta8bit: percentile(0.95), p99RgbDelta8bit: percentile(0.99),
      worstRgbDelta8bit: +worst.toFixed(2), over20Fraction: active ? +(over20/active).toFixed(4) : null });
  }
  return result;
}
function comparisonStats(a, b, centerX, halfWidth) {
  const differences = [];
  let over20 = 0, sum = 0, max = 0;
  for (let y = 0; y < canvas.height; y++) for (let x = Math.max(0, centerX-halfWidth); x <= Math.min(canvas.width-1, centerX+halfWidth); x++) {
    const k = (y*canvas.width+x)*4;
    if (Math.max(a[k],a[k+1],a[k+2],b[k],b[k+1],b[k+2]) < 12) continue;
    const delta = (Math.abs(a[k]-b[k])+Math.abs(a[k+1]-b[k+1])+Math.abs(a[k+2]-b[k+2]))/3;
    differences.push(delta); sum += delta; max = Math.max(max, delta); if (delta>20) over20++;
  }
  differences.sort((x,y)=>x-y);
  const n=differences.length;
  return {activePixels:n,mean:n?+(sum/n).toFixed(2):null,p95:n?+differences[Math.ceil(n*.95)-1].toFixed(2):null,
    p99:n?+differences[Math.ceil(n*.99)-1].toFixed(2):null,max:+max.toFixed(2),over20:n?+(over20/n).toFixed(4):null};
}
function renderWideReference(angle) {
  const cfg=layout();
  ensureTargets(cfg);
  updatePose();
  const scale=Number(controls.scale.value)*sourceRasterScale();
  const width=Math.ceil(2*cfg.focal*scale);
  const height=Math.ceil(2*cfg.focal*Math.tan(rad(CYLINDER_SOURCE_FOV_DEG/2))*scale);
  const key=width+'x'+height;
  if (key!==referenceTargetKey) {
    referenceTarget?.dispose();
    referenceTarget=new WebGLRenderTarget(width,height,{format:RGBAFormat,type:UnsignedByteType,depthBuffer:true});
    referenceTarget.texture.colorSpace=SRGBColorSpace;
    referenceTargetKey=key;
  }
  referenceCamera.aspect=width/height;
  referenceCamera.updateProjectionMatrix();
  referenceCamera.quaternion.copy(pose).multiply(yawQuaternion.setFromAxisAngle(up,-angle));
  if (controls.post.checked) renderWithReachPost(scene,referenceCamera,width,height,referenceTarget);
  else {
    renderer.setRenderTarget(referenceTarget);
    renderer.setViewport(0,0,width,height);
    renderer.clear();
    renderer.render(scene,referenceCamera);
  }
  const old={sources:warpUniforms.uSources.value,centers:warpUniforms.uCenters.value,
    count:warpUniforms.uCount.value,force:warpUniforms.uForce.value,tanH:warpUniforms.uTanHalfH.value};
  try {
    warpUniforms.uSources.value=Array(MAX_SECTORS).fill(referenceTarget.texture);
    warpUniforms.uCenters.value=Array(MAX_SECTORS).fill(angle);
    warpUniforms.uCount.value=1;
    warpUniforms.uForce.value=0;
    warpUniforms.uTanHalfH.value=1;
    renderer.setRenderTarget(null);
    renderer.setScissorTest(false);
    renderer.setViewport(0,0,canvas.width,canvas.height);
    renderer.clear();
    const outputH=Math.round(cfg.height*Number(controls.scale.value));
    for(const display of cfg.displays) {
      const s=Number(controls.scale.value),x=Math.round(display.x*s),y=outputH-Math.round((display.y+display.height)*s);
      const w=Math.round(display.width*s),h=Math.round(display.height*s);
      renderer.setViewport(x,y,w,h);renderer.setScissor(x,y,w,h);renderer.setScissorTest(true);
      renderer.render(screenScene,screenCamera);
    }
    renderer.setScissorTest(false);
    return outputPixels();
  } finally {
    warpUniforms.uSources.value=old.sources;warpUniforms.uCenters.value=old.centers;
    warpUniforms.uCount.value=old.count;warpUniforms.uForce.value=old.force;warpUniforms.uTanHalfH.value=old.tanH;
  }
}
function referenceMeasurements(layer=controls.layer.value) {
  return withSceneLayer(layer,()=>{
    const cfg=layout();ensureTargets(cfg);
    const s=Number(controls.scale.value),out=[];
    for(let i=0;i<centers.length-1;i++) {
      const angle=(centers[i]+centers[i+1])/2;
      const px=cfg.width/2+cfg.shift+cfg.focal*angle;
      if(px<0||px>=cfg.width)continue;
      renderMode('cyl',scene,i);const a=outputPixels();
      renderMode('cyl',scene,i+1);const b=outputPixels();
      const ref=renderWideReference(angle);
      const x=Math.round(px*s),half=Math.max(4,Math.round(32*s));
      out.push({layer,boundaryDeg:+deg(angle).toFixed(2),sourcePair:[i,i+1],
        sectorPair:comparisonStats(a,b,x,half),firstVsReference:comparisonStats(a,ref,x,half),
        secondVsReference:comparisonStats(b,ref,x,half),referenceTarget:[referenceTarget.width,referenceTarget.height]});
    }
    return out;
  });
}
function whiteCentroid(pixels) {
  let count=0,sumX=0,sumY=0,minX=Infinity,minY=Infinity,maxX=-1,maxY=-1;
  for(let y=0;y<canvas.height;y++)for(let x=0;x<canvas.width;x++) {
    const k=(y*canvas.width+x)*4;
    if(pixels[k]<180||pixels[k+1]<180||pixels[k+2]<180)continue;
    count++;sumX+=x;sumY+=y;
    minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);
  }
  return count?{center:[sumX/count,sumY/count],box:[minX,minY,maxX,maxY],count}:null;
}
function internalSectorGeometry() {
  const cfg=layout();ensureTargets(cfg);
  const result=[],s=Number(controls.scale.value);
  for(let i=0;i<centers.length-1;i++) {
    const angle=(centers[i]+centers[i+1])/2;
    const subject=new Scene();subject.background=new Color(0);
    const sphere=new Mesh(sphereGeo,new MeshBasicMaterial({color:0xffffff,toneMapped:false}));
    sphere.position.copy(unitDirection(angle)).multiplyScalar(30);
    sphere.scale.setScalar(.75);subject.add(sphere);
    renderMode('cyl',subject,i);const first=whiteCentroid(outputPixels());
    renderMode('cyl',subject,i+1);const second=whiteCentroid(outputPixels());
    result.push({boundaryDeg:+deg(angle).toFixed(2),sourcePair:[i,i+1],
      centerDeltaPhysicalPx:first&&second?+Math.hypot(first.center[0]-second.center[0],first.center[1]-second.center[1]).toFixed(3)/s:null,
      firstPixels:first?.count??0,secondPixels:second?.count??0});
  }
  return result;
}
function seamEdgeExcess(pixels, x) {
  const w=canvas.width;
  let active=0,jump=0,neighbour=0,excess=0,peak=0;
  for(let y=0;y<canvas.height;y++) {
    const k=(y*w+x)*4;
    const a=k-8,b=k-4,c=k,d=k+4;
    if(Math.max(pixels[a],pixels[a+1],pixels[a+2],pixels[b],pixels[b+1],pixels[b+2],
      pixels[c],pixels[c+1],pixels[c+2],pixels[d],pixels[d+1],pixels[d+2])<12) continue;
    const rgb=(p,q)=>(Math.abs(pixels[p]-pixels[q])+Math.abs(pixels[p+1]-pixels[q+1])+Math.abs(pixels[p+2]-pixels[q+2]))/3;
    const j=rgb(b,c),n=(rgb(a,b)+rgb(c,d))/2,e=Math.max(0,j-n);
    active++;jump+=j;neighbour+=n;excess+=e;peak=Math.max(peak,e);
  }
  return {activeRows:active,meanJoinJump:active?+(jump/active).toFixed(2):null,
    meanNeighbourJump:active?+(neighbour/active).toFixed(2):null,
    meanPositiveExcess:active?+(excess/active).toFixed(2):null,peakPositiveExcess:+peak.toFixed(2)};
}
function yawSequenceMeasurements() {
  const cfg=layout(),s=Number(controls.scale.value);
  ensureTargets(cfg);
  const angularBoundaries=centers.slice(0,-1).map((c,i)=>(c+centers[i+1])/2);
  const samples=[];
  const wasMotion=controls.cameraMotion.checked;
  controls.cameraMotion.checked=false;motionYawDeg=0;
  try {
    return withSceneLayer('materials',()=>{
      for(let step=0;step<=20;step++) {
        testYawOffsetDeg=-5+step*0.5;
        renderMode('cyl',scene);
        const pixels=outputPixels();
        samples.push({yawOffsetDeg:testYawOffsetDeg,boundaries:angularBoundaries.map(angle=>{
          const physicalX=cfg.width/2+cfg.shift+cfg.focal*angle;
          const x=Math.round(physicalX*s);
          return {angleDeg:+deg(angle).toFixed(2),physicalX:+physicalX.toFixed(1),
            ...seamEdgeExcess(pixels,x)};
        })});
      }
      return samples;
    });
  } finally {testYawOffsetDeg=0;controls.cameraMotion.checked=wasMotion;}
}
function galaxySilhouette(pixels, expectedX, expectedY, scale) {
  // Stay inside the angular guard of both forced sectors. Outside it, the
  // diagnostic warp can repeat edge texels and contaminate a silhouette.
  const x0=Math.max(0,Math.floor((expectedX-250)*scale));
  const x1=Math.min(canvas.width-1,Math.ceil((expectedX+250)*scale));
  const y0=Math.max(0,Math.floor((expectedY-250)*scale));
  const y1=Math.min(canvas.height-1,Math.ceil((expectedY+250)*scale));
  let count=0,sum=0,sx=0,sy=0,sxx=0,syy=0,sxy=0,minX=Infinity,minY=Infinity,maxX=-1,maxY=-1;
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++) {
    const k=(y*canvas.width+x)*4;
    const brightness=(pixels[k]+pixels[k+1]+pixels[k+2])/3;
    if(brightness<24)continue;
    const weight=brightness-12;
    count++;sum+=weight;sx+=weight*x;sy+=weight*y;
    sxx+=weight*x*x;syy+=weight*y*y;sxy+=weight*x*y;
    minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);
  }
  if(!count)return {activePixels:0};
  const cx=sx/sum,cy=sy/sum;
  const xx=sxx/sum-cx*cx,yy=syy/sum-cy*cy,xy=sxy/sum-cx*cy;
  const spread=Math.hypot(xx-yy,2*xy);
  const major=Math.max(0,(xx+yy+spread)/2),minor=Math.max(0,(xx+yy-spread)/2);
  return {activePixels:count,widthPhysicalPx:+((maxX-minX+1)/scale).toFixed(2),
    heightPhysicalPx:+((maxY-minY+1)/scale).toFixed(2),
    centroidPhysical:[+(cx/scale).toFixed(2),+(cy/scale).toFixed(2)],
    centroidErrorPhysicalPx:+(Math.hypot(cx/scale-expectedX,cy/scale-expectedY)).toFixed(2),
    momentAxisRatio:+Math.sqrt(major/Math.max(minor,1e-6)).toFixed(3),
    momentAxisAngleDeg:+(0.5*Math.atan2(2*xy,xx-yy)*180/Math.PI).toFixed(2),
    integratedBrightness:+sum.toFixed(1)};
}
function galaxyCrossingMeasurements() {
  const cfg=layout();
  if(cfg.width!==DESKTOP.width)throw new Error('Galaxy crossing measurement requires combined panorama');
  ensureTargets(cfg);
  const scale=Number(controls.scale.value),oldMotion=controls.cameraMotion.checked;
  controls.cameraMotion.checked=false;motionYawDeg=0;
  const boundaryX=cfg.width/2+cfg.shift+cfg.focal*rad(17);
  const scans=[
    {id:'internal-sector',positions:[-27,-26,-25,-24,-23,-22,-21,-20,-19],joinX:boundaryX},
    {id:'monitor',positions:[-18,-17,-16,-15,-14,-13,-12],joinX:6400},
  ];
  try {
    return withSceneLayer('galaxy',()=>scans.map(scan=>({id:scan.id,joinPhysicalX:+scan.joinX.toFixed(2),
      frames:scan.positions.map(yaw=>{
        testYawOffsetDeg=yaw-Number(controls.yaw.value);
        renderMode('cyl',scene);
        const pixels=outputPixels();
        const center=projectedDirection({theta:rad(40),phi:rad(-12)});
        const expectedX=cfg.width/2+cfg.shift+cfg.focal*center.theta;
        const expectedY=cfg.height/2+cfg.focal*Math.tan(center.phi);
        return {yawDeg:yaw,expectedCenterPhysical:[+expectedX.toFixed(2),+expectedY.toFixed(2)],
          silhouette:galaxySilhouette(pixels,expectedX,expectedY,scale),
          join:seamEdgeExcess(pixels,Math.round(scan.joinX*scale))};
      })})));
  } finally {testYawOffsetDeg=0;controls.cameraMotion.checked=oldMotion;}
}
function galaxySourceShapes() {
  const cfg=layout(),scale=Number(controls.scale.value);
  if(cfg.width!==DESKTOP.width)throw new Error('Galaxy source measurement requires combined panorama');
  return withSceneLayer('galaxy',()=>{
    ensureTargets(cfg);
    updatePose();
    const center=projectedDirection({theta:rad(40),phi:rad(-12)});
    const expectedX=cfg.width/2+cfg.shift+cfg.focal*center.theta;
    const expectedY=cfg.height/2+cfg.focal*Math.tan(center.phi);
    const source=[];
    for(const sector of [2,3]) {
      renderMode('cyl',scene,sector);
      source.push({sector,silhouette:galaxySilhouette(outputPixels(),expectedX,expectedY,scale)});
    }
    renderMode('cyl',scene);
    const selected=galaxySilhouette(outputPixels(),expectedX,expectedY,scale);
    const a=source[0].silhouette,b=source[1].silhouette;
    return {expectedCenterPhysical:[+expectedX.toFixed(2),+expectedY.toFixed(2)],source,selected,
      sourceCentroidDeltaPhysicalPx:a.centroidPhysical&&b.centroidPhysical?
        +Math.hypot(a.centroidPhysical[0]-b.centroidPhysical[0],a.centroidPhysical[1]-b.centroidPhysical[1]).toFixed(2):null,
      sourceAxisRatioDelta:a.momentAxisRatio&&b.momentAxisRatio?+Math.abs(a.momentAxisRatio-b.momentAxisRatio).toFixed(3):null,
      sourceAxisAngleDeltaDeg:a.momentAxisAngleDeg!=null&&b.momentAxisAngleDeg!=null?
        +Math.min(Math.abs(a.momentAxisAngleDeg-b.momentAxisAngleDeg),
          180-Math.abs(a.momentAxisAngleDeg-b.momentAxisAngleDeg)).toFixed(2):null};
  });
}
function galaxySelectedShape() {
  const cfg=layout(),scale=Number(controls.scale.value);
  return withSceneLayer('galaxy',()=>{
    renderMode('cyl',scene);
    const center=projectedDirection({theta:rad(40),phi:rad(-12)});
    const expectedX=cfg.width/2+cfg.shift+cfg.focal*center.theta;
    const expectedY=cfg.height/2+cfg.focal*Math.tan(center.phi);
    return {expectedCenterPhysical:[+expectedX.toFixed(2),+expectedY.toFixed(2)],
      silhouette:galaxySilhouette(outputPixels(),expectedX,expectedY,scale)};
  });
}
function bodyFramingMeasurements() {
  const results = [];
  const scale = Number(controls.scale.value);
  for (const { fixture, body } of reachFixtures.views) {
    const subject = new Scene();
    subject.background = new Color(0x000000);
    const mesh = new Mesh(sphereGeo, new MeshBasicMaterial({ color: 0xff0000, toneMapped: false }));
    mesh.position.copy(body.position);
    mesh.scale.setScalar(body.equatorialRadius);
    subject.add(mesh);
    const result = { id: fixture.id, angleDeg: fixture.angle };
    for (const mode of ['rect', 'cyl']) {
      renderMode(mode, subject);
      const pixels = outputPixels();
      let minX = Infinity, minY = Infinity, maxX = -1, maxY = -1, count = 0;
      for (let y = 0; y < canvas.height; y++) for (let x = 0; x < canvas.width; x++) {
        const k = (y * canvas.width + x) * 4;
        if (pixels[k] > 180 && pixels[k+1] < 100 && pixels[k+2] < 100) {
          minX = Math.min(minX, x); maxX = Math.max(maxX, x);
          minY = Math.min(minY, y); maxY = Math.max(maxY, y); count++;
        }
      }
      result[mode] = count ? {
        centerPhysical: [+(0.5*(minX+maxX)/scale).toFixed(1), +(layout().height-0.5*(minY+maxY)/scale).toFixed(1)],
        silhouettePhysical: [+(1+maxX-minX)/scale, +(1+maxY-minY)/scale], pixels: count,
      } : { visible: false };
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
  const postColorPixels = [...postPipelines.values()].reduce((sum, p) => sum + 2 * p.width * p.height, 0);
  const left = -(cfg.width / 2 + cfg.shift) / cfg.focal;
  const right = (cfg.width / 2 - cfg.shift) / cfg.focal;
  return {
    mode: controls.mode.value, view: controls.view.value, outputScale: scale,
    galaxyShader: controls.galaxyShader.value, galaxyDistanceRadii: Number(controls.galaxyDistance.value),
    virtualDesktop: [cfg.width, cfg.height], outputBuffer: [canvas.width, canvas.height],
    displays: cfg.displays, rectVerticalFovDeg: RECT_FOV_DEG,
    compositionShiftPx: cfg.shift, cylinderFocalPx: cfg.focal,
    cylinderCoverageDeg: [deg(left).toFixed(2), deg(right).toFixed(2)],
    sectorCentersDeg: centers.map(c => +deg(c).toFixed(2)),
    sectorTarget: targets[0] ? [targets[0].width, targets[0].height] : null,
    sectorRasterScale: sourceRasterScale(),
    postprocessing: controls.post.checked ? controls.postMode.value + ' per source view' : 'off',
    sectorSamples: targets[0]?.samples ?? 0,
    sceneRenderSubmissions: controls.bhMode.value === 'panorama' && controls.mode.value === 'cyl'
      ? centers.length + 6 : controls.mode.value === 'rect' ? cfg.displays.length : centers.length,
    blackHole: { mode: controls.bhMode.value, angleDeg: Number(controls.bhAngle.value),
      elevationDeg: Number(controls.bhElevation.value),
      distanceRadii: Number(controls.bhDistance.value), quality: Number(controls.bhQuality.value),
      fallbackCubeFace: fallbackCube?.width ?? null },
    reachFixtures: reachFixtures.views.map(({ fixture, view }) => ({
      id: fixture.id, angleDeg: fixture.angle, meshVisible: view.group.visible,
      atmosphereVisible: view.atmosphere?.visible ?? false,
      ringsVisible: view.rings?.visible ?? false,
    })),
    browserErrors: browserErrors.slice(-8),
    estimatedSectorColorDepthMiB: +(sourcePixels * (controls.bhMode.value === 'panorama' ? 12 : 8) / 1048576).toFixed(1),
    estimatedFallbackCubeColorDepthMiB: fallbackCube ? +(6 * fallbackCube.width ** 2 * 12 / 1048576).toFixed(1) : 0,
    estimatedOutputRGBA8MiB: +(canvas.width * canvas.height * 4 / 1048576).toFixed(1),
    postComposerSizes: [...postPipelines.values()].map(p => [p.width, p.height]),
    lensComposerSizes: [...lensPipelines.values()].map(p => [p.width, p.height]),
    estimatedCachedPostPingPongRGBA16FMiB: +(postColorPixels * 8 / 1048576).toFixed(1),
    maxTextureSize: gl.getParameter(gl.MAX_TEXTURE_SIZE),
    maxRenderbufferSize: gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),
    maxSamples: gl.getParameter(gl.MAX_SAMPLES),
    frameInterval: { rect: stats(timing.frameRect), cyl: stats(timing.frameCyl) },
    cpuSubmission: { rect: stats(timing.rect), cyl: stats(timing.cyl) },
    gpuElapsed: timerExtension ? { rect: stats(timing.gpuRect), cyl: stats(timing.gpuCyl) } : 'timer query unavailable',
    note: 'Memory values are estimates, not measured GPU allocations. CPU time includes draw submission, not GPU completion.',
  };
}
function drawOverlay() {
  const ctx = overlay.getContext('2d');
  ctx.clearRect(0, 0, overlay.width, overlay.height);
  if (!controls.diagnostics.checked || independentDisplay) return;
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
let externalRun = false;
let externallyPaused = false;
function frame(now) {
  try {
    if (externalRun || externallyPaused) { requestAnimationFrame(frame); return; }
    const intervalMs = now - lastFrame;
    const dt = Math.min(0.1, Math.max(0, intervalMs / 1000));
    lastFrame = now;
    if (controls.animate.checked) animationPhase += dt;
    moving.visible=controls.animate.checked;
    if (controls.cameraMotion.checked) motionYawDeg=7*Math.sin(now*0.00025);
    else motionYawDeg=0;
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
$('measureMaterials').addEventListener('click', () => {
  try {
    measurementDisplayed = true;
    const result = { fixture: diagnosticsText(), overlaps: materialOverlapMeasurements() };
    window.__materialMeasurements = result;
    status.textContent = JSON.stringify(result, null, 2);
    renderMode(controls.mode.value);
  } catch (error) { status.textContent = String(error?.stack ?? error); }
});
$('measureReference').addEventListener('click',()=>{
  try {
    measurementDisplayed=true;
    const result={fixture:diagnosticsText(),wideReference:referenceMeasurements()};
    window.__wideReference=result;
    status.textContent=JSON.stringify(result,null,2);
    renderMode(controls.mode.value);
  } catch(error) {status.textContent=String(error?.stack??error);}
});
$('measureInternalGeometry').addEventListener('click',()=>{
  try {
    measurementDisplayed=true;
    const result={fixture:diagnosticsText(),internalGeometry:internalSectorGeometry()};
    window.__internalGeometry=result;
    status.textContent=JSON.stringify(result,null,2);
    renderMode(controls.mode.value);
  } catch(error) {status.textContent=String(error?.stack??error);}
});
$('measureMotion').addEventListener('click',()=>{
  try {
    measurementDisplayed=true;
    const result={fixture:diagnosticsText(),yawSequence:yawSequenceMeasurements()};
    window.__yawSequence=result;
    status.textContent=JSON.stringify(result,null,2);
    renderMode(controls.mode.value);
  } catch(error) {status.textContent=String(error?.stack??error);}
});
$('measureGalaxySweep').addEventListener('click',()=>{
  try {
    measurementDisplayed=true;
    const result={fixture:diagnosticsText(),galaxyCrossings:galaxyCrossingMeasurements()};
    window.__galaxyCrossings=result;
    status.textContent=JSON.stringify(result,null,2);
    renderMode(controls.mode.value);
  } catch(error) {status.textContent=String(error?.stack??error);}
});
$('measureGalaxySources').addEventListener('click',()=>{
  try {
    measurementDisplayed=true;
    const result={fixture:diagnosticsText(),galaxySources:galaxySourceShapes()};
    window.__galaxySources=result;
    status.textContent=JSON.stringify(result,null,2);
    renderMode(controls.mode.value);
  } catch(error) {status.textContent=String(error?.stack??error);}
});
$('measureGalaxySelected').addEventListener('click',()=>{
  try {
    measurementDisplayed=true;
    const result={fixture:diagnosticsText(),galaxySelected:galaxySelectedShape()};
    window.__galaxySelected=result;
    status.textContent=JSON.stringify(result,null,2);
    renderMode(controls.mode.value);
  } catch(error) {status.textContent=String(error?.stack??error);}
});
$('measureComposition').addEventListener('click', () => {
  try {
    measurementDisplayed = true;
    const result = { fixture: diagnosticsText(), bodyFraming: bodyFramingMeasurements() };
    window.__bodyFraming = result;
    status.textContent = JSON.stringify(result, null, 2);
    renderMode(controls.mode.value);
  } catch (error) { status.textContent = String(error?.stack ?? error); }
});
function brightnessStats(pixels, centerRow, halfHeight) {
  const w = canvas.width, h = canvas.height;
  let sum = 0, peak = 0, white = 0, count = 0;
  const values = [];
  for (let y = Math.max(0, centerRow - halfHeight); y <= Math.min(h - 1, centerRow + halfHeight); y++) {
    for (let x = 0; x < w; x++) {
      const k = (y * w + x) * 4;
      const v = 0.2126 * pixels[k] + 0.7152 * pixels[k + 1] + 0.0722 * pixels[k + 2];
      values.push(v);
      sum += v; peak = Math.max(peak, v); count++;
      if (v >= 220) white++;
    }
  }
  values.sort((a, b) => a - b);
  return { rowPhysicalFromBottom: +(centerRow / Number(controls.scale.value)).toFixed(1),
    meanLuma8: +(sum / count).toFixed(2), p99Luma8: +values[Math.ceil(count * 0.99) - 1].toFixed(2),
    peakLuma8: +peak.toFixed(2), pixelsAbove220: white, sampledPixels: count };
}
function brightestLineRow(pixels) {
  const w = canvas.width, h = canvas.height;
  let best = { row: 0, count: -1 };
  for (let y = 0; y < h; y++) {
    let count = 0;
    for (let x = 0; x < w; x++) {
      const k = (y * w + x) * 4;
      if (pixels[k] > 220 && pixels[k + 1] > 220 && pixels[k + 2] > 220) count++;
    }
    if (count > best.count) best = { row: y, count };
  }
  return best;
}
function measurePassBrightness() {
  const original = { post: controls.post.checked, mode: controls.postMode.value,
    bar: controls.referenceBar.checked, diagnostics: controls.diagnostics.checked };
  const results = [];
  controls.diagnostics.checked = false;
  let line;
  try {
    controls.referenceBar.checked = true; setReferenceBarIncluded(true);
    controls.post.checked = true; controls.postMode.value = 'both';
    renderMode(controls.mode.value);
    line = brightestLineRow(outputPixels());
    for (const bar of [true, false]) {
      controls.referenceBar.checked = bar; setReferenceBarIncluded(bar);
      for (const pass of ['raw', 'bloom', 'output', 'both']) {
        controls.post.checked = pass !== 'raw';
        if (pass !== 'raw') controls.postMode.value = pass;
        const start = performance.now();
        renderMode(controls.mode.value);
        const cpuMs = +(performance.now() - start).toFixed(2);
        const pixels = outputPixels();
        results.push({ bar, pass, barInScene: referenceBar.parent === scene, cpuRenderMs: cpuMs,
          line: brightnessStats(pixels, line.row, Math.max(1, Math.round(4 * Number(controls.scale.value)))) });
      }
    }
  } finally {
    controls.post.checked = original.post; controls.postMode.value = original.mode;
    controls.referenceBar.checked = original.bar; setReferenceBarIncluded(original.bar);
    controls.diagnostics.checked = original.diagnostics;
    renderMode(controls.mode.value);
  }
  return { projection: controls.mode.value, view: controls.view.value,
    outputScale: Number(controls.scale.value), lineSearch: line,
    note: 'Luminance is display RGB after each pipeline. Bloom-only omits OutputPass and is not directly colour-equivalent to the other display buffers.',
    results };
}
$('measureBrightness').addEventListener('click', () => {
  try {
    measurementDisplayed = true;
    window.__phase2dBrightness = measurePassBrightness();
    status.textContent = JSON.stringify(window.__phase2dBrightness, null, 2);
  } catch (error) { status.textContent = String(error?.stack ?? error); }
});
window.__phase2dMeasure = measurePassBrightness;
controls.referenceBar.addEventListener('change', () => setReferenceBarIncluded(controls.referenceBar.checked));
function measureHdrSource() {
  if (Number(controls.scale.value) >= 1) throw new Error('HDR source readback is preview-only to bound temporary CPU memory.');
  const old = controls.referenceBar.checked;
  const cfg = layout();
  ensureTargets(cfg); updatePose();
  const sectorIndex = 1;
  const { width, height } = targets[sectorIndex];
  const captures = [];
  try {
    for (const bar of [true, false]) {
      setReferenceBarIncluded(bar);
      for (const pass of ['raw', 'bloom']) {
        const { composer, renderPass } = postPipeline(width, height, pass);
        sectorCamera.quaternion.copy(pose).multiply(yawQuaternion.setFromAxisAngle(up, -centers[sectorIndex]));
        renderPass.scene = scene; renderPass.camera = sectorCamera;
        renderer.setScissorTest(false);
        composer.render();
        const half = new Uint16Array(width * height * 4);
        renderer.readRenderTargetPixels(composer.readBuffer, 0, 0, width, height, half);
        let sum = 0, peak = 0, overOne = 0, active = 0;
        for (let i = 0; i < half.length; i += 4) {
          const r = DataUtils.fromHalfFloat(half[i]);
          const g = DataUtils.fromHalfFloat(half[i + 1]);
          const b = DataUtils.fromHalfFloat(half[i + 2]);
          const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
          if (l > 0.01) active++;
          if (l > 1) overOne++;
          sum += l; peak = Math.max(peak, l);
        }
        captures.push({ bar, pass, sectorIndex, target: [width, height],
          format: 'RGBA16F linear composer readBuffer', meanLinearLuma: +(sum / (width * height)).toFixed(4),
          peakLinearLuma: +peak.toFixed(3), pixelsOverOne: overOne, activePixels: active });
      }
    }
  } finally {
    setReferenceBarIncluded(old);
    renderMode(controls.mode.value);
  }
  return captures;
}
$('measureHdr').addEventListener('click', () => {
  try {
    measurementDisplayed = true;
    window.__phase2dHdr = measureHdrSource();
    status.textContent = JSON.stringify({ hdrSectorSource: window.__phase2dHdr }, null, 2);
  } catch (error) { status.textContent = String(error?.stack ?? error); }
});
async function benchmarkPostCost() {
  const old = { bar: controls.referenceBar.checked, post: controls.post.checked, mode: controls.postMode.value };
  const result = [];
  try {
    controls.post.checked = true; controls.postMode.value = 'both';
    for (const bar of [true, false]) {
      controls.referenceBar.checked = bar; setReferenceBarIncluded(bar);
      renderMode(controls.mode.value);
      const cpu = [], gpu = [], queries = [];
      for (let i = 0; i < 12; i++) {
        const q = timerExtension ? gl.createQuery() : null;
        if (q) gl.beginQuery(timerExtension.TIME_ELAPSED_EXT, q);
        const start = performance.now();
        renderMode(controls.mode.value);
        cpu.push(performance.now() - start);
        if (q) {
          gl.endQuery(timerExtension.TIME_ELAPSED_EXT);
          queries.push(q);
        }
      }
      gl.finish();
      await new Promise(resolve => setTimeout(resolve, 100));
      const disjoint = timerExtension ? !!gl.getParameter(timerExtension.GPU_DISJOINT_EXT) : null;
      let available = 0;
      for (const q of queries) {
        if (gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) {
          available++;
          if (!disjoint) gpu.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6);
        }
        gl.deleteQuery(q);
      }
      result.push({ bar, cpuSubmission: stats(cpu), gpuElapsed: stats(gpu),
        gpuQueriesAvailable: available, gpuDisjoint: disjoint,
        note: 'GPU timer queries cover scene and composition; CPU submission excludes gl.finish and query wait.' });
    }
  } finally {
    controls.referenceBar.checked = old.bar; setReferenceBarIncluded(old.bar);
    controls.post.checked = old.post; controls.postMode.value = old.mode;
    renderMode(controls.mode.value);
  }
  return { outputScale: Number(controls.scale.value), output: [canvas.width, canvas.height],
    sectorTargets: targets.map(t => [t.width, t.height]), samplesPerCondition: 12,
    timerAvailable: !!timerExtension, results: result };
}
$('measurePerformance').addEventListener('click', async () => {
  try {
    measurementDisplayed = true;
    window.__phase2dPerformance = await benchmarkPostCost();
    status.textContent = JSON.stringify(window.__phase2dPerformance, null, 2);
  } catch (error) { status.textContent = String(error?.stack ?? error); }
});
function holeRegion(pixels, angle, diagnostic = false) {
  const cfg = layout(), s = Number(controls.scale.value);
  const cx = (cfg.width * 0.5 + cfg.shift + cfg.focal * rad(angle)) * s;
  // readPixels rows are bottom-up; this is bottom-origin y, not CSS top-origin y.
  const cy = (cfg.height * 0.5 + cfg.focal * Math.tan(rad(Number(controls.bhElevation.value)))) * s;
  const radius = cfg.focal * rad(7) * s;
  let active = 0, bright = 0, brightSum = 0, weightedX = 0, weightedY = 0;
  let sum = 0, max = 0, red = 0, blue = 0, green = 0;
  for (let y = Math.max(0, Math.floor(cy - radius)); y <= Math.min(canvas.height - 1, Math.ceil(cy + radius)); y++) {
    for (let x = Math.max(0, Math.floor(cx - radius)); x <= Math.min(canvas.width - 1, Math.ceil(cx + radius)); x++) {
      if ((x - cx) ** 2 + (y - cy) ** 2 > radius ** 2) continue;
      const k = (y * canvas.width + x) * 4;
      const r = pixels[k], g = pixels[k + 1], b = pixels[k + 2];
      const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      active++; sum += l; max = Math.max(max, l);
      if (l > 90) { bright++; brightSum += l; weightedX += x * l; weightedY += y * l; }
      if (diagnostic && r > 180 && g < 70 && b < 70) red++;
      if (diagnostic && b > 180 && r < 70 && g < 70) blue++;
      if (diagnostic && g > 180 && r < 70 && b < 70) green++;
    }
  }
  return {expectedCenterPhysical:[+(cx / s).toFixed(2), +(cy / s).toFixed(2)],
    meanLuma8: +(sum / active).toFixed(2), peakLuma8: +max.toFixed(2),
    brightPixels: bright, brightCentroidPhysical: brightSum
      ? [+(weightedX / brightSum / s).toFixed(2), +(weightedY / brightSum / s).toFixed(2)] : null,
    diagnosticRed: red, diagnosticBlue: blue, diagnosticGreen: green, sampledPixels: active };
}
function holeImageDifference(first, second, angle) {
  const cfg = layout(), s = Number(controls.scale.value);
  const cx = (cfg.width * 0.5 + cfg.shift + cfg.focal * rad(angle)) * s;
  const cy = (cfg.height * 0.5 + cfg.focal * Math.tan(rad(Number(controls.bhElevation.value)))) * s;
  const radius = cfg.focal * rad(7) * s;
  const differences = [];
  let sum = 0, peak = 0;
  for (let y = Math.max(0, Math.floor(cy - radius)); y <= Math.min(canvas.height - 1, Math.ceil(cy + radius)); y++)
    for (let x = Math.max(0, Math.floor(cx - radius)); x <= Math.min(canvas.width - 1, Math.ceil(cx + radius)); x++) {
      if ((x - cx) ** 2 + (y - cy) ** 2 > radius ** 2) continue;
      const k = (y * canvas.width + x) * 4;
      const d = (Math.abs(first[k] - second[k]) + Math.abs(first[k + 1] - second[k + 1])
        + Math.abs(first[k + 2] - second[k + 2])) / 3;
      differences.push(d); sum += d; peak = Math.max(peak, d);
    }
  differences.sort((a, b) => a - b);
  return {meanRGB: +(sum / differences.length).toFixed(2),
    p95RGB: +differences[Math.ceil(differences.length * .95) - 1].toFixed(2),
    maxRGB: +peak.toFixed(2), samples: differences.length};
}
function measureHoleAt(angle) {
  const original = {mode: controls.bhMode.value, angle: controls.bhAngle.value,
    invalid: controls.bhInvalid.checked, motion: controls.cameraMotion.checked,
    animate: controls.animate.checked};
  controls.cameraMotion.checked = false; controls.animate.checked = false; motionYawDeg = 0;
  controls.bhAngle.value = String(angle);
  const images = {}, regions = {};
  try {
    for (const mode of ['off', 'sector', 'panorama', 'sectorDebug']) {
      controls.bhMode.value = mode; controls.bhInvalid.checked = false;
      renderMode('cyl');
      const pixels = outputPixels();
      regions[mode] = holeRegion(pixels, angle, mode === 'sectorDebug');
      if (mode === 'sector' || mode === 'panorama') images[mode] = pixels;
    }
    controls.bhMode.value = 'panorama'; controls.bhInvalid.checked = true;
    renderMode('cyl');
    regions.panoramaDebug = holeRegion(outputPixels(), angle, true);
    const cfg = layout(), s = Number(controls.scale.value);
    const joins = [-83, -33, 17].map(a => ({angleDeg:a,
      physicalX: +(cfg.width * .5 + cfg.shift + cfg.focal * rad(a)).toFixed(1),
      sector: seamEdgeExcess(images.sector, Math.round((cfg.width * .5 + cfg.shift + cfg.focal * rad(a)) * s)),
      panorama: seamEdgeExcess(images.panorama, Math.round((cfg.width * .5 + cfg.shift + cfg.focal * rad(a)) * s))}));
    return {angleDeg:angle, elevationDeg:Number(controls.bhElevation.value), scale:s, quality:Number(controls.bhQuality.value),
      distanceRadii:Number(controls.bhDistance.value), cubeFace:Number(controls.bhCubeSize.value),
      output:[canvas.width,canvas.height], regions,
      modeDisagreement:holeImageDifference(images.sector,images.panorama,angle), joins};
  } finally {
    controls.bhMode.value = original.mode; controls.bhAngle.value = original.angle;
    controls.bhInvalid.checked = original.invalid;
    controls.cameraMotion.checked = original.motion; controls.animate.checked = original.animate;
    renderMode(controls.mode.value);
  }
}
$('measureBlackHole').addEventListener('click', () => {
  try { measurementDisplayed = true;
    window.__phase2eHole = measureHoleAt(Number(controls.bhAngle.value));
    status.textContent = JSON.stringify(window.__phase2eHole,null,2);
  } catch(error) {status.textContent=String(error?.stack??error);}
});
$('measureBlackHoleMotion').addEventListener('click', () => {
  try { measurementDisplayed = true;
    const angles = [12,13,14,15,16,17,18,19,20,21,22];
    window.__phase2eMotion = {angles: angles.map(a => measureHoleAt(a))};
    status.textContent = JSON.stringify(window.__phase2eMotion,null,2);
  } catch(error) {status.textContent=String(error?.stack??error);}
});
async function benchmarkHole() {
  const original = {mode:controls.bhMode.value, invalid:controls.bhInvalid.checked};
  const results=[];
  const samples=Number(controls.scale.value)>=1?4:10;
  try {
    controls.bhInvalid.checked=false;
    for(const mode of ['off','sector','panorama']) {
      controls.bhMode.value=mode;
      renderMode('cyl');
      const cpu=[],gpu=[],queries=[];
      for(let i=0;i<samples;i++) {
        const q=timerExtension?gl.createQuery():null;
        if(q)gl.beginQuery(timerExtension.TIME_ELAPSED_EXT,q);
        const start=performance.now();renderMode('cyl');cpu.push(performance.now()-start);
        if(q){gl.endQuery(timerExtension.TIME_ELAPSED_EXT);queries.push(q);}
      }
      gl.finish();await new Promise(resolve=>setTimeout(resolve,100));
      const disjoint=timerExtension?!!gl.getParameter(timerExtension.GPU_DISJOINT_EXT):null;
      let available=0;
      for(const q of queries){if(gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE)){
        available++;if(!disjoint)gpu.push(gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6);
      }gl.deleteQuery(q);}
      results.push({mode,cpuSubmission:stats(cpu),gpuElapsed:stats(gpu),
        gpuQueriesAvailable:available,gpuDisjoint:disjoint,
        sceneSubmissions:mode==='panorama'?centers.length+6:centers.length,
        sourceTargets:targets.map(t=>[t.width,t.height,t.texture.type]),
        cubeFace:mode==='panorama'?fallbackCube?.width:null});
    }
  } finally {controls.bhMode.value=original.mode;controls.bhInvalid.checked=original.invalid;renderMode(controls.mode.value);}
  return {scale:Number(controls.scale.value),output:[canvas.width,canvas.height],samplesPerMode:samples,results};
}
$('measureBlackHoleGpu').addEventListener('click',async()=>{
  try {measurementDisplayed=true;window.__phase2eGpu=await benchmarkHole();
    status.textContent=JSON.stringify(window.__phase2eGpu,null,2);
  }catch(error){status.textContent=String(error?.stack??error);}
});
function sampleLeftSeamStages() {
  if (Number(controls.scale.value)!==1 || independentDisplay)
    throw new Error('Use the full 100% physical-pixel context for this HDR seam measurement.');
  const original={mode:controls.bhMode.value,stage:controls.lensPass.value,guard:controls.bloomGuard.value};
  const cases=[];
  const luminance=v=>.2126*v[0]+.7152*v[1]+.0722*v[2];
  try {
    controls.bhMode.value='panorama';
    for(const guard of [0,128]) for(const stage of ['raw','bloom','output','both']) {
      controls.bloomGuard.value=String(guard);
      controls.lensPass.value=stage;
      collectSeamSource={};
      renderMode('cyl');
      const source=collectSeamSource;
      collectSeamSource=null;
      if(!source.left||!source.primary)throw new Error('Left/primary HDR seam source unavailable');
      const data=outputPixels();
      const rows=[];
      for(let r=0;r<550;r++) {
        const y=1349-r;
        const l=source.left.rows[r].pixels,p=source.primary.rows[r].pixels;
        const display=[];
        for(const x of [3838,3839,3840,3841]) {
          const k=((2160-1-y)*canvas.width+x)*4;
          display.push([data[k],data[k+1],data[k+2]]);
        }
        const hdr=[l[0],l[1],p[0],p[1]];
        const impulse=values=>Math.max(0,Math.abs(luminance(values[1])-luminance(values[2]))-
          (Math.abs(luminance(values[0])-luminance(values[1]))+
           Math.abs(luminance(values[2])-luminance(values[3])))/2);
        rows.push({y,hdrRGB:hdr,displayRGB:display,hdrImpulse:impulse(hdr),displayImpulse:impulse(display)});
      }
      const summarize=field=>({mean:+(rows.reduce((s,v)=>s+v[field],0)/rows.length).toFixed(4),
        max:+Math.max(...rows.map(v=>v[field])).toFixed(4),
        rowsOver20:field==='displayImpulse'?rows.filter(v=>v[field]>20).length:null});
      cases.push({stage,guard,sourceFormat:source.left.format,
        sourceTargetLeft:source.left.target,sourceTargetPrimary:source.primary.target,
        hdrImpulse:summarize('hdrImpulse'),displayImpulse:summarize('displayImpulse'),
        rowsAt:[900,950,1000,1050,1080,1100,1150,1200,1250].map(y=>rows.find(v=>v.y===y)),
        allRows:rows});
    }
    return {absoluteSeamX:3840,virtualYRange:[800,1349],sourceCentersDeg:centers.map(c=>+deg(c).toFixed(3)),
      cameraYawDeg:Number(controls.yaw.value),cameraRollDeg:Number(controls.roll.value),
      blackHoleAngleDeg:Number(controls.bhAngle.value),cases,
      note:'Raw and bloom source RGB are linear HDR half floats. Output and both source RGB are OutputPass-encoded; compare impulses within, not between, transfer functions. Final display RGB is 8-bit in every case.'};
  } finally {
    collectSeamSource=null;
    controls.bhMode.value=original.mode;controls.lensPass.value=original.stage;
    controls.bloomGuard.value=original.guard;renderMode(controls.mode.value);
  }
}
$('measureLeftSeam').addEventListener('click',()=>{
  try{measurementDisplayed=true;window.__phase2gSeam=sampleLeftSeamStages();
    status.textContent=JSON.stringify(window.__phase2gSeam,null,2);
  }catch(error){status.textContent=String(error?.stack??error);}
});
controls.capture.addEventListener('click', () => {
  renderMode(controls.mode.value);
  const a = document.createElement('a');
  a.href = canvas.toDataURL('image/png');
  a.download = 'reach-panorama-' + controls.mode.value + '-' + controls.view.value
    + '-' + controls.scale.value + '.png';
  a.click();
});
$('captureData').addEventListener('click', () => {
  try {
    renderMode(controls.mode.value);
    measurementDisplayed = true;
    status.textContent = canvas.toDataURL('image/png');
  } catch (error) { status.textContent = String(error?.stack ?? error); }
});
window.__prototypeStatus = () => diagnosticsText();
window.__prototypeMeasure = () => { controls.measure.click(); return window.__prototypeMeasurements; };
controls.galaxyShader.addEventListener('change', () => setGalaxyShader(controls.galaxyShader.value));
controls.galaxyDistance.addEventListener('change', () => reachFixtures.setGalaxyDistance(Number(controls.galaxyDistance.value)));
for (const element of [controls.mode, controls.view, controls.scale, controls.focal, controls.post, controls.postMode, controls.lensPass, controls.bloomGuard, controls.referenceBar, controls.sectorMsaa, controls.sourceScale, controls.cameraMotion,
  controls.bhMode, controls.bhAngle, controls.bhElevation, controls.bhDistance, controls.bhQuality, controls.bhCubeSize, controls.bhInvalid,
  controls.galaxyShader, controls.galaxyDistance,
  controls.yaw, controls.roll, controls.diagnostics, controls.animate]) {
  element.addEventListener('change', () => {
    measurementDisplayed = false;
    for (const key of ['rect', 'cyl', 'gpuRect', 'gpuCyl', 'frameRect', 'frameCyl']) timing[key].length = 0;
  });
}
function configureFixture(values) {
  const fields = ['mode', 'view', 'scale', 'focal', 'yaw', 'roll', 'lensPass', 'bloomGuard', 'bhMode', 'bhAngle',
    'bhElevation', 'bhDistance', 'bhQuality', 'bhCubeSize', 'galaxyShader', 'galaxyDistance'];
  for (const key of fields) if (values[key] !== undefined && (key !== 'view' || !independentDisplay))
    controls[key].value = String(values[key]);
  controls.animate.checked = !!values.animate;
  controls.cameraMotion.checked = !!values.cameraMotion;
  controls.bhFaces.checked = !!values.bhFaces;
  controls.diagnostics.checked = !!values.diagnostics && !independentDisplay;
  setGalaxyShader(controls.galaxyShader.value);
  reachFixtures.setGalaxyDistance(Number(controls.galaxyDistance.value));
  renderMode(controls.mode.value);
  return diagnosticsText();
}
function detailedStats(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const at = q => sorted[Math.ceil(q * sorted.length) - 1];
  return { samples: values.length, mean: +(values.reduce((a,b) => a+b,0)/values.length).toFixed(3),
    p50: +at(.5).toFixed(3), p95: +at(.95).toFixed(3), p99: +at(.99).toFixed(3),
    worst: +sorted[sorted.length-1].toFixed(3) };
}
async function benchmarkDisplay({warmup = 60, frames = 300, repeats = 2} = {}) {
  if (frames < 300 || repeats < 2) throw new Error('Phase 2F requires 300 frames and two runs');
  const priorPaused = externallyPaused;
  externalRun = true;
  externallyPaused = true;
  const runs = [];
  try {
    for (let run = 0; run < repeats; run++) {
      const intervals = [], cpu = [], queries = [];
      let previous = null;
      for (let i = -warmup; i < frames; i++) {
        const time = await new Promise(resolve => requestAnimationFrame(resolve));
        const timed = i >= 0;
        if (timed && previous !== null) intervals.push(time - previous);
        if (timed) previous = time;
        const query = timed && i % 10 === 0 && timerExtension ? gl.createQuery() : null;
        if (query) gl.beginQuery(timerExtension.TIME_ELAPSED_EXT, query);
        const start = performance.now();
        renderMode(controls.mode.value);
        if (timed) cpu.push(performance.now() - start);
        if (query) { gl.endQuery(timerExtension.TIME_ELAPSED_EXT); queries.push(query); }
      }
      gl.finish();
      const disjoint = timerExtension ? !!gl.getParameter(timerExtension.GPU_DISJOINT_EXT) : null;
      const gpu = [];
      let available = 0;
      for (const query of queries) {
        if (gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) {
          available++;
          if (!disjoint) gpu.push(gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6);
        }
        gl.deleteQuery(query);
      }
      runs.push({frameIntervalMs:detailedStats(intervals),cpuSubmissionMs:detailedStats(cpu),
        gpuElapsedMs:detailedStats(gpu),gpuQueriesAvailable:available,gpuDisjoint:disjoint});
    }
    return {display:independentDisplay?.id ?? controls.view.value,
      output:[canvas.width,canvas.height],warmup,frames,repeats,
      sceneSubmissions:controls.mode.value === 'rect' ? layout().displays.length
        : centers.length + (controls.bhMode.value === 'panorama' ? 6 : 0),
      sectorCentersDeg:centers.map(c => +deg(c).toFixed(2)),
      fixture:diagnosticsText(),runs};
  } finally { externallyPaused = priorPaused; externalRun = false; }
}
window.addEventListener('message', async event => {
  if (event.origin !== location.origin || event.data?.phase !== '2f') return;
  const { id, command, values } = event.data;
  try {
    let result;
    if (command === 'configure') result = configureFixture(values ?? {});
    else if (command === 'pause') { externallyPaused = !!values; result = diagnosticsText(); }
    else if (command === 'status') result = diagnosticsText();
    else if (command === 'capture') {
      renderMode(controls.mode.value);
      result = { image: canvas.toDataURL('image/png'), fixture: diagnosticsText() };
    } else if (command === 'benchmark') result = await benchmarkDisplay(values);
    else throw new Error('Unknown Phase 2F command');
    event.source.postMessage({phase:'2f', id, result},event.origin);
  } catch (error) {
    event.source.postMessage({phase:'2f', id, error:String(error?.stack ?? error)},event.origin);
  }
});
requestAnimationFrame(frame);
