import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { rolldown } from 'rolldown';

const bundle = await rolldown({ input: 'src/reach/ReachVisualAssets.ts',
  transform: { define: { 'import.meta.env.BASE_URL': '"/"' } } });
const output = await bundle.generate({ format: 'es' });
const source = Buffer.from(output.output[0].code).toString('base64');
const { selectReachAsset, reachImagery, reachMapLayout } = await import(`data:text/javascript;base64,${source}`);
globalThis.window = { innerWidth: 1920, devicePixelRatio: 1 };

const assets = [
  { assetId: 'mars-day-4k', destinationBodyId: 'mars', width: 4096 },
  { assetId: 'mars-day-2k', destinationBodyId: 'mars', width: 2048 },
  { assetId: 'moon-day-high', destinationBodyId: 'moon', width: 4096 },
  { assetId: 'venus-radar-synthetic-color-2k', destinationBodyId: 'venus', width: 2048 },
];
const enhanced = { mode: 'enhanced', assets };
assert.equal(selectReachAsset('mars', enhanced, 1920)?.assetId, 'mars-day-2k');
assert.equal(selectReachAsset('mars', enhanced, 3840)?.assetId, 'mars-day-4k');
assert.equal(selectReachAsset('moon', enhanced, 1920)?.assetId, 'moon-day-high');
assert.equal(selectReachAsset('venus', enhanced, 3840)?.assetId, 'venus-radar-synthetic-color-2k');
assert.equal(selectReachAsset('mars', { mode: 'basic', assets }, 3840), undefined);
assert.equal(selectReachAsset('mercury', enhanced, 3840), undefined);
assert.equal(reachImagery('vesta', { mode: 'enhanced', assets: [] }), undefined);
assert.equal(reachImagery('mercury', { mode: 'enhanced', assets: [] }).day.url(), '/textures/reach-mercury-messenger.jpg');
assert.equal(reachImagery('mercury', { mode: 'procedural', assets: [] }), undefined);
assert.equal(reachImagery('ceres', { mode: 'enhanced', assets: [] }), undefined);

// Map orientation. Where a named feature sits in each enhanced image (fraction of its width, read by eye) and its
// published east longitude must agree with the declared centre. Recorded independently of the source table.
const landmarks = {
  'europa-grayscale-4k': [['Pwyll', 88.6, 0.244]],
  'tethys-enhanced-color-4k': [['Odysseus', -128.9, 0.633]],
  'dione-enhanced-color-4k': [['Creusa', -76.3, 0.79], ['Dido', -18.8, 0.95]],
  'rhea-enhanced-color-4k': [['Powehiwehi', 79.6, 0.225]],
  'enceladus-enhanced-color-4k': [['Dunyazad', 159.4, 0.44]],
  'iapetus-enhanced-color-4k': [['Cassini Regio', -92.6, 0.76]],
  'titan-surface-ir-4k': [['Xanadu', -100, 0.71]],
  'pluto-new-horizons-3filter-color-4k': [['Sputnik Planitia', 178, 0.495]],
  'mars-day-4k': [['Olympus Mons', -133.8, 0.125]],
  'moon-day-high': [['Tycho', -11.4, 0.467]],
  'venus-radar-synthetic-color-4k': [['Maxwell Montes', 3, 0.515]],
  'io-day-4k': [['Pele', 104.7, 0.79], ['Loki Patera', 51.2, 0.645]],
};
const mapU = (assetId, longitude) => {
  const u = (longitude - (reachMapLayout(assetId)?.centerLongitude ?? 0)) / 360 + 0.5;
  return u - Math.floor(u);
};
for (const [assetId, features] of Object.entries(landmarks)) for (const [name, longitude, seen] of features)
  assert.ok(Math.abs(mapU(assetId, longitude) - seen) < 0.03, `${assetId}: ${name} is drawn at its published longitude`);
const host = (assetId, body, width) => ({ mode: 'enhanced', assets: [{ assetId, destinationBodyId: body, width,
  url: 'https://reach-assets.example/x.jpg', sourceAttribution: '' }] });
for (const assetId of Object.keys(landmarks).filter(id => id.endsWith('-4k')))
  assert.deepEqual(reachMapLayout(assetId.replace('-4k', '-2k')), reachMapLayout(assetId), assetId + ' 2K and 4K share a layout');
assert.equal(reachImagery('dione', host('dione-enhanced-color-4k', 'dione', 4096)).day.layout.centerLongitude, 180);
for (const id of ['earth-day-high', 'moon-day-high', 'io-day-4k', 'venus-radar-synthetic-color-4k',
  'vesta-dawn-clear-filter-grayscale-4k', 'mercury-enhanced-color-4k', 'ceres-dawn-clear-filter-grayscale-4k'])
  assert.equal(reachMapLayout(id), undefined, id + ' is drawn as before');
assert.equal(reachImagery('dione', { mode: 'basic', assets: [] }).day.layout, undefined, 'bundled maps keep their orientation');
// Bundled maps: centred on longitude 0, read by eye as above. Triton's pole follows its retrograde orbit, so its map
// is turned half round about longitude 0.
const basic = { mode: 'basic', assets: [] };
for (const [body, features] of Object.entries({
  mimas: [['Herschel', -111.8, 0.19]], phobos: [['Stickney', -49, 0.36]], deimos: [['Swift', 1.8, 0.505]],
  mercury: [['Caloris', 162.7, 0.95], ['Debussy', 12.5, 0.535], ['Rembrandt', 87.9, 0.745]],
  callisto: [['Valhalla', -56, 0.345], ['Lofn', -22.3, 0.435]], ganymede: [['Osiris', -166.4, 0.037], ['Tros', -27.3, 0.425]],
  triton: [['Leviathan Patera', 28.5, 0.579], ['Akupara Maculae', 63, 0.675]],
  // Gazetteer of Planetary Nomenclature, planetocentric east longitude; Charon's map is also georeferenced, -180 to 180.
  miranda: [['Arden Corona', 73.7, 0.705], ['Elsinore Corona', -102.9, 0.214], ['Verona Rupes', -12.2, 0.466]],
  ariel: [['Kachina Chasmata', -114, 0.183]], umbriel: [['Wunda', -86.4, 0.26]],
  titania: [['Gertrude', -72.9, 0.297], ['Ursula', 45.2, 0.626]], oberon: [['Hamlet', 44.4, 0.623], ['Othello', 42.9, 0.619]],
  charon: [['Kubrick Mons', 30.8, 0.586], ['Dorothy', 40.6, 0.613]],
})) {
  for (const [name, longitude, seen] of features)
    assert.ok(Math.abs(longitude / 360 + 0.5 - seen) < 0.03, `${body}: ${name} is where a map centred on 0 puts it`);
  assert.equal(reachImagery(body, basic).day.layout, undefined);
}
assert.deepEqual(reachImagery('phobos', basic).axesKm, [13.0, 11.4, 9.1]);
assert.deepEqual(reachImagery('deimos', basic).axesKm, [7.8, 6.0, 5.1]);
assert.equal(reachImagery('mimas', basic).axesKm, undefined, 'round moons keep the ordinary globe');
// Moons orbiting in their planet's sense of spin have +Y on that spin axis. For Uranus and Pluto, which rotate retrograde,
// that is the IAU south pole of their maps (DATA-01); Triton orbits Neptune retrograde.
for (const id of ['mimas', 'phobos', 'moon', 'earth'])
  assert.equal(reachImagery(id, basic).southUp, false, id);
for (const id of ['triton', 'miranda', 'ariel', 'umbriel', 'titania', 'oberon', 'charon'])
  assert.equal(reachImagery(id, basic).southUp, true, id);
const bundledManifest = JSON.parse(readFileSync('public/textures/reach-assets.manifest.json', 'utf8')).assets;
for (const asset of bundledManifest) {
  const bytes = readFileSync('public/' + asset.localRelativePath);
  assert.equal(createHash('sha256').update(bytes).digest('hex'), asset.sha256, asset.assetId + ' matches the manifest');
  const shown = asset.assetId.endsWith('-day-basic') && reachImagery(asset.destinationBodyId, basic);
  if (shown) assert.deepEqual([shown.day.url(), shown.day.tileSize], ['/' + asset.localRelativePath, asset.width], asset.assetId);
}
for (const id of ['mercury', 'callisto', 'ganymede', 'mimas', 'phobos', 'deimos', 'triton', 'miranda', 'ariel', 'umbriel',
  'titania', 'oberon', 'charon'])
  assert.ok(bundledManifest.some(a => a.assetId === id + '-day-basic'), id + ' is in the manifest');

console.log('PASS Reach enhanced imagery selects 2K/4K tiers, available alternatives, procedural fallback, and map orientation');
