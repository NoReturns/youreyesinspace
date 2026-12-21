import { REACH_LOCAL_ROUTE_ID } from './ReachNavigation';
import defaults from './ReachTimingDefaults.json';
import { REACH_TIMING_ROSTER as catalogue } from './ReachTimingRoster';
import { REACH_V18_BATCH1 } from './ReachV18Batch1Flag';
import { REACH_V18_BATCH2 } from './ReachV18Batch2Flag';
import { REACH_V18_BATCH3 } from './ReachV18Batch3Flag';
import { V18_STOPS } from './ReachV18Registry';
import { reachTimingDraw } from './ReachTimingSeed';
import type { DurationRange } from './ReachTiming';
import { REACH_V18_INTEGRATION_CANDIDATE, REACH_V18_PRODUCTION_SUCCESSOR } from './ReachV18IntegrationGate';
import type { CosmicScaleFinaleConfig } from './cosmicScale/ReachCosmicScaleFinale';
import { recipeKey, recipeRevision, selectRecipe, V171_PRODUCTION_CHANNEL, type RecipeChannel, type TimingRecipe } from './ReachRecipeRevisions';
export type { TimingRecipe } from './ReachRecipeRevisions';

// Each batch build saves under its own names, so it can never read or replace another build's journey.
const family = REACH_V18_BATCH3 ? 'development:v18-batch3' : REACH_V18_BATCH2 ? 'development:v18-batch2' : REACH_V18_BATCH1 ? 'development:v18-batch1' : undefined;
export const REACH_TIMING_ROUTE_ID = family ?? 'development:v17-timing';
export const REACH_GAME_TIMING_ROUTE_ID = family ? family + '-game' : 'development:v17-timing-game';
/**
 * Stage 03 endpoint review: a screensaver-mode timing route with its own checkpoint key, the only
 * place synthetic endpoint approvals are honored. It is web-only (the native host never selects it).
 */
export const REACH_TIMING_REVIEW_ROUTE_ID = family ? family + '-review' : 'development:v17-timing-review';
export const isExpeditionTimingRoute = (id: string): boolean =>
  id === REACH_LOCAL_ROUTE_ID || id === REACH_TIMING_ROUTE_ID || id === REACH_GAME_TIMING_ROUTE_ID || id === REACH_TIMING_REVIEW_ROUTE_ID;
export const REACH_TIMING_LIMITS = { cruise: 86400, dwell: 3600, legacy: 1000 } as const;
/** Upper bounds for accepted owner-local R3 cosmic-scale finale timing (seconds). */
export const REACH_COSMIC_SCALE_FINALE_LIMITS = { outwardMax: 7200, horizonMax: 3600, returnMax: 7200,
  phaseMax: 7200 } as const;
// The checkpoint stores the total, not the split. Only use a matching configuration
// or a known shipped schedule. Never reinterpret elapsed seconds against another total.
export function restoredFinaleDurations(total: number, configured?: CosmicScaleFinaleConfig['durations']) {
  if (configured && configured.outward + configured.observation + configured.back === total)
    return { outward: configured.outward, observation: configured.observation, back: configured.back };
  if (total === 260) return { outward: 120, observation: 20, back: 120 };
  if (total === 5420) return { outward: 2700, observation: 20, back: 2700 };
  return null;
}

export type TimingMode = 'screensaver' | 'game';
type AuditProfile = 'A' | 'B' | 'C' | 'D';
type Classification = 'local' | 'coincident' | 'ordinary';
type Source = Record<string, unknown>;
type Destination = [category: string, holdKind: string, authoredSeconds: number, ...holds: DurationRange[]];
type Leg = [kind: Classification, ...cruises: DurationRange[]];
const destinations = catalogue.destinations as unknown as Record<string, Destination>;
const legs = catalogue.legs as unknown as Record<string, Leg>;
const categories = new Set(Object.values(destinations).map(row => row[0]));

/** The recipe a new visit uses on the given channel (accepted by default), with its demonstration seconds. */
export function timingRecipe(destinationId: string, channel: RecipeChannel = 'accepted'):
  (TimingRecipe & { seconds: number }) | undefined {
  const selected = selectRecipe(destinationId, channel);
  return selected && { recipeId: selected.recipeId, revision: selected.revision, seconds: selected.demonstrationSeconds };
}

// Private V17.1 approval for everyday owner testing, independent of historical and synthetic routes.
// Source: Screensaver development/remediation04-stage04d/recipes.csv, preferredRevision.
const localEndpoints = new Set<string>([
  'comet-67p@3',
  'halley@2',
  'arrokoth@2',
  'alpha-binary@3',
  'l-v17-luhman16@2',
  'l-v16-ar-scorpii@2',
  'l-v17-hr8799@2',
  'l-v16-mira@2',
  'l-v16-red-rectangle@2',
  'l-v17-gworionis@2',
  'l-v17-barnard68@2',
  'l-v17-pds70@2',
  'l-v16-double-pulsar@2',
  'l-v17-wasp121@2',
  'l-v16-r-aquarii@2',
  'l-v17-hh211@2',
  'l-v17-radcliffe@2',
  'l-v16-spaghetti@2',
  'l-v17-epsaur@2',
  'l-v16-guitar-nebula@2',
  'l-v13-boomerang@2',
  'l-v16-fleming1@2',
  'l-v16-sn1006@2',
  'l-v17-wr140@2',
  'l-v16-ck-vul@2',
  'l-v17-pa30@2',
  'l-v838-echo@2',
  'star:l3@2',
  'l-v17-llpegasi@2',
  'l-v17-ss433@2',
  'sagittarius-a@2',
  'l-v17-radioarc@2',
  'l-v13-fermi@2',
  'l-sgr-stream@2',
  'l-v17-africa@2',
  'galaxy:g0@2',
  'l-v14-vfts352@2',
  'l-sn1987a@2',
  'l-v16-snr0509@2',
  'l-v12-n49@2',
  'l-v13-snr0540@2',
  'l-v12-n44@2',
  'l-v13-hh1177@2',
  'l-v16-magellanic-stream@2',
  'l-v13-e0102@2',
  'l-v13-smcx1@2',
  'l-ngc602@2',
  'l-v13-fornax5@2',
  'l-v12-ngc6822@2',
  'l-v13-ngc185@2',
  'l-v12-m31nova@2',
  'l-v13-sn1885a@2',
  'm33x7@2',
  'l-v12-wlm@2',
  'l-v13-ngc300ulx1@2',
  'l-v15-ngc55@2',
  'l-v13-s26@2',
  'l-v13-ngc247@2',
  'l-v12-m77@2',
  'l-v14-df2@2',
  'l-v15-leda074886@2',
  'galaxy:g51@2',
  'l-v13-circinusmasers@2',
  'galaxy:g17@2',
  'l-v12-ngc5253@2',
  'galaxy:g54@2',
  'l-v13-ngc4522@2',
  'l-v15-ngc4651@2',
  'l-v12-m60ucd1@2',
  'l-v13-ngc4550@2',
  'galaxy:g25@2',
  'l-markarian-chain@2',
  'l-v15-ic3418@2',
  'l-v13-m49@2',
  'l-v16-virgo-bridge@2',
  'l-v12-ngc4532@2',
  'l-v16-ngc4622@2',
  'l-v12-ngc4625@2',
  'l-v12-ngc5474@2',
  'l-v15-ngc4490@2',
  'l-v13-ngc4631@2',
  'l-v15-cloud9@2',
  'l-v12-ngc4449@2',
  'l-v15-ngc4214@2',
  'l-v13-frb20200120e@2',
  'l-v13-sn1993j@2',
  'galaxy:g20@2',
  'l-v15-holmberg2x1@2',
  'l-v13-mrk71@2',
  'l-v15-ngc1569@2',
  'l-v12-ic342@2',
  'l-v12-ngc404@2',
  'l-v15-n6946bh1@2',
  'l-v12-ngc6946@2',
  'l-v15-ngc3079@2',
  'l-v14-ugc3697@2',
  'l-v14-ngc1275@2',
  'l-v17-threec75@2',
  'l-v15-jo206@2',
  'l-v14-einsteincross@2',
  'l-v15-am0644@2',
  'l-v15-pictora@2',
  'l-v16-3c321@2',
  'l-v14-abell3376@2',
  'l-v14-quipu@2',
  'l-v14-at2022tsd@2',
  'l-v16-dragon-arc@2',
  'l-v17-slug@2',
  'l-v15-rbh1@2',
  'l-v14-j0313@2',
  'l-v14-bullet@2',
  'l-v15-orc1@2',
  'l-v14-sunburst@2',
  'l-v16-zigzag@2',
  'l-v15-infinity@2',
  'l-v15-at2022cmc@2',
  'l-v16-3c279@2',
  'l-v14-refsdal@2',
  'l-v17-j1531@2',
  'l-v14-3c273@2',
  'l-v14-sloan@2',
  'l-v14-hannysvoorwerp@2',
  'l-v15-arp194@2',
  'l-v16-taffy@2',
  'l-v15-ngc4676@2',
  'l-v14-abell1367@2',
  'l-v15-ngc3314@2',
  'l-v16-penguin-egg@2',
  'l-v14-gw170817@2',
  'l-v16-at2019qiz@2',
  'l-ngc4650a@2',
  'l-v14-ngc5291@2',
  'l-v15-at2018cow@2',
  'l-v14-ngc6240@2',
  'l-tadpole@2',
  'l-v16-3c236@2',
  'l-v14-bootes@2',
  'l-hoag@2',
  'l-v14-herculesa@2',
  // An isolated batch build observes its candidates in its own private profile. No other build contains them.
  ...V18_STOPS.map(stop => stop.id + '@1'),
]);
const approvals = new Set<string>();
export const REACH_TIMING_APPROVED_ENDPOINTS: ReadonlySet<string> = approvals;

/** Register integration-candidate preferred endpoints for the isolated planner and timing fixtures. */
export function integrationPlannerTiming(): ReachExpeditionTiming {
  const timer = new ReachExpeditionTiming('screensaver', undefined, 'integration-candidate-planner');
  const selected = new Set<string>();
  for (const id of Object.keys(destinations)) {
    const recipe = timer.selectRecipe(id);
    if (recipe) selected.add(recipeKey(recipe));
  }
  const authored = Object.keys(destinations).filter(id => timer.selectRecipe(id)).length;
  if (selected.size !== authored) throw new Error('Integration candidate recipe inventory mismatch');
  for (const key of selected) approvals.add(key);
  return timer;
}

/** Accepted-channel endpoints for the V18 production successor planner (259-stop REACH_PRODUCTION_ROUTE). */
export function productionSuccessorPlannerTiming(): ReachExpeditionTiming {
  const timer = new ReachExpeditionTiming('screensaver', undefined, 'accepted');
  const selected = new Set<string>();
  for (const id of Object.keys(destinations)) {
    const recipe = timer.selectRecipe(id);
    if (recipe) selected.add(recipeKey(recipe));
  }
  const authored = Object.keys(destinations).filter(id => timer.selectRecipe(id)).length;
  if (selected.size !== authored) throw new Error('Production successor recipe inventory mismatch');
  for (const key of selected) approvals.add(key);
  // A V17.1 journey may resume while holding one of that release's endpoints.
  for (const key of localEndpoints) approvals.add(key);
  // V18 Local RC1 to RC3 held revision 1 where V17.1 used a later one (RECIPE-01). Their journeys may still resume.
  for (const key of localEndpoints) approvals.add(key.slice(0, key.lastIndexOf('@')) + '@1');
  return timer;
}

/** Reconcile the frozen roster before opening a local journey. No external configuration grants approval. */
export function localProductionTiming(): ReachExpeditionTiming {
  if (REACH_V18_INTEGRATION_CANDIDATE) return integrationPlannerTiming();
  if (REACH_V18_PRODUCTION_SUCCESSOR) return productionSuccessorPlannerTiming();
  const timer = new ReachExpeditionTiming('screensaver', undefined, V171_PRODUCTION_CHANNEL);
  const selected = new Set<string>();
  for (const id of Object.keys(destinations)) {
    const recipe = timer.selectRecipe(id);
    if (recipe) selected.add(recipeKey(recipe));
  }
  if (selected.size !== 139 + V18_STOPS.length || selected.size !== localEndpoints.size
    || [...selected].some(key => !localEndpoints.has(key))) throw new Error('Local V17.1 recipe inventory mismatch');
  for (const key of localEndpoints) approvals.add(key);
  return timer;
}
const syntheticReview = new Set<string>();
/**
 * Development-only synthetic approvals for the Stage 03 endpoint review. They are honored only for
 * the isolated review route, whose checkpoints use their own key, so they can never make an ordinary
 * development or production checkpoint depend on an approval it does not have. They are not approvals.
 */
export function enableSyntheticEndpointReview(keys: readonly string[]): void {
  for (const key of keys) {
    const [recipeId, revision] = key.split('@');
    if (!recipeRevision({ recipeId, revision: Number(revision) })) throw new Error('Unknown synthetic endpoint ' + key);
    syntheticReview.add(key);
  }
}
export const syntheticEndpointReview = (): readonly string[] => [...syntheticReview];
export function canHoldTimingEndpoint(recipe: TimingRecipe, routeId?: string): boolean {
  const key = recipeKey(recipe);
  return (REACH_TIMING_APPROVED_ENDPOINTS.has(key) && (routeId === REACH_LOCAL_ROUTE_ID || !localEndpoints.has(key))) || (routeId === REACH_TIMING_REVIEW_ROUTE_ID && syntheticReview.has(key));
}
export function remainingObservationSeconds(budget: number, completedDemonstration: number): number {
  return Math.max(0, budget - completedDemonstration);
}

interface TravelRule {
  curve: 'linear' | 'logarithmic' | 'power';
  referenceKm: DurationRange;
  boundsSeconds: DurationRange;
  logKneeKm?: number;
  powerExponent?: number;
  variationFraction: number;
}
interface Fields {
  observationSeconds?: DurationRange;
  travelSeconds?: number;
  travel?: TravelRule;
  departureSeconds?: number;
}
interface Directed extends Fields { kind: Classification; reason: string }
interface Sequence extends Fields, TimingRecipe { dwellPolicy: 'hold-final-if-approved' | 'sequence-only' }
interface Finale extends Fields, TimingRecipe {
  enabled: boolean; routeId: string; destinationId: string; direction: string; event: string;
}
interface CosmicScaleFinaleTiming {
  enabled: boolean;
  outwardSeconds: number;
  horizonSeconds: number;
  returnSeconds: number;
  allowSkipOnError?: boolean;
  /** FINALE-04: terminal stop → direct Earth return → finale (not inbound catalogue traversal). */
  expeditionFinaleLifecycle?: boolean;
}
interface Rules {
  observationSeconds: DurationRange;
  categoryObservationSeconds: Record<string, DurationRange>;
  categoryOverrides?: Record<string, Fields>;
  destinationOverrides: Record<string, Fields>;
  departureSeconds: { default: number; moon: number };
  coincidentDefaultSeconds?: number;
  directedLegOverrides: Record<string, Directed>;
  sequenceOverrides: Record<string, Sequence>;
  finaleOverrides: Record<string, Finale>;
  cosmicScaleFinale?: CosmicScaleFinaleTiming;
}
type Profile = { mode: 'audit'; legacyTable: AuditProfile }
  | { mode: TimingMode; rules: string; travel: TravelRule };
interface Bundle {
  configSchemaVersion: 1;
  revision: string;
  selection: Record<TimingMode, string>;
  profiles: Record<string, Profile>;
  ruleSets: Record<string, Rules>;
}

function check(ok: unknown, field: string): asserts ok {
  if (!ok) throw new Error('Invalid timing configuration at ' + field);
}
function object(value: unknown, path: string): Source {
  check(value !== null && typeof value === 'object' && !Array.isArray(value), path + ' (expected object)');
  return value as Source;
}
function keys(value: Source, allowed: string[], path: string): void {
  for (const key of Object.keys(value)) check(allowed.includes(key), path + '.' + key + ' (unknown field)');
}
function finite(value: unknown, lower: number, upper: number, path: string): asserts value is number {
  check(typeof value === 'number' && Number.isFinite(value) && value >= lower && value <= upper, path + ' (invalid number)');
}
function range(value: unknown, lower: number, upper: number, path: string): asserts value is DurationRange {
  check(Array.isArray(value) && value.length === 2, path + ' (expected two bounds)');
  finite(value[0], lower, upper, path + '[0]');
  finite(value[1], value[0], upper, path + '[1]');
}
const textId = (value: unknown): value is string => typeof value === 'string' && /^[A-Za-z0-9._:-]{1,96}$/.test(value);
const own = <T>(object: Record<string, T> | undefined, key: string): T | undefined =>
  object && Object.hasOwn(object, key) ? object[key] : undefined;
const minPositive = Number.MIN_VALUE;
const fieldNames = ['observationSeconds', 'travelSeconds', 'travel', 'departureSeconds'];
const auditIds = ['A', 'B', 'C', 'D'];
const MAX_REFERENCE_KM = 1e30;

function travelRule(value: unknown, path: string): void {
  const v = object(value, path);
  const parameter = v.curve === 'logarithmic' ? ['logKneeKm'] : v.curve === 'power' ? ['powerExponent'] : [];
  keys(v, ['curve', 'referenceKm', 'boundsSeconds', 'variationFraction', ...parameter], path);
  check(v.curve === 'linear' || v.curve === 'logarithmic' || v.curve === 'power', path + '.curve');
  range(v.referenceKm, minPositive, MAX_REFERENCE_KM, path + '.referenceKm');
  check(v.referenceKm[0] < v.referenceKm[1], path + '.referenceKm (references must differ)');
  range(v.boundsSeconds, minPositive, REACH_TIMING_LIMITS.cruise, path + '.boundsSeconds');
  finite(v.variationFraction, 0, 1 - Number.EPSILON, path + '.variationFraction');
  if (v.curve === 'logarithmic') {
    finite(v.logKneeKm, minPositive, MAX_REFERENCE_KM, path + '.logKneeKm');
    const [lo, hi] = v.referenceKm.map(distance => Math.log1p(distance / (v.logKneeKm as number)));
    check(Number.isFinite(hi) && hi > lo, path + ' (indistinguishable logarithmic references)');
  }
  if (v.curve === 'power') {
    finite(v.powerExponent, minPositive, 1, path + '.powerExponent');
    check((v.referenceKm[0] / v.referenceKm[1]) ** v.powerExponent < 1,
      path + ' (indistinguishable power references)');
  }
}

function fields(v: Source, path: string): void {
  if (Object.hasOwn(v, 'observationSeconds'))
    range(v.observationSeconds, minPositive, REACH_TIMING_LIMITS.dwell, path + '.observationSeconds');
  if (Object.hasOwn(v, 'departureSeconds'))
    finite(v.departureSeconds, minPositive, REACH_TIMING_LIMITS.legacy, path + '.departureSeconds');
  if (Object.hasOwn(v, 'travelSeconds'))
    finite(v.travelSeconds, minPositive, REACH_TIMING_LIMITS.cruise, path + '.travelSeconds');
  if (Object.hasOwn(v, 'travel')) {
    check(!Object.hasOwn(v, 'travelSeconds'), path + ' (choose one travel rule)');
    travelRule(v.travel, path + '.travel');
  }
}

function validateBundle(value: unknown): Bundle {
  const v = object(value, 'root');
  keys(v, ['configSchemaVersion', 'revision', 'selection', 'profiles', 'ruleSets'], 'root');
  check(v.configSchemaVersion === 1, 'configSchemaVersion');
  check(textId(v.revision), 'revision');
  const ruleSets = object(v.ruleSets, 'ruleSets');
  for (const [id, data] of Object.entries(ruleSets)) {
    const path = 'ruleSets.' + id;
    check(textId(id), path);
    const rule = object(data, path);
    keys(rule, ['observationSeconds', 'categoryObservationSeconds', 'categoryOverrides', 'destinationOverrides',
      'departureSeconds', 'flybyPolicy', 'authoredPolicy', 'coincidentDefaultSeconds', 'directedLegOverrides',
      'sequenceOverrides', 'finaleOverrides', 'cosmicScaleFinale'], path);
    range(rule.observationSeconds, minPositive, REACH_TIMING_LIMITS.dwell, path + '.observationSeconds');
    check(rule.flybyPolicy === 'accepted-control-range' && rule.authoredPolicy === 'accepted-fixed-duration', path + ' policies');
    const departure = object(rule.departureSeconds, path + '.departureSeconds');
    keys(departure, ['default', 'moon'], path + '.departureSeconds');
    for (const name of ['default', 'moon']) finite(departure[name], minPositive, REACH_TIMING_LIMITS.legacy, path + '.departureSeconds.' + name);
    for (const [category, seconds] of Object.entries(object(rule.categoryObservationSeconds, path + '.categoryObservationSeconds'))) {
      check(categories.has(category), path + '.categoryObservationSeconds.' + category);
      range(seconds, minPositive, REACH_TIMING_LIMITS.dwell, path + '.categoryObservationSeconds.' + category);
    }
    for (const scope of ['categoryOverrides', 'destinationOverrides', 'directedLegOverrides', 'sequenceOverrides', 'finaleOverrides']) {
      if (scope === 'categoryOverrides' && !Object.hasOwn(rule, scope)) continue;
      const scoped = object(rule[scope], path + '.' + scope);
      const activeEvents = new Set<string>();
      for (const [selector, value] of Object.entries(scoped)) {
        const at = path + '.' + scope + '.' + selector;
        const entry = object(value, at);
        fields(entry, at);
        if (scope === 'categoryOverrides') {
          check(categories.has(selector), at + ' (unknown category)');
          check(!(entry.observationSeconds && Object.hasOwn(rule.categoryObservationSeconds as Source, selector)),
            at + ' (duplicate category observation)');
          keys(entry, fieldNames, at);
        } else if (scope === 'destinationOverrides') {
          check(own(destinations, selector), at + ' (unknown destination)');
          keys(entry, fieldNames, at);
        } else if (scope === 'directedLegOverrides') {
          keys(entry, [...fieldNames, 'kind', 'reason'], at);
          check(own(legs, selector)?.[0] === entry.kind && entry.kind !== undefined, at + ' (unknown leg or incorrect classification)');
          check(typeof entry.reason === 'string' && entry.reason.trim(), at + '.reason');
          check(entry.kind !== 'coincident' || (!entry.travel && entry.travelSeconds), at + ' (coincident legs require a fixed duration)');
        } else if (scope === 'sequenceOverrides') {
          keys(entry, [...fieldNames, 'recipeId', 'revision', 'dwellPolicy'], at);
          // Any executable revision of the destination's recipe; overrides apply to the recipe identity.
          check(own(destinations, selector) && recipeRevision({ recipeId: entry.recipeId as string,
            revision: entry.revision as number }, selector), at + ' (unknown recipe or revision)');
          check(entry.dwellPolicy === 'hold-final-if-approved' || entry.dwellPolicy === 'sequence-only', at + '.dwellPolicy');
        } else {
          keys(entry, [...fieldNames, 'enabled', 'routeId', 'destinationId', 'direction', 'event', 'recipeId', 'revision'], at);
          check(typeof entry.enabled === 'boolean' && typeof entry.destinationId === 'string'
            && own(destinations, entry.destinationId) && (entry.direction === 'inbound' || entry.direction === 'outbound')
            && textId(entry.event) && textId(entry.routeId) && textId(entry.recipeId)
            && Number.isSafeInteger(entry.revision) && Number(entry.revision) > 0, at + ' (invalid finale)');
          const future = selector === 'future-homecoming' && entry.routeId === 'future-finale-route'
            && entry.event === 'final-arrival' && entry.destinationId === 'earth'
            && entry.direction === 'inbound' && entry.recipeId === 'future-homecoming' && entry.revision === 1;
          if (!entry.enabled && future) continue;
          check(isExpeditionTimingRoute(entry.routeId) && entry.event === 'arrival'
            && recipeRevision({ recipeId: entry.recipeId, revision: entry.revision as number }, entry.destinationId),
            at + ' (unknown finale event or recipe)');
          const event = JSON.stringify([entry.routeId, entry.direction, entry.destinationId, entry.event]);
          check(!entry.enabled || !activeEvents.has(event), at + ' (ambiguous enabled event)');
          if (entry.enabled) activeEvents.add(event);
        }
      }
    }
    if (Object.hasOwn(rule, 'cosmicScaleFinale')) {
      const finale = object(rule.cosmicScaleFinale, path + '.cosmicScaleFinale');
      keys(finale, ['enabled', 'outwardSeconds', 'horizonSeconds', 'returnSeconds', 'allowSkipOnError', 'expeditionFinaleLifecycle'], path + '.cosmicScaleFinale');
      if (Object.hasOwn(finale, 'expeditionFinaleLifecycle'))
        check(typeof finale.expeditionFinaleLifecycle === 'boolean', path + '.cosmicScaleFinale.expeditionFinaleLifecycle');
      check(typeof finale.enabled === 'boolean', path + '.cosmicScaleFinale.enabled');
      finite(finale.outwardSeconds, 20, REACH_COSMIC_SCALE_FINALE_LIMITS.outwardMax,
        path + '.cosmicScaleFinale.outwardSeconds');
      finite(finale.horizonSeconds, 5, REACH_COSMIC_SCALE_FINALE_LIMITS.horizonMax,
        path + '.cosmicScaleFinale.horizonSeconds');
      finite(finale.returnSeconds, 20, REACH_COSMIC_SCALE_FINALE_LIMITS.returnMax,
        path + '.cosmicScaleFinale.returnSeconds');
      if (Object.hasOwn(finale, 'allowSkipOnError'))
        check(typeof finale.allowSkipOnError === 'boolean', path + '.cosmicScaleFinale.allowSkipOnError');
    }
    if (Object.hasOwn(rule, 'coincidentDefaultSeconds'))
      finite(rule.coincidentDefaultSeconds, minPositive, REACH_TIMING_LIMITS.cruise, path + '.coincidentDefaultSeconds');
    else for (const [pair, [kind]] of Object.entries(legs))
      if (kind === 'coincident') check(Object.hasOwn(rule.directedLegOverrides as Source, pair), path + ' (missing coincident rule ' + pair + ')');
  }
  const profiles = object(v.profiles, 'profiles');
  for (const [id, data] of Object.entries(profiles)) {
    const path = 'profiles.' + id;
    check(textId(id), path);
    const profile = object(data, path);
    if (profile.mode === 'audit') {
      keys(profile, ['mode', 'legacyTable'], path);
      check(auditIds.includes(profile.legacyTable as string), path + '.legacyTable');
    } else {
      keys(profile, ['mode', 'travel', 'rules'], path);
      check(profile.mode === 'screensaver' || profile.mode === 'game', path + '.mode');
      check(typeof profile.rules === 'string' && Object.hasOwn(ruleSets, profile.rules), path + '.rules');
      travelRule(profile.travel, path + '.travel');
    }
  }
  const selection = object(v.selection, 'selection');
  keys(selection, ['screensaver', 'game'], 'selection');
  for (const mode of ['screensaver', 'game'] as const) {
    const selected = selection[mode];
    check(typeof selected === 'string' && (own(profiles, selected) as Profile | undefined)?.mode === mode,
      'selection.' + mode + ' (unknown or incompatible profile)');
  }
  return v as unknown as Bundle;
}

function parseBundle(raw: string): Bundle {
  const data: unknown = JSON.parse(raw);
  const stack: Set<string>[] = [];
  // JSON.parse accepts duplicate keys. Scan its already validated token stream.
  for (const token of raw.matchAll(/"(?:\\.|[^"\\])*"(\s*:)?|[{}\[\]]/gs)) {
    const value = token[0];
    if (value === '{' || value === '[') stack.push(new Set());
    else if (value === '}' || value === ']') stack.pop();
    else if (token[1]) {
      const name: string = JSON.parse(value.slice(0, -token[1].length));
      const scope = stack.at(-1)!;
      check(!scope.has(name), name + ' (duplicate key)');
      scope.add(name);
    }
  }
  return validateBundle(data);
}

export function scaledCruiseSeconds(distanceKm: number, travel: TravelRule, draw: number): number {
  const [lo, hi] = travel.referenceKm, [minimum, maximum] = travel.boundsSeconds;
  const distance = Math.min(hi, Math.max(lo, distanceKm));
  let fraction = (distance - lo) / (hi - lo);
  if (travel.curve === 'logarithmic') {
    const knee = travel.logKneeKm!;
    const base = Math.log1p(lo / knee);
    fraction = (Math.log1p(distance / knee) - base) / (Math.log1p(hi / knee) - base);
  } else if (travel.curve === 'power') {
    const base = (lo / hi) ** travel.powerExponent!;
    fraction = ((distance / hi) ** travel.powerExponent! - base) / (1 - base);
  }
  const duration = (minimum + (maximum - minimum) * fraction) * (1 + travel.variationFraction * (2 * draw - 1));
  return Math.min(maximum, Math.max(minimum, duration));
}

export interface TimingContext {
  phase: 'cruise' | 'departure' | 'demonstration' | 'dwell' | 'flyby';
  destinationId: string;
  pair?: string;
  scientificKm?: number;
  scientificBasis?: string;
  event?: 'arrival';
  encounterId?: string;
  authoredRecipe?: TimingRecipe;
  direction: 'outbound' | 'inbound';
  seed: string;
  cycle: number;
  completedDemonstration?: number;
  /** Route of the visit; only the isolated review route honors synthetic endpoint approvals. */
  routeId?: string;
}
export interface TimingResolution extends TimingContext {
  configSchemaVersion: 1; revision: string; profileId: string; mode: TimingMode;
  seconds: number; rule: string; reason?: string; recipe?: TimingRecipe;
}
const choose = ([min, max]: DurationRange, draw: number): number => min + (max - min) * draw;

export class ReachExpeditionTiming {
  private bundle = validateBundle(defaults);

  /** `recipeChannel` picks revisions for new visits only; it is independent of the timing profile. */
  constructor(readonly mode: TimingMode, readonly explicitProfile?: string,
    readonly recipeChannel: RecipeChannel = 'accepted') {}

  /** The recipe a new authored visit to `destinationId` uses on this instance's channel. */
  selectRecipe(destinationId: string): TimingRecipe | undefined {
    const selected = selectRecipe(destinationId, this.recipeChannel);
    return selected && { recipeId: selected.recipeId, revision: selected.revision };
  }

  get revision(): string { return this.bundle.revision; }
  get profileId(): string { return this.explicitProfile ?? this.bundle.selection[this.mode]; }

  assertSelection(): void {
    this.profile(this.bundle);
  }

  replace(raw: string): void {
    const candidate = parseBundle(raw);
    this.profile(candidate);
    this.bundle = candidate;
  }

  private profile(bundle: Bundle): Profile {
    const id = this.explicitProfile ?? bundle.selection[this.mode];
    const profile = own(bundle.profiles, id);
    check(profile && (profile.mode === this.mode || profile.mode === 'audit' && this.mode === 'screensaver'),
      'profile ' + id + ' (unknown or incompatible selection)');
    return profile;
  }

  private activeRules(bundle = this.bundle): Rules {
    const profile = this.profile(bundle);
    check(profile.mode !== 'audit', 'active timing rules');
    const rules = own(bundle.ruleSets, profile.rules);
    check(rules, 'rule set ' + profile.rules);
    return rules;
  }

  /** Terminal-expedition cosmic-scale finale (R3), independent of ordinary cruise and observation timing. */
  cosmicScaleFinale(): CosmicScaleFinaleConfig | null {
    const rules = this.activeRules();
    if (!Object.hasOwn(rules, 'cosmicScaleFinale')) return null;
    const entry = object(rules.cosmicScaleFinale, 'cosmicScaleFinale');
    if (!entry.enabled) return null;
    return { enabled: true,
      durations: { outward: entry.outwardSeconds as number, observation: entry.horizonSeconds as number,
        back: entry.returnSeconds as number },
      allowSkipOnError: (entry.allowSkipOnError as boolean | undefined) !== false,
      expeditionFinaleLifecycle: entry.expeditionFinaleLifecycle === true };
  }

  resolve(context: TimingContext, sample?: number): TimingResolution {
    const bundle = this.bundle;
    const profileId = this.profileId;
    const profile = this.profile(bundle);
    const { destinationId, pair, phase } = context;
    const stop = own(destinations, destinationId);
    check(stop, 'destination ' + destinationId);
    const leg = pair === undefined ? undefined : own(legs, pair);
    check(pair === undefined || leg, 'directed leg ' + pair);
    const draw = (identity: string) => sample ?? reachTimingDraw(context.seed, context.cycle, identity,
      context.direction, phase);
    const result = (seconds: number, rule: string, details?: { reason?: string; recipe?: TimingRecipe }): TimingResolution =>
      ({ ...context, configSchemaVersion: 1, revision: bundle.revision, profileId,
        mode: this.mode, seconds, rule, ...details });
    // A saved or active visit resolves against its own executable revision; never the newest one.
    const executable = context.authoredRecipe ? recipeRevision(context.authoredRecipe, destinationId)
      : selectRecipe(destinationId, this.recipeChannel);
    if (context.authoredRecipe) check(executable, 'authored recipe ' + destinationId);
    const recipe = executable && { recipeId: executable.recipeId, revision: executable.revision,
      seconds: executable.demonstrationSeconds };
    const encounter = own(catalogue.authoredEncounters as Record<string, string>, destinationId);
    if (encounter && context.encounterId !== undefined)
      check(context.encounterId === encounter, 'authored encounter ' + destinationId);
    const audit = profile.mode === 'audit' ? auditIds.indexOf(profile.legacyTable) : -1;
    if (phase === 'demonstration') {
      check(recipe, 'authored destination ' + destinationId);
      return result(recipe.seconds, 'authored recipe', { recipe });
    }
    if (phase === 'flyby') return result(choose(stop[3 + Math.max(0, audit)] as DurationRange, draw(destinationId)),
      audit < 0 ? 'accepted flyby' : 'legacy flyby');
    if (phase === 'cruise') {
      finite(context.scientificKm, 0, MAX_REFERENCE_KM, 'scientificKm');
      check(leg && (context.scientificKm === 0) === (leg[0] === 'coincident'), 'scientific leg classification ' + pair);
    }
    if (profile.mode === 'audit') {
      if (phase === 'cruise') return result(choose(leg![1 + audit] as DurationRange, draw(pair!)), 'legacy directed table');
      if (phase === 'departure') return result(stop[1] === 'flyby' ? 7 : 10, 'legacy departure');
      return (context.completedDemonstration ?? 0) > 0 ? result(0, 'legacy sequence only')
        : result(choose(stop[3 + audit] as DurationRange, draw(destinationId)), 'legacy observation');
    }
    const rules = bundle.ruleSets[profile.rules];
    const sequence = context.event === 'arrival' ? own(rules.sequenceOverrides, destinationId) : undefined;
    const finale = Object.entries(rules.finaleOverrides).find(([, entry]) => entry.enabled
      && entry.routeId === (this.mode === 'game' ? REACH_GAME_TIMING_ROUTE_ID : REACH_TIMING_ROUTE_ID)
      && entry.event === context.event && entry.destinationId === destinationId && entry.direction === context.direction);
    const directed = pair ? own(rules.directedLegOverrides, pair) : undefined;
    const category = own(rules.categoryOverrides, stop[0]);
    const order: [string, Fields | undefined][] = [
      [finale ? 'finale ' + finale[0] : 'finale', finale?.[1]], ['sequence ' + destinationId, sequence],
      ['directed leg ' + pair, directed], ['destination ' + destinationId, own(rules.destinationOverrides, destinationId)],
      ['category ' + stop[0], category ?? { observationSeconds: own(rules.categoryObservationSeconds, stop[0]) }],
    ];
    // A category can supply an independent travel rule and a legacy-form observation window.
    if (category && !category.observationSeconds)
      order.push(['category ' + stop[0], { observationSeconds: own(rules.categoryObservationSeconds, stop[0]) }]);
    if (phase === 'cruise') {
      const distance = context.scientificKm!;
      for (const [rule, entry] of order) {
        if (entry?.travelSeconds !== undefined) return result(entry.travelSeconds, rule, entry === directed ? { reason: directed.reason } : undefined);
        if (distance > 0 && entry?.travel) return result(scaledCruiseSeconds(distance, entry.travel, draw(pair!)), rule,
          entry === directed ? { reason: directed.reason } : undefined);
      }
      if (distance === 0) return result(rules.coincidentDefaultSeconds!, 'coincident default');
      return result(scaledCruiseSeconds(distance, profile.travel, draw(pair!)), 'profile curve');
    }
    if (phase === 'departure') {
      const field = order.find(([, entry]) => entry?.departureSeconds !== undefined);
      return field ? result(field[1]!.departureSeconds!, field[0])
        : result(stop[1] === 'flyby' ? rules.departureSeconds.moon : rules.departureSeconds.default, 'profile departure');
    }
    const field = order.find(([, entry]) => entry?.observationSeconds !== undefined);
    const budget = choose(field?.[1]?.observationSeconds ?? rules.observationSeconds, draw(destinationId));
    const completed = context.completedDemonstration ?? 0;
    const approved = recipe !== undefined && canHoldTimingEndpoint(recipe, context.routeId);
    const sequenceOnly = completed > 0 && (!approved || sequence?.dwellPolicy === 'sequence-only');
    const seconds = sequenceOnly ? 0 : remainingObservationSeconds(budget, completed);
    if (sequenceOnly) return result(0, 'sequence only', { reason: approved
      ? 'Sequence-only dwell policy.' : 'No approved stable endpoint; sequence-only pending Audit 04.' });
    return result(seconds, field?.[0] ?? 'profile observation',
      field?.[1] === directed && directed ? { reason: directed.reason } : undefined);
  }
}
