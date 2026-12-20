import type { PerspectiveCamera } from 'three';
import { validNearEarth, type ReachNearEarthPlacement } from './ReachNearEarthPlacement';

export interface PanoramaRect { x: number; y: number; width: number; height: number }

export interface ReachPanoramaContract {
  schema: 1;
  sessionId: string;
  isPrimaryDisplay: boolean;
  monitorBounds: PanoramaRect;
  virtualDesktopBounds: PanoramaRect;
  viewportOffsetX: number;
  viewportOffsetY: number;
  viewportWidth: number;
  viewportHeight: number;
  totalPanoramaWidth: number;
  totalPanoramaHeight: number;
  devicePixelRatio: number;
}

export interface ReachPanoramaFrame {
  sequence: number;
  jd: number;
  rate: number;
  paused: boolean;
  starId: string;
  position: [number, number, number];
  orientation: [number, number, number, number];
  referenceId: string;
  targetId: string;
  destinationId: string;
  phase: 'NEXT' | 'DEPART' | 'CRUISE';
  secondsLeft: number;
  compositionShiftX: number;
  encounterProgress?: number;
  /** Primary's observation-dwell body turn in degrees (ReachVoyageDirector.encounterObservationTurn). */
  observationTurn?: number;
  /** Body the turn applies to when it is not the camera target (a departed body, Stage 04A-R). */
  observationTurnBodyId?: string;
  /** Primary's authoritative cruise clock (ReachVoyageDirector.cruiseElapsed). */
  cruiseElapsed?: number;
  /** Primary's continued layer-encounter subject clock (ReachVoyageDirector.encounterSubject, Stage 04B-1). */
  encounterMotion?: string;
  encounterSeconds?: number;
  /** Primary's active ISS/Hubble presentation placements; absent = none. Followers never select their own. */
  nearEarthPlacements?: ReachNearEarthPlacement[];
  /** Primary's active visit recipe (`recipeId@revision`); followers use this for survey and stellar binding. */
  activeRecipeKey?: string;
  /** Integrated stellar photosphere state mirrored to every panorama window. */
  stellarPhotosphere?: ReachPanoramaStellarPhotosphere;
  /** Primary presentation clock during the cosmic-scale finale (seconds). */
  finale?: number;
  finaleDurations?: { outward: number; observation: number; back: number };
}

export interface ReachPanoramaStellarPhotosphere {
  destinationId: string;
  revision: number;
  seconds: number;
  /** True when the S2 host has attached and replaced the catalogue disc. */
  attached: boolean;
}

const record = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const integer = (value: unknown): value is number => Number.isSafeInteger(value);
const positive = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value > 0;
const rect = (value: unknown): value is PanoramaRect => record(value)
  && integer(value.x) && integer(value.y) && positive(value.width) && positive(value.height)
  && integer(value.width) && integer(value.height);

export function parseReachPanorama(value: unknown): ReachPanoramaContract {
  if (!record(value) || value.schema !== 1 || typeof value.sessionId !== 'string'
    || !/^[a-f0-9]{32}$/.test(value.sessionId) || typeof value.isPrimaryDisplay !== 'boolean'
    || !rect(value.monitorBounds) || !rect(value.virtualDesktopBounds)
    || !integer(value.viewportOffsetX) || !integer(value.viewportOffsetY)
    || !integer(value.viewportWidth) || !integer(value.viewportHeight)
    || !integer(value.totalPanoramaWidth) || !integer(value.totalPanoramaHeight)
    || !positive(value.devicePixelRatio)) throw new Error('Invalid Reach panorama contract');
  const monitor = value.monitorBounds;
  const desktop = value.virtualDesktopBounds;
  if (value.viewportOffsetX !== monitor.x - desktop.x || value.viewportOffsetY !== monitor.y - desktop.y
    || value.viewportWidth !== monitor.width || value.viewportHeight !== monitor.height
    || value.totalPanoramaWidth !== desktop.width || value.totalPanoramaHeight !== desktop.height
    || value.viewportOffsetX < 0 || value.viewportOffsetY < 0
    || value.viewportOffsetX + value.viewportWidth > desktop.width
    || value.viewportOffsetY + value.viewportHeight > desktop.height)
    throw new Error('Reach panorama viewport is outside the virtual desktop');
  return value as unknown as ReachPanoramaContract;
}

export function readReachPanorama(): ReachPanoramaContract | null {
  const value = (window as Window & { __reachPanorama?: unknown }).__reachPanorama;
  if (value === undefined) {
    if (new URLSearchParams(window.location.search).has('panorama'))
      throw new Error('Reach panorama configuration was not injected');
    return null;
  }
  return parseReachPanorama(value);
}

export function applyPanoramaView(camera: PerspectiveCamera, view: ReachPanoramaContract, shiftX = 0): void {
  camera.setViewOffset(view.totalPanoramaWidth, view.totalPanoramaHeight,
    view.viewportOffsetX - shiftX, view.viewportOffsetY, view.viewportWidth, view.viewportHeight);
}

/** V18 Batch 2 and 3 bodies stand midway between the information card and the far edge of the display. */
const BESIDE_CARD: Readonly<Record<string, number>> = { didymos: .14, hyperion: .14, chariklo: .14, atlas3i: .14 };
/** Shift the shared image toward the primary display, with modest per-stop variation. */
export function reachCompositionTarget(destinationId: string, primaryWidth: number,
  primaryCenterX: number, panoramaWidth: number): number {
  let hash = 2166136261;
  for (let i = 0; i < destinationId.length; i++)
    hash = Math.imul(hash ^ destinationId.charCodeAt(i), 16777619);
  const variation = destinationId.startsWith('alpha:') || destinationId === 'alpha-centauri-ab'
    ? 0 : Object.hasOwn(BESIDE_CARD, destinationId) ? BESIDE_CARD[destinationId] : ((hash >>> 0) % 3 - 1) * 0.1;
  return primaryCenterX - panoramaWidth / 2 + variation * primaryWidth;
}

export function localPanoramaFovRad(fullFovDeg: number, view: ReachPanoramaContract): number {
  return 2 * Math.atan(Math.tan(fullFovDeg * Math.PI / 360)
    * view.viewportHeight / view.totalPanoramaHeight);
}

export function validFrame(value: unknown): value is ReachPanoramaFrame {
  if (!record(value) || !integer(value.sequence) || value.sequence < 0
    || typeof value.jd !== 'number' || !Number.isFinite(value.jd)
    || !positive(value.rate) || typeof value.paused !== 'boolean'
    || typeof value.starId !== 'string' || !/^(?:[cplb][a-z0-9-]+|m31star)$/.test(value.starId)
    || !Array.isArray(value.position) || value.position.length !== 3
    || !value.position.every(n => typeof n === 'number' && Number.isFinite(n))
    || !Array.isArray(value.orientation) || value.orientation.length !== 4
    || !value.orientation.every(n => typeof n === 'number' && Number.isFinite(n))
    || typeof value.referenceId !== 'string' || typeof value.targetId !== 'string'
    || typeof value.destinationId !== 'string'
    || !['NEXT', 'DEPART', 'CRUISE'].includes(value.phase as string)
    || typeof value.secondsLeft !== 'number' || !Number.isFinite(value.secondsLeft)
    || typeof value.compositionShiftX !== 'number' || !Number.isFinite(value.compositionShiftX)
    || (value.finale !== undefined && (typeof value.finale !== 'number' || !Number.isFinite(value.finale) || value.finale < 0
      || !record(value.finaleDurations) || !positive(value.finaleDurations.outward)
      || !positive(value.finaleDurations.observation) || !positive(value.finaleDurations.back)
      || value.finale > value.finaleDurations.outward + value.finaleDurations.observation + value.finaleDurations.back))
    || (value.encounterProgress !== undefined && (typeof value.encounterProgress !== 'number'
      || !Number.isFinite(value.encounterProgress) || value.encounterProgress < 0 || value.encounterProgress > 1))
    || (value.observationTurn !== undefined && (typeof value.observationTurn !== 'number'
      || !Number.isFinite(value.observationTurn) || Math.abs(value.observationTurn) > 1e6))
    || (value.observationTurnBodyId !== undefined && (typeof value.observationTurnBodyId !== 'string'
      || value.observationTurn === undefined))
    || (value.cruiseElapsed !== undefined && (typeof value.cruiseElapsed !== 'number'
      || !Number.isFinite(value.cruiseElapsed) || value.cruiseElapsed < 0))
    || (value.nearEarthPlacements !== undefined && !validNearEarth(value.nearEarthPlacements))
    || ((value.encounterMotion === undefined) !== (value.encounterSeconds === undefined))
    || (value.encounterMotion !== undefined && (typeof value.encounterMotion !== 'string'
      || !/^[a-z0-9:-]{1,64}$/.test(value.encounterMotion) || typeof value.encounterSeconds !== 'number'
      || !Number.isFinite(value.encounterSeconds) || value.encounterSeconds < 0 || value.encounterSeconds > 1e6))
    || (value.activeRecipeKey !== undefined && (typeof value.activeRecipeKey !== 'string'
      || !/^[a-z0-9:-]+@[1-9]\d*$/.test(value.activeRecipeKey)))
    || (value.stellarPhotosphere !== undefined && (() => {
      const photo = value.stellarPhotosphere;
      if (!record(photo) || typeof photo.destinationId !== 'string') return true;
      const revision = photo.revision;
      if (typeof revision !== 'number' || !Number.isSafeInteger(revision) || revision < 1) return true;
      const seconds = photo.seconds;
      if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds < 0 || seconds > 1e6) return true;
      return typeof photo.attached !== 'boolean';
    })())) return false;
  return true;
}

/** The primary publishes poses; followers never advance or save a voyage. */
export class ReachPanoramaSync {
  private readonly channel: BroadcastChannel;
  private closed = false;
  private nextSequence = 0;
  private receivedSequence = -1;
  private received: ReachPanoramaFrame | null = null;

  constructor(private readonly contract: ReachPanoramaContract) {
    this.channel = new BroadcastChannel(`reach-panorama-${contract.sessionId}`);
    if (!contract.isPrimaryDisplay) this.channel.onmessage = (event: MessageEvent<unknown>) => {
      if (!validFrame(event.data) || event.data.sequence <= this.receivedSequence) return;
      this.receivedSequence = event.data.sequence;
      this.received = event.data;
    };
    window.addEventListener('pagehide', () => {
      this.closed = true;
      this.channel.close();
    }, { once: true });
  }

  publish(frame: Omit<ReachPanoramaFrame, 'sequence'>): void {
    if (this.closed || !this.contract.isPrimaryDisplay) return;
    this.channel.postMessage({ ...frame, sequence: this.nextSequence++ });
  }

  get latest(): ReachPanoramaFrame | null { return this.received; }
  get sentSequence(): number { return this.nextSequence - 1; }
}

