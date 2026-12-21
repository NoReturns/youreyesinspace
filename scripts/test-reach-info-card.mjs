import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve as resolvePath } from 'node:path';
import * as THREE from 'three';
import { rolldown } from 'rolldown';

const bundle = await rolldown({
  input: '\0reach-info-card-test',
  transform: { define: { 'import.meta.env.BASE_URL': '"/"' } },
  external: (id) => id === 'three' || id.includes('i18n'),
  plugins: [{
    name: 'reach-info-card-test',
    resolveId(id, importer) {
      if (id === '\0reach-info-card-test') return id;
      if (id.endsWith('?raw') && importer) return `${resolvePath(dirname(importer), id.slice(0, -4))}?raw`;
    },
    load(id) {
      if (id === '\0reach-info-card-test')
        return `
          export { reachInfoTarget, reachInfoSide, reachInfoPlacement, reachInfoOpacity } from './src/reach/ReachInfoCard.ts';
          export { isReachEarthDistance, reachSolarEarthDistance, REACH_CATALOG_EARTH_DISTANCES } from './src/reach/ReachEarthDistance.ts';
          export { REACH_PRODUCTION_ROUTE } from './src/reach/ReachVoyageDirector.ts';
          export { REACH_DEVELOPER_INFO } from './src/reach/ReachStage1.ts';
          export { destinationRef } from './src/reach/ReachDestinations.ts';
          export { reachPilotDistanceRows, REACH_PILOT_CATALOGUE } from './src/reach/ReachPilotAstronomy.ts';
          export { GalaxyIndex } from './src/galaxy/galaxies.ts';
          export { REACH_STELLAR_CATALOGUE, reachStellarDistanceRows, reachStellarStatus } from './src/reach/ReachStellarCatalogue.ts';
          export { REACH_DEEP_CATALOGUE, reachDeepDistanceRows } from './src/reach/ReachDeepCatalogue.ts';
          export { REACH_ENCOUNTER_IMAGES } from './src/reach/ReachEncounterImages.ts';
          export { UI } from './src/ui/UI.ts';
          export { SOLAR_SYSTEM } from './src/data/solarSystem.ts';`;
      if (id.endsWith('?raw')) return `export default ${JSON.stringify(readFileSync(id.slice(0, -4), 'utf8'))};`;
    },
  }],
});
const output = await bundle.generate({ format: 'cjs' });
const module = { exports: {} };
new Function('require', 'module', 'exports', output.output[0].code)(
  (id) => id === 'three' ? THREE : { _: text => text, fixed: String, fmtNum: String },
  module, module.exports);
const { reachInfoTarget, reachInfoSide, reachInfoPlacement, reachInfoOpacity } = module.exports;

assert.equal(reachInfoSide(-0.6, null), 'right');
assert.equal(reachInfoSide(0.6, null), 'left');
assert.equal(reachInfoSide(0, null), 'left');
assert.equal(reachInfoSide(0, 'right'), 'left');
assert.equal(reachInfoSide(-0.1, 'right'), 'right');
assert.equal(reachInfoSide(-0.1, 'left'), 'left');
assert.equal(reachInfoSide(-0.2, 'left'), 'right');
assert.deepEqual(reachInfoPlacement(-0.5, 0, 30, 1200, 800, null),
  { side: 'right', vertical: 'center', width: 400, availableHeight: 688, edgeInset: 32, verticalInset: 48 });
assert.deepEqual(reachInfoPlacement(0.5, 0, 30, 1200, 800, null),
  { side: 'left', vertical: 'center', width: 400, availableHeight: 688, edgeInset: 32, verticalInset: 48 });
assert.deepEqual(reachInfoPlacement(0, 0, 30, 1200, 800, null),
  { side: 'left', vertical: 'center', width: 400, availableHeight: 688, edgeInset: 32, verticalInset: 48 });
assert.equal(reachInfoPlacement(0, 0.5, 90, 320, 600, null).vertical, 'bottom');
const oversized = reachInfoPlacement(0, 0, 800, 320, 140, null);
assert.equal(oversized.availableHeight, 70);
assert.equal(oversized.width, 128);
const limited = reachInfoPlacement(0, 0, 40, 600, 400, null);
assert.equal(limited.width, 212);
assert.equal(limited.edgeInset + limited.width + 16, 300 - 40);

const earth = { stop: { id: 'earth', profile: 'planet' }, elapsed: 0, remaining: 30, departing: true };
const star = { stop: { id: 'star:c64548', profile: 'star',
  ref: { kind: 'star', starId: 'c64548' } }, elapsed: 8, remaining: 20, departing: true };
const resolve = (stop) => stop.ref ?? { kind: 'body', systemId: 'c0', bodyId: stop.id };
assert.deepEqual(reachInfoTarget(earth, true, resolve), { kind: 'body', systemId: 'c0', bodyId: 'earth' });
assert.deepEqual(reachInfoTarget(star, true, resolve), { kind: 'star', starId: 'c64548' });
assert.equal(reachInfoTarget(star, false, resolve), null);
assert.equal(reachInfoTarget(null, true, resolve), null);
assert.equal(reachInfoTarget(null, false, resolve), null);
assert.equal(reachInfoOpacity(earth), 0);
assert.equal(reachInfoOpacity({ ...earth, elapsed: 2 }), 0.4);
assert.equal(reachInfoOpacity({ ...star, elapsed: 26, remaining: 2 }), 0.4);
assert.equal(reachInfoOpacity(star), 1);
assert.equal(reachInfoOpacity(null), 0);
assert.equal(reachInfoOpacity({ ...star, remaining: 0 }), 0);
assert.equal(reachInfoOpacity({ ...star, remaining: 0, departing: false }), 1);
for (const [duration, fade] of [[8, 2], [9, 2.25], [20, 5], [60, 5]]) {
  const opacityAt = (elapsed) => reachInfoOpacity({ ...earth, elapsed, remaining: duration - elapsed });
  assert.equal(opacityAt(0), 0, `${duration}s starts transparent`);
  assert.equal(opacityAt(fade / 2), 0.5, `${duration}s fades in`);
  assert.equal(opacityAt(fade), 1, `${duration}s reaches full opacity`);
  assert.equal(opacityAt(duration / 2), 1, `${duration}s has a reading interval`);
  assert.equal(opacityAt(duration - fade), 1, `${duration}s remains visible before fade-out`);
  assert.equal(opacityAt(duration - fade / 2), 0.5, `${duration}s fades out`);
  assert.equal(opacityAt(duration), 0, `${duration}s ends transparent`);
}
assert.equal(reachInfoOpacity({ ...earth, elapsed: 0, remaining: 0 }), 0);

// Keep the explorer's original controls and update path while Reach uses the passive card.
const html = readFileSync('index.html', 'utf8');
const main = readFileSync('src/main.ts', 'utf8');
const css = readFileSync('src/style.css', 'utf8');
for (const id of ['act-goto', 'act-center', 'act-follow', 'info-close', 'info-expand'])
  assert.ok(html.includes(`id="${id}"`), `explorer control ${id} retained`);
assert.match(main, /if \(!REACH_MODE\) this\.ui\.update\(/);
assert.match(main, /this\.panorama\?\.isPrimaryDisplay !== false/);
assert.match(css, /body\.reach-mode #info \.info-actions \{ display: none !important; \}/);
assert.match(css, /body\.reach-mode #info \.info-head-btns,/);
assert.match(css, /body\.reach-mode #info \{[\s\S]*?max-height: none; overflow-y: visible;/);

const ui = readFileSync('src/ui/UI.ts', 'utf8');
assert.equal(ui.split('Işık yolculuğu (kameradan)').length - 1, 7,
  'all seven camera-relative light-time rows use the same label');
assert.ok(!ui.includes('Işık yolculuğu (buradan)'), 'old camera-relative label removed');
assert.equal(JSON.parse(readFileSync('src/i18n/locales/en/ui.json', 'utf8'))
  ['Işık yolculuğu (kameradan)'], 'Light Travel Time (From Camera)');
const cardLabels = [
  'Kameraya uzaklık', 'Güneş\'e uzaklık', 'Model uzaklığı (Güneş\'ten)',
  'Katalog uzaklığı (Dünya\'dan)', 'Görünür kadir (kameradan)',
  'Görünür kadir (Dünya\'dan)', 'Katalog görünür kadir (Dünya\'dan)',
  'Mutlak kadir', 'Açısal yarıçap (kameradan)', 'Görsel model yarıçapı',
  'Fiziksel çap (katalog)', 'Fiziksel boyut (katalog)', 'Model çapı',
  'Işık yolculuğu (kameradan)', 'Işık yolculuğu (Dünya\'dan)',
  'Fotoğraf: {source}. Üç boyutlu bulut görsel bir modeldir.',
];
for (const label of cardLabels) {
  assert.ok(ui.includes(label.replaceAll("'", "\\'")), `card uses ${label}`);
  for (const lang of ['en', 'de', 'es', 'fr']) {
    const dict = JSON.parse(readFileSync(`src/i18n/locales/${lang}/ui.json`, 'utf8'));
    assert.ok(dict[label], `${lang} translates ${label}`);
  }
}
assert.doesNotMatch(ui, /rows\.push\(\['Işık gecikmesi(?: \(Dünya\))?'/);
assert.match(ui, /if \(k === 'Uzaklık'\) rows\.push\(\['Katalog uzaklığı/);
assert.match(ui, /if \(k === 'Görünür kadir'\) rows\.push\(\['Katalog görünür kadir/);
const landmarks = readFileSync('src/data/landmarks.ts', 'utf8');
assert.match(landmarks, /id: 'l-30dor'[\s\S]*?facts: \{ 'Uzaklık': '49,6 kpc \(LMC\)'/);
assert.match(ui, /const photo = LANDMARK_IMAGES\[d\.id\]/);
assert.match(ui, /isReachBodyEncounter\(stage1\)[\s\S]{0,200}reachSolarEarthDistance\(body\.position\.distanceTo\(home\.position\)\)/);

const { REACH_PRODUCTION_ROUTE, REACH_DEVELOPER_INFO, REACH_CATALOG_EARTH_DISTANCES, destinationRef,
  isReachEarthDistance, reachSolarEarthDistance } = module.exports;
// V16 cards qualify reconstructed, adopted and host distances explicitly.
const qualifiedV16 = new Set([
  'About 350 light-years (adopted)',
  'About 2,300 light-years (adopted)',
  'About 2,400 light-years (parallax estimate)',
  'About 4,800 light-years (associated pulsar estimate)',
  'About 7,800 light-years (adopted study distance)',
  'About 10,400 light-years (model-dependent expansion estimate)',
  'About 26,700 light-years to the Galactic centre',
  'About 162,000 light-years (Large Magellanic Cloud)',
  'About 180,000 light-years (near-end distance proxy)',
  'About 55 million light-years (adopted Virgo distance)',
  'About 131 million light-years (kinematic study distance)',
  'About 4.1 billion light-years to the lens (light-travel distance)',
  'Foreground lens about 2.3 billion light-years (light-travel distance)',
  'About 200 million light-years (adopted)',
  // V17 cards keep their accepted qualifiers.
  'About 400 light-years (adopted; published values reach 500)',
  'About 3,400 light-years (adopted)',
  'About 5,000 light-years (orbital; other values reach 6,000)',
  'About 26,700 light-years (adopted Galactic Centre distance)',
  'About 1,270 light-years (other values reach 1,330)',
  'About 3,000 light-years (uncertain by a third or more)',
  'About 800 light-years at its nearest',
]);
// Arrokoth and 67P cards measure the simulated geocentric separation at runtime (UI.ts).
const solarCards = new Set(['arrokoth', 'comet-67p']);
const distances = REACH_PRODUCTION_ROUTE.stops.map(stop => {
  const ref = destinationRef(stop);
  const solarKm = stop.id === 'earth' ? 0 : 384_400;
  const distance = solarCards.has(stop.id) ? reachSolarEarthDistance(6e9)
    : REACH_DEVELOPER_INFO[stop.developerEncounter]?.distance ?? REACH_CATALOG_EARTH_DISTANCES[stop.id]
    ?? (ref.kind === 'body' && ref.systemId === 'c0' ? reachSolarEarthDistance(solarKm) : '');
  assert.ok(isReachEarthDistance(distance) || qualifiedV16.has(distance), `${stop.id}: invalid Earth distance "${distance}"`);
  return distance;
});
assert.equal(distances.length, 250);
assert.equal(distances[0], '0 km');
for (const [key, { distance }] of Object.entries(REACH_DEVELOPER_INFO))
  // Body encounters (isReachBodyEncounter: V17 bodies and V18 Batch 2) replace this fallback with the simulated distance.
  if (!['arrokoth', 'comet67p', 'didymos', 'hyperion', 'chariklo'].includes(key)) assert.ok(isReachEarthDistance(distance) || qualifiedV16.has(distance), distance);
for (const invalid of ['', 'Redshift 1.14', 'In the Fireworks Galaxy', 'Light traveled about 3.5 billion years',
  'About 14 million light-years, assuming proximity to M94', '35', 'About 3 km and redshift 1.14', '10 million ly?'])
  assert.equal(isReachEarthDistance(invalid), false, invalid);
assert.equal(reachSolarEarthDistance(384_400), 'About 384,000 km (simulated position)');
assert.equal(reachSolarEarthDistance(149_597_870.7), 'About 1 AU (simulated position)');
assert.throws(() => reachSolarEarthDistance(Infinity));
assert.throws(() => reachSolarEarthDistance(-1));

console.log('PASS 250 Earth distance entries, malformed value rejection, card layout, provenance and explorer controls');

const { UI, reachPilotDistanceRows, REACH_PILOT_CATALOGUE, REACH_ENCOUNTER_IMAGES } = module.exports;
const panel = Object.assign(Object.create(UI.prototype), {
  host: { universe: { current: { byId: new Map() } }, camera: { position: new THREE.Vector3() } },
  info: { dataset: {}, style: { setProperty() {} } },
  infoName: {}, infoType: {}, infoParent: {}, infoBody: {}, infoDesc: {},
});
const cygnus = {
  id: 'cygx1', name: 'Cygnus X-1', children: [], radius: 62.6, position: new THREE.Vector3(2504, 0, 0),
  data: { type: 'blackhole', mass: 4.216e31, appearance: { kind: 'none' },
    facts: { 'Uzaklık': '2 220 pc (7 240 ışık yılı)', 'Yoldaş': 'HDE 226868' } },
};
const placement = reachInfoPlacement(0, 0, 30, 1280, 720, null);

function render(body, galaxy, image, id, scienceRows, encounter) {
  // Advance past the UI update throttle without waiting through a real observation.
  panel.lastInfoUpdate = -Infinity;
  panel.updateReachInfo(body, null, placement, 1, null, galaxy, image, encounter, 0, id, false, undefined, scienceRows);
  return [...panel.infoBody.innerHTML.matchAll(/<dt>(.*?)<\/dt><dd>(.*?)<\/dd>/g)].map((match) => match.slice(1));
}

const scienceBefore = structuredClone([...REACH_PILOT_CATALOGUE]);
for (const [body, galaxy, image, id] of [
  [cygnus, null, undefined, 'cygx1'],
  [null, 57, 'horseshoe', 'galaxy:g57'],
]) {
  const calibrated = reachPilotDistanceRows(id);
  const sourceBefore = structuredClone(calibrated);
  const legacy = render(body, galaxy, image, id, undefined);
  const expected = render(body, galaxy, image, id, calibrated);
  assert.deepEqual(expected.slice(0, sourceBefore.length), sourceBefore);
  assert.equal(new Set(expected.map(([label]) => label)).size, expected.length, id);
  for (let refresh = 0; refresh < 300; refresh++) {
    assert.deepEqual(render(body, galaxy, image, id, calibrated), expected, id);
    assert.deepEqual(render(body, galaxy, image, id, undefined), legacy, id);
  }
  assert.deepEqual(reachPilotDistanceRows(id), sourceBefore, id);
  if (image) {
    assert.deepEqual(legacy.slice(1), REACH_ENCOUNTER_IMAGES[image].details.rows);
    assert.ok(!expected.some(([label]) => legacy.some(([old]) => old === label)));
    assert.equal(panel.infoDesc.textContent, REACH_ENCOUNTER_IMAGES[image].caption);
  } else {
    assert.deepEqual(legacy[0], ['Distance from Earth', 'About 7,200 light-years']);
    assert.deepEqual(expected[0], ['Navigation distance', 'About 7,241 light-years (2.22 kpc)']);
    assert.ok(legacy.some(([label, value]) => label === 'Uzaklık' && value === '2 220 pc (7 240 ışık yılı)'));
    assert.ok(!expected.some(([label]) => label === 'Uzaklık'));
    assert.deepEqual(expected.slice(sourceBefore.length), legacy.slice(1).filter(([label]) => label !== 'Uzaklık'));
  }
}
const lensCardCases = [
  ['l-v14-refsdal', 'refsdal-delay'],
  ['l-v14-einsteincross', 'einstein-cross'],
  ['l-v14-sunburst', 'sunburst-arcs'],
  ['l-v16-dragon-arc', 'dragon-arc'],
  ['l-v16-zigzag', 'zigzag'],
];
for (const [id, encounter] of lensCardCases) {
  const authoritative = reachPilotDistanceRows(id);
  const before = structuredClone(authoritative);
  const legacy = render(null, 0, undefined, id, undefined, encounter);
  // Authored cards normally get a landmark identity. The inert galaxy index here only
  // supplies a stable card identity before the authored branch.
  assert.deepEqual(legacy[0], ['Distance from Earth', REACH_DEVELOPER_INFO[encounter].distance]);
  assert.equal(panel.infoDesc.textContent, REACH_DEVELOPER_INFO[encounter].description);
  const expected = render(null, 0, undefined, id, authoritative, encounter);
  assert.deepEqual(expected, before);
  assert.equal(new Set(expected.map(([label]) => label)).size, expected.length);
  for (const label of ['Foreground lens (navigation)', 'Foreground light travel',
    'Background source (comoving)', 'Background light travel'])
    assert.equal(expected.filter(row => row[0] === label).length, 1, id);
  if (encounter === 'zigzag') {
    assert.ok(expected.some(row => row[0] === 'Intermediate lens light travel'));
    assert.ok(expected.some(row => row[0] === 'Intermediate lens (comoving)'));
  }
  const description = REACH_DEVELOPER_INFO[encounter].calibratedDescription ?? REACH_DEVELOPER_INFO[encounter].description;
  assert.equal(panel.infoDesc.textContent, description);
  assert.ok(!description.includes('away by light travel.'));
  assert.ok(expected.length <= 7);
  for (let repeat = 0; repeat < 300; repeat++) {
    assert.deepEqual(render(null, 0, undefined, id, authoritative, encounter), expected);
    assert.deepEqual(render(null, 0, undefined, id, undefined, encounter), legacy);
  }
  assert.deepEqual(authoritative, before);
}
assert.deepEqual([...REACH_PILOT_CATALOGUE], scienceBefore);
console.log('PASS five migrated lens cards across 300 refreshes per metric');
console.log('PASS Cygnus and Horseshoe rendering across 300 refreshes per metric, shared catalogue integrity and V17 rows');

const { REACH_DEEP_CATALOGUE, reachDeepDistanceRows } = module.exports;
const { GalaxyIndex } = module.exports;
const galaxyIndex = new GalaxyIndex();
panel.host.universe.galaxies = galaxyIndex;
panel.host.universe.galaxyRelative = () => new THREE.Vector3(1e10, 0, 0);
panel.host.galaxySprites = { apparentMag: () => 0, apparent: () => ({ angRad: 0.01 }) };
const snapshot = structuredClone([...REACH_DEEP_CATALOGUE]);
for (const [id, { record, anchor }] of REACH_DEEP_CATALOGUE) {
  if (REACH_PILOT_CATALOGUE.has(id)) {
    assert.deepEqual(reachDeepDistanceRows(id), reachPilotDistanceRows(id), id);
    continue;
  }
  const stop = REACH_PRODUCTION_ROUTE.stops.find(stop => stop.id === id);
  assert.ok(stop, id);
  const ref = destinationRef(stop);
  const galaxy = ref.kind === 'galaxy' ? Number(ref.galaxyId.replace(/^g/, '')) : 0;
  const subject = ref.kind === 'body' ? { ...cygnus, id, name: anchor.subject } : null;
  const actual = rows => render(subject, galaxy, stop.encounterImage, id, rows, stop.developerEncounter);
  const authoritative = reachDeepDistanceRows(id);
  const before = structuredClone(authoritative);
  const legacy = actual(undefined);
  const legacyDesc = panel.infoDesc.textContent;
  const expected = actual(authoritative);
  assert.deepEqual(expected.slice(0, before.length), before, id);
  assert.equal(new Set(expected.map(([label]) => label)).size, expected.length, id);
  assert.ok(!expected.some(([label]) => label === 'Distance from Earth' || label.includes("Güneş")), id);
  if (record.kind === 'extended') assert.ok(expected.some(([label]) => label === 'Representative waypoint'), id);
  if (anchor.distance.observation.association === 'proxy')
    assert.ok(expected.some(([label]) => label === 'Distance proxy'), id);
  const expectedDesc = panel.infoDesc.textContent;
  for (let index = 0; index < 300; index++) {
    assert.deepEqual(actual(authoritative), expected, id);
    assert.equal(panel.infoDesc.textContent, expectedDesc, id);
    assert.deepEqual(actual(undefined), legacy, id);
    assert.equal(panel.infoDesc.textContent, legacyDesc, id);
  }
  assert.deepEqual(authoritative, before, id);
  assert.ok(Object.isFrozen(authoritative) && authoritative.every(Object.isFrozen), id);
  if (id === 'l-v12-ngc4532') assert.ok(expected.some(([label, value]) =>
    label === 'Projected ALFALFA H I extension' && value === '500 kpc'));
  if (id === 'galaxy:g56') {
    const foreground = legacy.find(([label]) => label === 'Foreground NGC 7320');
    assert.ok(foreground);
    assert.deepEqual(expected.filter(([label]) => label === foreground[0]), [foreground]);
    assert.ok(!expected.some(([label]) => label === 'Interacting group'));
  }
}
assert.deepEqual([...REACH_DEEP_CATALOGUE], snapshot);
console.log('PASS all Stage 4B cards across 300 refreshes per metric and accepted control metadata');

const { REACH_STELLAR_CATALOGUE, reachStellarDistanceRows, reachStellarStatus } = module.exports;
for (const [id, { record }] of REACH_STELLAR_CATALOGUE) {
  const rows = reachStellarDistanceRows(id);
  if (REACH_DEEP_CATALOGUE.has(id)) {
    assert.deepEqual(rows, reachDeepDistanceRows(id), id);
    continue;
  }
  assert.equal(record.kind, 'single');
  assert.ok(Object.isFrozen(rows) && rows.every(Object.isFrozen), id);
  assert.equal(rows[0][0], 'Navigation distance');
  assert.equal(rows[0][1].startsWith('Provisional:'), reachStellarStatus(id) === 'provisional');
  assert.equal(rows.at(-1)[1], record.target.subject);
  const interval = rows.find(([label]) => label === 'Measurement interval');
  if (interval) {
    const [, lower, upper] = interval[1].match(/^([\d.,]+) to ([\d.,]+) k?pc$/) ?? [];
    assert.ok(lower && upper && lower !== upper, id);
  }
}
const rAqr = reachStellarDistanceRows('l-v16-r-aquarii');
const rAqrLegacy = render(null, 0, undefined, 'l-v16-r-aquarii', undefined, 'r-aquarii');
for (let index = 0; index < 300; index++) {
  assert.deepEqual(render(null, 0, undefined, 'l-v16-r-aquarii', rAqr, 'r-aquarii'), rAqr);
  assert.deepEqual(render(null, 0, undefined, 'l-v16-r-aquarii', undefined, 'r-aquarii'), rAqrLegacy);
}
assert.match(reachStellarDistanceRows('l-v17-epsaur')[0][1], /unresolved/);
console.log('PASS Stage 4C catalogue precedence, card immutability, and 300 paired R Aquarii refreshes');

{
  // VISUAL-02 Pass 08: every moon flyby shows a compact card that fades within the flyby and leaves its timing alone.
  const { SOLAR_SYSTEM } = module.exports;
  const moons = REACH_PRODUCTION_ROUTE.stops.filter(stop => stop.profile === 'moon').map(stop => stop.id);
  assert.deepEqual(moons.slice().sort(), ['ariel', 'callisto', 'charon', 'deimos', 'dione', 'enceladus', 'europa', 'ganymede',
    'iapetus', 'io', 'mimas', 'miranda', 'moon', 'oberon', 'phobos', 'rhea', 'tethys', 'titan', 'titania', 'triton', 'umbriel']);
  for (const id of moons) {
    const data = SOLAR_SYSTEM.find(body => body.id === id);
    assert.equal(data?.type, 'moon', id);
    assert.ok(data.facts?.['Yüzey'], `${id}: card has one Surface line`);
    assert.ok(data.description, `${id}: card has a description`);
  }
  // The director reports a flyby only while it lasts and only reads its clock.
  const director = readFileSync('src/reach/ReachVoyageDirector.ts', 'utf8');
  const getter = director.match(/get flybyObservation\(\): ReachObservation \| null \{([\s\S]*?)\n {2}\}/)?.[1];
  assert.ok(getter, 'flybyObservation getter');
  assert.match(getter, /this\.stage === 'flyby' \? this\.flyby : null/);
  assert.match(getter, /remaining: Math\.max\(0, f\.duration - f\.elapsed\), departing: true/);
  assert.doesNotMatch(getter, /\b(?:this|f)\.[\w.]+\s*[-+*/]?=(?!=)/, 'the getter writes no director or flyby state');
  // Observations take precedence; the flyby card is drawn compact.
  assert.match(main, /const flyby = this\.reach\.observation \? null : this\.reach\.flybyObservation;/);
  assert.match(main, /const observation = this\.reach\.observation \?\? flyby;/);
  assert.match(main, /flyby !== null\)/);
  assert.match(ui, /else if \(body && compact\) this\.renderCompactInfo\(body, distance\);/);
  for (const row of ["reachDistanceRows(earthDistance).slice(0, 1)", "['Ortalama yarıçap'", "facts?.['Yüzey']"])
    assert.ok(ui.includes(row), row);
  // Fade in from nothing, hold, and fade out by the end of every flyby length the director uses.
  for (const duration of [8, 12, 19.9, 27, 40]) {
    const at = elapsed => reachInfoOpacity({ stop: { id: 'titania' }, elapsed, remaining: duration - elapsed, departing: true });
    assert.equal(at(0), 0, `${duration} s: hidden at the start`);
    assert.equal(at(duration), 0, `${duration} s: gone by the end`);
    assert.equal(at(duration / 2), 1, `${duration} s: fully shown halfway`);
    for (let t = 0; t <= duration; t += duration / 40) assert.ok(at(t) >= 0 && at(t) <= 1);
  }
  console.log(`PASS ${moons.length} moon flybys: compact card with a Surface line, fading within the flyby, read-only flyby clock`);
}
