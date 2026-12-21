import {
  AddEquation, BufferGeometry, Camera, Color, CustomBlending, DataTexture, DoubleSide, Float32BufferAttribute, FloatType, Group,
  IcosahedronGeometry, InstancedBufferGeometry, Matrix3, Mesh, MinEquation, NearestFilter, OneFactor, OneMinusSrcAlphaFactor,
  Points, RGBAFormat, RGFormat, Scene, ShaderMaterial, Vector2, Vector3, Vector4, WebGLRenderTarget, type IUniform, type WebGLRenderer,
} from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { keplerOmega } from '../profile';
import { L1_SECTOR, laneLayout, swarmFragment, type SaturnRings } from '../SaturnRings';
import { fieldFragment, fieldVertex, meshFragment, meshVertex, particleFragment, particleVertex, probeFragment, probeVertex,
  swarmVertex } from './glsl';
import { binsFor, blockFor, blockInstances, CORRIDOR, CORRIDOR_OMEGA, CORRIDOR_TAU, wakePeriod, type Bin,
  type Treatment } from './treatments';

/**
 * REACH-V18-SATURN-RINGS-S2: the ring-plane traversal corridor (isolated development; nothing in production imports it).
 *
 *  L0: the ring layer for every pixel, drawn in place of the S1 sheet. Far from the layer it is the S1 sheet's formula; near and
 *      inside it, a slab of the treatment's thickness integrated along each ray (`field`).
 *  L1: four corridor cells of S1 swarms around the traversal path, with partition-of-unity edges (`swarms`).
 *  L2: individually resolved particles, ray-cast ellipsoids on camera-facing quads (`particles`).
 *  L3: the nearest particles as irregular lit meshes (`fragments`).
 * The resolved levels take their share of the layer's optical depth from the unresolved haze by size bin and distance.
 */

export const CORRIDOR_CELLS = {
  /** Cell edges (km from the anchor): radial (x) and along the orbit (y). */
  x: [-2400, 0, 2400], y: [-1200, 0, 1200],
  /** Ramp widths (km) at shared and outer edges. */
  shared: 400, outer: 600,
} as const;

const _v = new Vector3(), _w = new Vector3(), _m = new Matrix3(), _size = new Vector2();

interface CellLayout { rIn: number; rOut: number; azMin: number; azMax: number; lanes: number; slots: number; laneWidth: number;
  slot: number; around: number; area: number; ramps: [number, number, number, number] }

export class RingTraversal {
  readonly group = new Group();
  readonly field: Mesh<BufferGeometry, ShaderMaterial>;
  readonly swarms: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  readonly particles: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  readonly fragments: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  readonly bins: Bin[];
  readonly cells: CellLayout[];
  readonly uniforms: Record<string, IUniform>;
  readonly particleCount: number;
  readonly fragmentCount: number;
  private readonly lanes: DataTexture;
  private readonly laneData: Float32Array;
  private readonly lanePhase: Float64Array[];
  private readonly laneRate: Float64Array[];
  private readonly perCell: number;
  private readonly basis = new Matrix3();
  private readonly maxResolve: number;
  private readonly maxMesh: number;
  private probe: { scene: Scene; target: WebGLRenderTarget; points: Points; material: ShaderMaterial } | null = null;
  /** Anchor azimuth in the ring frame at the last update (rad), and the camera in the local frame (km). */
  anchorAzimuth = 0;
  readonly cameraLocal = new Vector3();

  constructor(readonly rings: SaturnRings, readonly treatment: Treatment, private readonly shearRate: number) {
    const s = rings.uniforms;
    const shared: Record<string, IUniform> = {};
    for (const key of ['uSatT0', 'uSatT1', 'uSatColour', 'uSatDust', 'uSatExtent', 'uSunPos', 'uSunColor', 'uSunRadius', 'uBodyPos', 'uPole',
      'uToRing', 'uGlobe', 'uGain', 'uSector', 'uL1', 'perPixel', 'uDebug', 'uContent', 'uSwarmLight', 'uTone']) shared[key] = s[key];
    this.bins = binsFor(treatment);
    const bins = this.bins;
    const vec = (n: number) => Array.from({ length: n }, () => new Vector4());
    this.uniforms = {
      ...shared,
      uAnchor: { value: new Vector3() }, uBasis: { value: this.basis }, uCamL: { value: new Vector3() }, uFwdL: { value: new Vector3(1, 0, 0) },
      uSunL: { value: new Vector3(0, 0, 1) }, uR0: { value: CORRIDOR.r0 }, uH: { value: treatment.thickness },
      uDyn: { value: new Vector4(CORRIDOR_OMEGA * treatment.dynamics, 0, wakePeriod(treatment), 0) },
      uWake: { value: new Vector4(treatment.wake, treatment.wakeContrast, 0.25, treatment.clumping) },
      uFbmTop: { value: 2.4 }, uPixel: { value: 1e-3 }, uTau0: { value: CORRIDOR_TAU },
      uKmTexel: { value: rings.textures.tables.kmPerTexel },
      uBinCount: { value: bins.length },
      uBinA: { value: vec(6) }, uBinB: { value: vec(6) }, uBinC: { value: vec(6) },
      uCellCount: { value: 0 }, uCells: { value: vec(4) }, uCellRamp: { value: vec(4) },
      uUpper: { value: new Vector2(40, 120) },
      uClear: { value: new Vector4(0, 0, 0, treatment.clearance) }, uClearDir: { value: new Vector4(1, 0, 0, 0) },
      uShadowScale: { value: 0.5 * treatment.thickness / CORRIDOR_TAU }, uSpin: { value: treatment.spin },
      uForce: { value: new Vector4(0, 0, -1, 0) }, uSectorRel: { value: 0 }, uDev: { value: new Vector4(0, 1, 1, 0) },
      uProjInv: { value: null }, uCamRot: { value: new Matrix3() }, uThick: { value: 0 },
      uLanes: { value: null }, uCellLane: { value: vec(4) }, uCellSlot: { value: vec(4) }, uPerCell: { value: 0 },
      uBlk: { value: vec(6) },
    };
    bins.forEach((b, i) => {
      (this.uniforms.uBinA.value as Vector4[])[i].set(b.aLo, b.aHi, b.share, b.resolve);
      (this.uniforms.uBinB.value as Vector4[])[i].set(b.cell, b.layers, b.cellHeight, b.occupancy);
      (this.uniforms.uBinC.value as Vector4[])[i].set(b.mesh, treatment.q, 0, 0);
    });
    this.maxResolve = Math.max(...bins.map(b => b.resolve));
    this.maxMesh = Math.max(...bins.map(b => b.mesh));
    const premultiplied = { transparent: true, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation,
      blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor } as const;

    // L0 field: one triangle over the whole view.
    const tri = new BufferGeometry();
    tri.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.field = new Mesh(tri, new ShaderMaterial({ vertexShader: fieldVertex, fragmentShader: fieldFragment, uniforms: this.uniforms,
      ...premultiplied, depthTest: true }));
    this.field.frustumCulled = false;
    this.field.renderOrder = 4;
    this.field.onBeforeRender = (r, _s, camera) => this.perView(r, camera);
    this.group.add(this.field);

    // L1 corridor cells.
    this.cells = this.layoutCells();
    this.perCell = Math.max(...this.cells.map(c => c.lanes * c.slots));
    const maxLanes = Math.max(...this.cells.map(c => c.lanes));
    this.laneData = new Float32Array(maxLanes * 4 * 2);
    this.lanes = new DataTexture(this.laneData, maxLanes, 4, RGFormat, FloatType);
    this.lanes.minFilter = this.lanes.magFilter = NearestFilter;
    this.lanes.generateMipmaps = false;
    this.lanePhase = []; this.laneRate = [];
    let seed = 0x51f15e5d;
    this.cells.forEach((c, i) => {
      const phase = new Float64Array(c.lanes), rate = new Float64Array(c.lanes);
      for (let k = 0; k < c.lanes; k++) {
        seed = Math.imul(seed ^ (seed >>> 16), 0x45d9f3b) >>> 0;
        phase[k] = (seed / 4294967296) * 2 * Math.PI;
        rate[k] = keplerOmega(c.rIn + (k + 0.5) * c.laneWidth) - CORRIDOR_OMEGA;
      }
      this.lanePhase.push(phase); this.laneRate.push(rate);
      (this.uniforms.uCells.value as Vector4[])[i].set(c.rIn, c.rOut, c.azMin, c.azMax);
      (this.uniforms.uCellRamp.value as Vector4[])[i].set(...c.ramps);
      (this.uniforms.uCellLane.value as Vector4[])[i].set(c.rIn, c.laneWidth, c.lanes, c.slots);
      (this.uniforms.uCellSlot.value as Vector4[])[i].set(c.slot, c.around, c.area, c.azMin);
    });
    this.uniforms.uCellCount.value = this.cells.length;
    this.uniforms.uLanes.value = this.lanes;
    this.uniforms.uPerCell.value = this.perCell;
    const quad = () => {
      const g = new InstancedBufferGeometry();
      g.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
      g.setIndex([0, 1, 2, 0, 2, 3]);
      return g;
    };
    const swarmGeometry = quad();
    swarmGeometry.instanceCount = this.perCell * this.cells.length;
    this.swarms = new Mesh(swarmGeometry, new ShaderMaterial({ vertexShader: swarmVertex, fragmentShader: swarmFragment,
      uniforms: this.uniforms, side: DoubleSide, ...premultiplied }));
    // The S1 swarm fragment reads uNeutral; the corridor swarms are never neutral.
    this.uniforms.uNeutral = { value: 0 };
    this.swarms.frustumCulled = false;
    this.swarms.renderOrder = 5;
    this.group.add(this.swarms);

    // L2 particles and L3 fragments: per-material draw blocks.
    const own = (blocks: [number, number, number][]) => {
      const blk = vec(6);
      let first = 0;
      blocks.forEach((b, i) => { blk[i].set(b[0], b[1], b[2], first); first += blockInstances(b); });
      return { uniforms: { ...this.uniforms, uBlk: { value: blk } }, count: first };
    };
    const l2 = own(bins.map(b => blockFor(b, b.resolve)));
    const l3 = own(bins.map(b => blockFor(b, b.mesh)));
    this.particleCount = l2.count; this.fragmentCount = l3.count;
    const particleGeometry = quad();
    particleGeometry.instanceCount = l2.count;
    this.particles = new Mesh(particleGeometry, new ShaderMaterial({ vertexShader: particleVertex, fragmentShader: particleFragment,
      uniforms: l2.uniforms, transparent: true, depthWrite: true, depthTest: true, blending: CustomBlending, blendEquation: AddEquation,
      blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, side: DoubleSide }));
    this.particles.frustumCulled = false;
    this.particles.renderOrder = 6;
    this.group.add(this.particles);
    const ico = mergeVertices(new IcosahedronGeometry(1, 3));
    ico.deleteAttribute('normal'); ico.deleteAttribute('uv');
    const fragmentGeometry = new InstancedBufferGeometry();
    fragmentGeometry.setAttribute('position', ico.getAttribute('position'));
    fragmentGeometry.setIndex(ico.getIndex());
    fragmentGeometry.instanceCount = l3.count;
    this.fragments = new Mesh(fragmentGeometry, new ShaderMaterial({ vertexShader: meshVertex, fragmentShader: meshFragment,
      uniforms: l3.uniforms, transparent: true, depthWrite: true, depthTest: true, blending: CustomBlending, blendEquation: AddEquation,
      blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor }));
    this.fragments.frustumCulled = false;
    this.fragments.renderOrder = 7;
    this.group.add(this.fragments);
    ico.dispose();
  }

  /** Corridor cells at the S1 swarm density, lane width and slot spacing. */
  private layoutCells(): CellLayout[] {
    const s1 = laneLayout(60_000);
    const r0 = CORRIDOR.r0, slotArc = s1.slot * L1_SECTOR.centre;
    const around = Math.round(2 * Math.PI * r0 / slotArc), slot = 2 * Math.PI / around;
    const { x, y, shared, outer } = CORRIDOR_CELLS;
    const out: CellLayout[] = [];
    for (let i = 0; i < x.length - 1; i++) for (let j = 0; j < y.length - 1; j++) {
      const inner0 = i > 0, outer0 = i < x.length - 2, low0 = j > 0, high0 = j < y.length - 2;
      const rIn = r0 + x[i] - (inner0 ? shared / 2 : 0), rOut = r0 + x[i + 1] + (outer0 ? shared / 2 : 0);
      const yMin = y[j] - (low0 ? shared / 2 : 0), yMax = y[j + 1] + (high0 ? shared / 2 : 0);
      const lanes = Math.round((rOut - rIn) / s1.laneWidth), laneWidth = (rOut - rIn) / lanes;
      const azMin = yMin / r0, azMax = yMax / r0;
      out.push({ rIn, rOut, azMin, azMax, lanes, laneWidth, slot, around, slots: Math.ceil((azMax - azMin) / slot) + 1,
        area: laneWidth * r0 * slot,
        ramps: [inner0 ? shared : outer, outer0 ? shared : outer, (low0 ? shared : outer) / r0, (high0 ? shared : outer) / r0] });
    }
    return out;
  }

  /** Per view: inverse projection, camera rotation and pixel scale. */
  private perView(renderer: WebGLRenderer, camera: Camera): void {
    const u = this.uniforms;
    u.uProjInv.value = camera.projectionMatrixInverse;
    (u.uCamRot.value as Matrix3).setFromMatrix4(camera.matrixWorld);
    const pixel = 2 / (camera.projectionMatrix.elements[5] * renderer.getDrawingBufferSize(_size).y);
    u.perPixel.value = pixel;
    u.uPixel.value = pixel;
    _v.set(0, 0, -1).applyMatrix3(u.uCamRot.value as Matrix3).applyMatrix3(_m.copy(this.basis).transpose());
    (u.uFwdL.value as Vector3).copy(_v).normalize();
  }

  /**
   * Place the corridor for a frame. `cameraRing` is the camera relative to Saturn's centre in the ring frame (x, pole, z) in
   * double precision; `poleBasis` maps the ring frame to world; `sunRel` is the Sun relative to the camera (world);
   * `anchorAzimuth0` the anchor's ring-frame azimuth at time zero (it co-orbits at the Keplerian rate of its radius).
   * The S1 rings must have been updated for the same frame first. `side` is +1 when the glide descends from the north face
   * (the accepted fixture) and -1 when it is mirrored to descend from the south face (Stage 03D, the Sun south of the rings).
   */
  update(cameraRing: Vector3, poleBasis: Matrix3, sunRel: Vector3, seconds: number, anchorAzimuth0: number, sectorAzimuth: number,
    glide: boolean, side: 1 | -1 = 1): void {
    const u = this.uniforms;
    const phi = this.anchorAzimuth = (anchorAzimuth0 + CORRIDOR_OMEGA * seconds) % (2 * Math.PI);
    const c = Math.cos(phi), s = Math.sin(phi);
    // Local axes in the ring frame: outward, prograde, north.
    const X = [c, 0, -s], Y = [-s, 0, -c], Z = [0, 1, 0];
    const e = poleBasis.elements;
    const toWorld = (v: number[]) => [e[0] * v[0] + e[3] * v[1] + e[6] * v[2], e[1] * v[0] + e[4] * v[1] + e[7] * v[2], e[2] * v[0] + e[5] * v[1] + e[8] * v[2]];
    const Xw = toWorld(X), Yw = toWorld(Y), Zw = toWorld(Z);
    this.basis.set(Xw[0], Yw[0], Zw[0], Xw[1], Yw[1], Zw[1], Xw[2], Yw[2], Zw[2]);
    // Camera relative to the anchor, in double precision, then in the local frame.
    const d = [cameraRing.x - CORRIDOR.r0 * c, cameraRing.y, cameraRing.z + CORRIDOR.r0 * s];
    const cl = [d[0] * X[0] + d[2] * X[2], d[0] * Y[0] + d[2] * Y[2], d[1]];
    this.cameraLocal.set(cl[0], cl[1], cl[2]);
    (u.uCamL.value as Vector3).copy(this.cameraLocal);
    // Anchor relative to the camera, world.
    (u.uAnchor.value as Vector3).set(-(Xw[0] * cl[0] + Yw[0] * cl[1] + Zw[0] * cl[2]), -(Xw[1] * cl[0] + Yw[1] * cl[1] + Zw[1] * cl[2]),
      -(Xw[2] * cl[0] + Yw[2] * cl[1] + Zw[2] * cl[2]));
    _w.copy(sunRel).normalize().applyMatrix3(_m.copy(this.basis).transpose());
    (u.uSunL.value as Vector3).copy(_w).normalize();
    (u.uDyn.value as Vector4).y = seconds;
    let rel = (sectorAzimuth - phi) % (2 * Math.PI);
    if (rel > Math.PI) rel -= 2 * Math.PI; else if (rel < -Math.PI) rel += 2 * Math.PI;
    u.uSectorRel.value = rel;
    // Lanes of the corridor cells, as the S1 sector's (relative to the co-orbiting anchor).
    this.cells.forEach((cell, i) => {
      const phase = this.lanePhase[i], rate = this.laneRate[i], row = i * this.lanes.image.width;
      for (let k = 0; k < cell.lanes; k++) {
        const psi = (phase[k] + rate[k] * this.shearRate * seconds) % (2 * Math.PI);
        const start = (psi - cell.azMin) / cell.slot;
        const k0 = Math.ceil(-start), frac = k0 + start;
        this.laneData[(row + k) * 2] = frac;
        this.laneData[(row + k) * 2 + 1] = ((k0 % cell.around) + cell.around) % cell.around;
      }
    });
    this.lanes.needsUpdate = true;
    // The slab integration takes over from the thin sheet close to the layer.
    const H = this.treatment.thickness, above = Math.max(0, Math.abs(cl[2]) - H / 2);
    u.uThick.value = 1 - smooth(20 * H, 200 * H, above);
    (u.uClearDir.value as Vector4).w = glide ? 1 : 0;
    const g = this.treatment.glide, yaw = 18 * Math.PI / 180;
    (u.uClearDir.value as Vector4).set(Math.cos(g) * Math.cos(yaw), -Math.cos(g) * Math.sin(yaw), side * Math.sin(g), glide ? 1 : 0);
    // Resolved levels only near the layer.
    this.particles.visible = above < this.maxResolve * 1.05 && u.uForce.value.x < 0.5;
    this.fragments.visible = above < this.maxMesh * 1.05 && u.uForce.value.x < 0.5;
  }

  /** Development switches (see the GLSL uForce). */
  setForce(unresolvedOnly: boolean, noFine: boolean, thick: number, noL1: boolean): void {
    (this.uniforms.uForce.value as Vector4).set(unresolvedOnly ? 1 : 0, noFine ? 1 : 0, thick, noL1 ? 1 : 0);
  }
  /** Upper hand-over of the corridor swarms (pixels); a very large value disables it. */
  setUpper(start: number, end: number): void { (this.uniforms.uUpper.value as Vector2).set(start, end); }

  /**
   * Smallest distance (m) from the camera to the bounding sphere of any particle of the L2 blocks (MIN-blended into one pixel).
   * Development measurement; needs float blending. Returns null where it is not available.
   */
  clearance(renderer: WebGLRenderer, camera: Camera): number | null {
    const gl = renderer.getContext();
    if (!renderer.extensions.has('EXT_float_blend') || !renderer.extensions.has('EXT_color_buffer_float')) return null;
    if (!this.probe) {
      const target = new WebGLRenderTarget(1, 1, { type: FloatType, format: RGBAFormat, depthBuffer: false });
      const g = new InstancedBufferGeometry();
      g.setAttribute('position', new Float32BufferAttribute([0, 0, 0], 3));
      g.instanceCount = this.particleCount;
      const material = new ShaderMaterial({ vertexShader: probeVertex, fragmentShader: probeFragment, uniforms: this.particles.material.uniforms,
        transparent: true, depthTest: false, depthWrite: false, blending: CustomBlending, blendEquation: MinEquation,
        blendSrc: OneFactor, blendDst: OneFactor });
      const points = new Points(g, material);
      points.frustumCulled = false;
      const scene = new Scene();
      scene.add(points);
      this.probe = { scene, target, points, material };
    }
    const { scene, target } = this.probe;
    const before = renderer.getRenderTarget(), clear = renderer.getClearColor(new Color()), alpha = renderer.getClearAlpha();
    const autoClear = renderer.autoClear;
    renderer.setRenderTarget(target);
    renderer.setClearColor(new Color(1e9, 1e9, 1e9), 1);
    renderer.clear(true, false, false);
    renderer.autoClear = false;
    renderer.render(scene, camera);
    renderer.autoClear = autoClear;
    const out = new Float32Array(4);
    renderer.readRenderTargetPixels(target, 0, 0, 1, 1, out);
    renderer.setRenderTarget(before);
    renderer.setClearColor(clear, alpha);
    void gl;
    return out[0];
  }

  /** GPU allocations this corridor owns (estimated from buffer sizes), and instance counts. */
  allocation(): Record<string, number> {
    return { laneTexture: this.laneData.byteLength, fragmentMesh: (this.fragments.geometry.getAttribute('position').count * 12)
      + (this.fragments.geometry.getIndex()?.count ?? 0) * 4, swarmInstances: this.perCell * this.cells.length,
      particleInstances: this.particleCount, fragmentInstances: this.fragmentCount };
  }

  dispose(): void {
    this.group.removeFromParent();
    for (const m of [this.field, this.swarms, this.particles, this.fragments]) { m.geometry.dispose(); m.material.dispose(); }
    this.lanes.dispose();
    if (this.probe) { this.probe.target.dispose(); this.probe.points.geometry.dispose(); this.probe.material.dispose(); this.probe = null; }
  }
}

function smooth(a: number, b: number, x: number): number { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
