import assert from 'node:assert/strict';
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
assert.equal(reachImagery('mercury', { mode: 'enhanced', assets: [] }), undefined);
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
console.log('PASS Reach enhanced imagery selects 2K/4K tiers, available alternatives, procedural fallback, and map orientation');
