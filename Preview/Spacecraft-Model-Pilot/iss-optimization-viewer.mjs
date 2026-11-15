import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

const panels = ['original', 'optimized', 'current'].map((id) => makePanel(document.getElementById(id)));
const variantSelect = document.getElementById('variant');
const lightSelect = document.getElementById('light');
const metricsElement = document.getElementById('metrics');
const ktx2 = new KTX2Loader().setTranscoderPath('/node_modules/three/examples/jsm/libs/basis/').detectSupport(panels[0].renderer);
const draco = new DRACOLoader().setDecoderPath('/node_modules/three/examples/jsm/libs/draco/gltf/');
const loader = new GLTFLoader().setKTX2Loader(ktx2).setDRACOLoader(draco);
let view = 'three-quarter';
let loadGeneration = 0;
let syncing = false;
const presets = {
  'three-quarter': { direction: [1, 0.65, 1], distance: 5.3, target: [0, 0, 0] },
  front: { direction: [0, 0, 1], distance: 5.3, target: [0, 0, 0] },
  rear: { direction: [0, 0, -1], distance: 5.3, target: [0, 0, 0] },
  modules: { direction: [0.35, 0.25, 1], distance: 1.65, target: [0, 0, 0] },
  arrays: { direction: [0.1, 0.5, 1], distance: 3.2, target: [0, 0, 0] },
};

function makePanel(element) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#101b2b');
  const camera = new THREE.PerspectiveCamera(40, 1, 0.01, 100);
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  element.prepend(renderer.domElement);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.minDistance = 0.4;
  controls.maxDistance = 30;
  const ambient = new THREE.AmbientLight(0xffffff, 1.6);
  const key = new THREE.DirectionalLight(0xffffff, 2.3);
  key.position.set(4, 6, 8);
  scene.add(ambient, key);
  const panel = { element, scene, camera, renderer, controls, ambient, key, model: null, loadMs: null, renderSamples: [] };
  controls.addEventListener('change', () => {
    if (syncing) return;
    syncing = true;
    for (const other of panels || []) {
      if (other === panel) continue;
      other.camera.position.copy(camera.position);
      other.camera.quaternion.copy(camera.quaternion);
      other.controls.target.copy(controls.target);
      other.controls.update();
    }
    syncing = false;
  });
  new ResizeObserver(() => {
    const width = element.clientWidth, height = element.clientHeight;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }).observe(element);
  return panel;
}

function setLight(next = lightSelect.value) {
  lightSelect.value = next;
  for (const panel of panels) {
    const space = next === 'space';
    panel.ambient.intensity = space ? 0.18 : 1.6;
    panel.key.intensity = space ? 3.5 : 2.3;
    panel.key.position.set(space ? -5 : 4, space ? 3 : 6, space ? 10 : 8);
  }
}

function setView(next) {
  view = next;
  document.querySelectorAll('[data-view]').forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.view === view)));
  const preset = presets[next];
  syncing = true;
  for (const panel of panels) {
    panel.camera.position.set(...preset.direction).normalize().multiplyScalar(preset.distance);
    panel.camera.up.set(0, 1, 0);
    panel.controls.target.set(...preset.target);
    panel.controls.update();
  }
  syncing = false;
}

function disposeModel(root) {
  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();
  root.traverse((object) => {
    if (object.geometry) geometries.add(object.geometry);
    for (const material of Array.isArray(object.material) ? object.material : object.material ? [object.material] : []) {
      materials.add(material);
      for (const value of Object.values(material)) if (value?.isTexture) textures.add(value);
    }
  });
  for (const geometry of geometries) geometry.dispose();
  for (const material of materials) material.dispose();
  for (const texture of textures) texture.dispose();
}

async function load(url, panel, label, generation) {
  panel.element.querySelector('.status').textContent = `Loading ${label}...`;
  const start = performance.now();
  try {
    const gltf = await loader.loadAsync(url);
    if (generation !== loadGeneration && panel === panels[1]) return;
    if (panel.model) {
      panel.scene.remove(panel.model);
      disposeModel(panel.model);
    }
    const model = gltf.scene;
    const bounds = new THREE.Box3().setFromObject(model);
    if (bounds.isEmpty()) throw new Error('No renderable geometry');
    const center = bounds.getCenter(new THREE.Vector3());
    const radius = bounds.getBoundingSphere(new THREE.Sphere()).radius;
    const fit = new THREE.Group();
    model.position.sub(center);
    fit.scale.setScalar(1 / Math.max(radius, 1e-9));
    fit.add(model);
    panel.model = fit;
    panel.scene.add(fit);
    panel.loadMs = performance.now() - start;
    panel.renderSamples = [];
    panel.element.querySelector('.status').textContent = `${label} | load ${panel.loadMs.toFixed(0)} ms`;
    updateMetrics();
  } catch (error) {
    panel.element.querySelector('.status').textContent = `${label} failed: ${error.message}`;
    console.error(error);
  }
}

function updateMetrics() {
  metricsElement.textContent = panels.map((panel, index) => {
    const samples = panel.renderSamples;
    const average = samples.length ? samples.reduce((sum, value) => sum + value, 0) / samples.length : 0;
    const info = panel.renderer.info;
    return `${['Original', 'Optimized', 'Current'][index]}: load ${panel.loadMs?.toFixed(0) ?? '...'} ms | draw calls ${info.render.calls} | triangles drawn ${info.render.triangles} | renderer geometries ${info.memory.geometries} | textures ${info.memory.textures} | CPU render submission ${average.toFixed(2)} ms avg (${samples.length} frames)`;
  }).join('\n') + `\nGPU compressed texture support: ${panels[0].renderer.getContext().getSupportedExtensions().filter((name) => /compressed_texture|texture_compression/.test(name)).join(', ') || 'none reported'}.\nCPU render submission excludes asynchronous GPU execution. Three.js texture counts are resource counts, not VRAM bytes.`;
}

async function loadVariant(next = variantSelect.value) {
  variantSelect.value = next;
  const generation = ++loadGeneration;
  document.getElementById('variant-title').textContent = `Optimized NASA ISS | ${variantSelect.selectedOptions[0].textContent}`;
  await load(`/pilot/variants/${next}.glb`, panels[1], variantSelect.selectedOptions[0].textContent, generation);
}

async function capture() {
  if (panels.some((panel) => !panel.model)) return;
  const width = 1100, height = 720;
  const canvas = document.createElement('canvas');
  canvas.width = width * panels.length;
  canvas.height = height + 58;
  const context = canvas.getContext('2d');
  const labels = ['Original NASA VTAD ISS', `Optimized NASA ISS | ${variantSelect.selectedOptions[0].textContent}`, 'Current Universe ISS'];
  for (const [index, panel] of panels.entries()) {
    const oldWidth = panel.element.clientWidth;
    const oldHeight = panel.element.clientHeight;
    const oldPixelRatio = panel.renderer.getPixelRatio();
    const oldAspect = panel.camera.aspect;
    const oldPosition = panel.camera.position.clone();
    const captureZoom = { 'three-quarter': 0.44, front: 0.44, rear: 0.44, modules: 0.46, arrays: 1 }[view];
    panel.renderer.setPixelRatio(1);
    panel.renderer.setSize(width, height, false);
    panel.camera.aspect = width / height;
    panel.camera.updateProjectionMatrix();
    panel.camera.position.sub(panel.controls.target).multiplyScalar(captureZoom).add(panel.controls.target);
    panel.renderer.render(panel.scene, panel.camera);
    context.drawImage(panel.renderer.domElement, width * index, 0, width, height);
    panel.renderer.setPixelRatio(oldPixelRatio);
    panel.renderer.setSize(oldWidth, oldHeight, false);
    panel.camera.position.copy(oldPosition);
    panel.camera.aspect = oldAspect;
    panel.camera.updateProjectionMatrix();
  }
  context.fillStyle = '#0c1725';
  context.fillRect(0, height, canvas.width, 58);
  context.fillStyle = '#ecf4ff';
  context.font = '20px system-ui';
  labels.forEach((label, index) => context.fillText(label, width * index + 16, height + 25));
  context.font = '15px system-ui';
  context.fillText(`${view} | ${lightSelect.value} light | matched scale, camera and framing`, 16, height + 48);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  const filename = `iss-opt-${view}-${lightSelect.value}.png`;
  const response = await fetch(`/capture/${filename}`, { method: 'POST', body: blob });
  panels[1].element.querySelector('.status').textContent = response.ok ? `Saved screenshots/${filename}` : `Capture failed: HTTP ${response.status}`;
}

variantSelect.addEventListener('change', () => loadVariant());
lightSelect.addEventListener('change', () => setLight());
document.querySelectorAll('[data-view]').forEach((button) => button.addEventListener('click', () => setView(button.dataset.view)));
document.getElementById('capture').addEventListener('click', capture);
let frame = 0;
function animate() {
  requestAnimationFrame(animate);
  for (const panel of panels) {
    panel.controls.update();
    const start = performance.now();
    panel.renderer.render(panel.scene, panel.camera);
    if (panel.model) {
      panel.renderSamples.push(performance.now() - start);
      if (panel.renderSamples.length > 120) panel.renderSamples.shift();
    }
  }
  if (++frame % 60 === 0) updateMetrics();
}
setLight();
setView(view);
load('/pilot/originals/nasa-vtad-iss-stationary.glb', panels[0], 'Original NASA ISS', 0);
loadVariant();
load('/baseline/iss.glb', panels[2], 'Current Universe ISS', 0);
animate();
window.issPilot = { setView, setLight, setVariant: loadVariant, capture, getStatus: () => panels.map((panel) => panel.element.querySelector('.status').textContent), metrics: () => panels.map((panel) => ({ loadMs: panel.loadMs, renderCalls: panel.renderer.info.render.calls, trianglesDrawn: panel.renderer.info.render.triangles, textures: panel.renderer.info.memory.textures, geometries: panel.renderer.info.memory.geometries, cpuRenderMs: panel.renderSamples.reduce((a, b) => a + b, 0) / (panel.renderSamples.length || 1) })) };
