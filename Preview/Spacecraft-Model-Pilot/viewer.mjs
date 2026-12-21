import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

const craftSelect = document.querySelector('#craft');
const lightSelect = document.querySelector('#light');
const panels = ['candidate', 'baseline'].map((id) => makePanel(document.getElementById(id)));
const draco = new DRACOLoader().setDecoderPath('/node_modules/three/examples/jsm/libs/draco/gltf/');
const loader = new GLTFLoader().setDRACOLoader(draco);
let craft = 'jwst-b';
let view = 'front';
let generation = 0;

function makePanel(element) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#101927');
  const camera = new THREE.PerspectiveCamera(40, 1, 0.01, 1000);
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  element.prepend(renderer.domElement);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.minDistance = 1.5;
  controls.maxDistance = 50;
  const ambient = new THREE.AmbientLight(0xffffff, 1.6);
  const key = new THREE.DirectionalLight(0xffffff, 2.3);
  key.position.set(4, 6, 8);
  scene.add(ambient, key);
  const panel = { element, scene, camera, renderer, controls, ambient, key, model: null };
  new ResizeObserver(() => {
    const width = element.clientWidth, height = element.clientHeight;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }).observe(element);
  return panel;
}

function setLight() {
  for (const panel of panels) {
    const space = lightSelect.value === 'space';
    panel.ambient.intensity = space ? 0.18 : 1.6;
    panel.key.intensity = space ? 3.5 : 2.3;
    panel.key.position.set(space ? -5 : 4, space ? 3 : 6, space ? 10 : 8);
  }
}

function setView(next) {
  view = next;
  document.querySelectorAll('[data-view]').forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.view === view)));
  const direction = craft === 'iss'
    ? { front: [0, 0, 1], rear: [0, 0, -1], 'three-quarter': [1, 0.7, 1], side: [1, 0, 0] }[view]
    : { front: [1, 0, 0], rear: [-1, 0, 0], 'three-quarter': [1, 0.7, 1], side: [0, 0, 1] }[view];
  for (const panel of panels) {
    panel.camera.position.set(...direction).normalize().multiplyScalar(craft === 'iss' ? 5.5 : view === 'side' ? 3.9 : 2.8);
    panel.camera.up.set(0, 1, 0);
    panel.controls.target.set(0, 0, 0);
    panel.controls.update();
  }
}

async function load(url, panel, label, token) {
  panel.element.querySelector('.status').textContent = `Loading ${label}...`;
  try {
    const gltf = await loader.loadAsync(url);
    if (token !== generation) return;
    if (panel.model) panel.scene.remove(panel.model);
    const model = gltf.scene;
    const bounds = new THREE.Box3().setFromObject(model);
    if (bounds.isEmpty()) throw new Error('The scene has no renderable geometry.');
    const center = bounds.getCenter(new THREE.Vector3());
    const radius = bounds.getBoundingSphere(new THREE.Sphere()).radius;
    const fit = new THREE.Group();
    model.position.sub(center);
    if (craft === 'jwst-b' && panel === panels[0]) model.rotation.y = Math.PI / 2;
    fit.scale.setScalar(1 / Math.max(radius, 1e-9));
    fit.add(model);
    panel.model = fit;
    panel.scene.add(fit);
    panel.element.querySelector('.status').textContent = `${label} loaded | ${gltf.scene.children.length} root objects`;
    setView(view);
  } catch (error) {
    panel.element.querySelector('.status').textContent = `${label} failed: ${error.message}`;
    console.error(error);
  }
}

function loadCraft() {
  craft = craftSelect.value;
  const token = ++generation;
  document.querySelector('#baseline-title').textContent = craft === 'iss' ? 'Current Universe ISS asset' : 'JWST Model A baseline';
  const labels = craft === 'iss'
    ? { front: 'Front (+Z)', 'three-quarter': 'Three-quarter', side: 'Side (+X)', rear: 'Rear (-Z)' }
    : { front: 'Mirror front', 'three-quarter': 'Three-quarter', side: 'Sunshield side', rear: 'Rear structure' };
  document.querySelectorAll('[data-view]').forEach((button) => { button.textContent = labels[button.dataset.view]; });
  for (const panel of panels) {
    if (panel.model) panel.scene.remove(panel.model);
    panel.model = null;
  }
  load(`/pilot/working/${craft}.glb`, panels[0], craft === 'jwst-b' ? 'NASA Model B' : 'NASA candidate', token);
  load(`/baseline/${craft === 'iss' ? 'iss' : 'jwst'}.glb`, panels[1], craft === 'iss' ? 'Universe ISS baseline' : 'Model A baseline', token);
}

craftSelect.addEventListener('change', loadCraft);
lightSelect.addEventListener('change', setLight);
document.querySelectorAll('[data-view]').forEach((button) => button.addEventListener('click', () => setView(button.dataset.view)));
async function capture(compare) {
  if (!panels[0].model || (compare && !panels[1].model)) return;
  for (const panel of panels) panel.renderer.render(panel.scene, panel.camera);
  const source = panels[0].renderer.domElement;
  let canvas = source;
  if (compare) {
    const baseline = panels[1].renderer.domElement;
    canvas = document.createElement('canvas');
    canvas.width = source.width + baseline.width;
    canvas.height = Math.max(source.height, baseline.height);
    const context = canvas.getContext('2d');
    context.drawImage(source, 0, 0);
    context.drawImage(baseline, source.width, 0);
    context.fillStyle = '#07101acc';
    context.fillRect(0, 0, canvas.width, 38);
    context.fillStyle = '#e4edf8';
    context.font = '20px system-ui';
    context.fillText(craft === 'jwst-b' ? 'NASA Model B' : 'NASA candidate', 14, 26);
    context.fillText(craft === 'iss' ? 'Current Universe ISS' : 'NASA Model A baseline', source.width + 14, 26);
  }
  const file = `${craft}-${view}-${lightSelect.value}${compare ? '-compare' : ''}.png`;
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  const response = await fetch(`/capture/${file}`, { method: 'POST', body: blob });
  panels[0].element.querySelector('.status').textContent = response.ok ? `Saved screenshots/${file}` : `Screenshot failed: HTTP ${response.status}`;
}

document.querySelector('#capture').addEventListener('click', () => capture(false));
document.querySelector('#capture-compare').addEventListener('click', () => capture(true));

function animate() {
  requestAnimationFrame(animate);
  for (const panel of panels) {
    panel.controls.update();
    panel.renderer.render(panel.scene, panel.camera);
  }
}

setLight();
setView(view);
loadCraft();
animate();
window.pilot = { setCraft(value) { craftSelect.value = value; loadCraft(); }, setView, setLight(value) { lightSelect.value = value; setLight(); }, getStatus() { return panels.map((p) => p.element.querySelector('.status').textContent); } };
