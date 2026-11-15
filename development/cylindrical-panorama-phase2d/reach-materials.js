import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Matrix3, Points,
  Quaternion, Scene, ShaderMaterial, SphereGeometry, Vector3, Vector4,
} from 'three';
import { BodyView } from '../../src/render/BodyRenderer.ts';
import { CelestialBody } from '../../src/core/CelestialBody.ts';
import { SOLAR_SYSTEM } from '../../src/data/solarSystem.ts';
import { Shaders } from '../../src/render/shaders/index.ts';
import { SKY_RADIUS_KM } from '../../src/core/constants.ts';
import { GalaxySprites } from '../../src/render/GalaxySprites.ts';

// All objects are deterministic, camera-relative fixtures. No production
// journey, catalogue, imagery loader, or host state is opened.
const deg = value => value * Math.PI / 180;
const position = (angle, elevation, distance) => new Vector3(
  Math.sin(deg(angle)) * Math.cos(deg(elevation)),
  Math.sin(deg(elevation)),
  -Math.cos(deg(angle)) * Math.cos(deg(elevation)),
).multiplyScalar(distance);

export function installReachMaterials(scene) {
  const sphere = new SphereGeometry(1, 64, 48);
  const camera = { quaternion: new Quaternion() };
  const sun = new Vector3(700000, 300000, -300000);
  const white = new Vector3(1, 1, 1);
  const settings = { atmospheres: true, clouds: true, rings: true, shadows: false, imagery: false };
  const fixtures = [
    // Earth covers the left/primary monitor seam (about -38 degrees).
    { id: 'earth', angle: -38, elevation: -4, angularRadius: 0.078 },
    // Saturn's ring extends across the -33 degree internal sector boundary.
    { id: 'saturn', angle: -33, elevation: -3, angularRadius: 0.050 },
    { id: 'mars', angle: 31, elevation: -7, angularRadius: 0.038 },
    // Venus atmosphere spans the -83 degree sector-selection boundary.
    { id: 'venus', angle: -83, elevation: 5, angularRadius: 0.040 },
  ];
  const views = [];
  for (const fixture of fixtures) {
    const data = SOLAR_SYSTEM.find(item => item.id === fixture.id);
    const body = new CelestialBody(data);
    const distance = body.radius / fixture.angularRadius;
    body.position.copy(position(fixture.angle, fixture.elevation, distance));
    const view = new BodyView(body, sphere, 695700, 1, { mode: 'procedural', assets: [] });
    view.addTo(scene);
    // The real BodyView update path sets lighting, cloud, atmosphere, ring,
    // camera-relative positions, visibility, and material uniforms.
    view.update(new Vector3(), camera.quaternion, camera, 2160, deg(50),
      sun, 695700, white, 1234, settings);
    views.push({ fixture, body, view });
  }

  // Production star-point vertex and fragment shaders with a small fixed
  // parsec-space catalogue. This exercises point size and additive blending.
  const starCount = 280;
  const positions = new Float32Array(starCount * 3);
  const colors = new Float32Array(starCount * 3);
  const absMags = new Float32Array(starCount);
  const indices = new Float32Array(starCount);
  let seed = 0x57a12;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < starCount; i++) {
    const p = position(-140 + 230 * random(), -27 + 54 * random(), 8 + 12 * random());
    positions.set(p.toArray(), i * 3);
    colors.set([0.6 + 0.4 * random(), 0.7 + 0.3 * random(), 1], i * 3);
    absMags[i] = -2 + 3 * random();
    indices[i] = i;
  }
  const starGeometry = new BufferGeometry();
  starGeometry.setAttribute('position', new BufferAttribute(positions, 3));
  starGeometry.setAttribute('color', new BufferAttribute(colors, 3));
  starGeometry.setAttribute('absMag', new BufferAttribute(absMags, 1));
  starGeometry.setAttribute('starIndex', new BufferAttribute(indices, 1));
  const starMaterial = new ShaderMaterial({
    vertexShader: Shaders.starsVert, fragmentShader: Shaders.pointsFrag,
    defines: { STAR_POINTS: 1, QUADRATIC_STAR_POINTS: 1 },
    uniforms: {
      uCamPc: { value: new Vector3() }, uPixelRatio: { value: 1 },
      uSkyRadius: { value: SKY_RADIUS_KM }, uHideIndex: { value: -1 },
      uReachTargetIndex: { value: -1 }, uReachSecondIndex: { value: -1 },
      uReachTargetOpacity: { value: 1 }, uReachSecondOpacity: { value: 1 },
      uReachTargetDirection: { value: new Vector3() },
      uReachSecondDirection: { value: new Vector3() },
      uReachTargetMaxPx: { value: 30 }, uMagLimit: { value: 8.5 },
      uSoftness: { value: 0 },
    },
    transparent: true, blending: AdditiveBlending, depthWrite: false,
  });
  const stars = new Points(starGeometry, starMaterial);
  stars.frustumCulled = false;
  stars.renderOrder = -10;
  scene.add(stars);

  // Production nebula cloud shader pair on a deterministic synthetic point
  // geometry. The material and sizing math are production code; the source
  // photograph sampling and LOD handoff are deliberately out of scope here.
  const nebulaCount = 1000;
  const nebulaPositions = new Float32Array(nebulaCount * 3);
  const nebulaColors = new Float32Array(nebulaCount * 3);
  const nebulaWeights = new Float32Array(nebulaCount);
  const nebulaSizes = new Float32Array(nebulaCount);
  for (let i = 0; i < nebulaCount; i++) {
    nebulaPositions.set([(random() - 0.5) * 1.4, (random() - 0.5) * 0.9, (random() - 0.5) * 0.35], i * 3);
    nebulaColors.set([0.15 + 0.3 * random(), 0.25 + 0.35 * random(), 0.7 + 0.3 * random()], i * 3);
    nebulaWeights[i] = 0.5 + random();
    nebulaSizes[i] = 0.6 + random();
  }
  const nebulaGeometry = new BufferGeometry();
  nebulaGeometry.setAttribute('position', new BufferAttribute(nebulaPositions, 3));
  nebulaGeometry.setAttribute('color', new BufferAttribute(nebulaColors, 3));
  nebulaGeometry.setAttribute('weight', new BufferAttribute(nebulaWeights, 1));
  nebulaGeometry.setAttribute('size', new BufferAttribute(nebulaSizes, 1));
  const nebulaMaterial = new ShaderMaterial({
    vertexShader: Shaders.nebulaCloudVert, fragmentShader: Shaders.pointsFrag,
    uniforms: {
      uBasis: { value: new Matrix3() }, uCenterRel: { value: position(10, 12, 10) },
      uPixelRatio: { value: 1 }, uSkyRadius: { value: SKY_RADIUS_KM * 0.985 },
      uPxPerRad: { value: 2316 }, uBlobRadius: { value: 0.04 },
      uAlpha: { value: 0.3 }, uFade: { value: 1 }, uMaxPx: { value: 90 },
      uSoftness: { value: 1 }, uTint: { value: new Vector4() },
    },
    transparent: true, blending: AdditiveBlending, depthWrite: false,
  });
  const nebula = new Points(nebulaGeometry, nebulaMaterial);
  nebula.frustumCulled = false;
  nebula.renderOrder = -11;
  scene.add(nebula);
  // Instantiate the actual analytic galaxy sprite class with one fixed local
  // catalogue entry. Its material, uniforms, and draw path are production code.
  const galaxySource = {
    count: 1, catalogCount: 1,
    positions: new Float32Array(position(40, -12, 15).toArray()),
    radius: new Float32Array([1]), absMag: new Float32Array([-7]),
    type: new Uint8Array([2]), seed: new Uint32Array([1701]),
    normal: new Float32Array([0, 0, 1]), major: new Float32Array([1, 0, 0]),
    axisRatio: new Float32Array([0.2]), arms: new Uint8Array([2]),
    pitch: new Float32Array([17]), name: () => 'Fixture spiral',
  };
  const galaxy = new GalaxySprites(galaxySource, scene, 512);
  galaxy.update(new Vector3(), 2316, 1, 0, -1);
  const setGalaxyDistance = distance => {
    galaxySource.positions.set(position(40, -12, distance).toArray());
    galaxy.points.geometry.attributes.position.needsUpdate = true;
    galaxy.update(new Vector3(), 2316, 1, 0, -1);
  };
  return { views, stars, nebula, galaxy, starMaterial, nebulaMaterial, setGalaxyDistance };
}
