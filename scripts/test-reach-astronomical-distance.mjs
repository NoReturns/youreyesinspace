import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { rolldown } from 'rolldown';

const bundle = await rolldown({
  input: fileURLToPath(new URL('../src/reach/ReachAstronomicalDistance.ts', import.meta.url)),
  plugins: [{
    name: 'distance-fixture-entry',
    transform(code, id) {
      if (id.endsWith('/ReachAstronomicalDistance.ts') || id.endsWith('\\ReachAstronomicalDistance.ts')) {
        return code + "\nexport * from './ReachCosmology';\nexport * from './ReachDistanceUnits';";
      }
    },
  }],
});
const { output } = await bundle.generate({ format: 'esm', exports: 'named' });
await bundle.close();
const {
  REACH_REFERENCE_COSMOLOGY, reachCosmologicalDistances, convertReachDistance,
  resolveReachDistance, reachNavigationAnchor,
} = await import('data:text/javascript;base64,' + Buffer.from(output[0].code).toString('base64'));

// Independent Python math reference. 8-point Gauss-Legendre on 128 panels in
// w = log(1+z). Integrands are exp(w)/E and 1/E with E² = 0.30 exp(3w) + 0.70.
// Columns: z, lookback Gyr, light-travel Mpc, comoving Mpc, luminosity Mpc, angular-diameter Mpc.
const reference = [
  [0, 0, 0, 0, 0, 0],
  [1e-12, 1.396846030971543e-11, 4.282749399996895e-09, 4.282749399999036e-09, 4.282749400003319e-09, 4.282749399994753e-09],
  [0.1549, 1.941360456383452, 595.223821767319, 639.6413163971929, 738.7217563071181, 553.8499579160039],
  [0.375, 4.076453341711239, 1249.846276270431, 1464.16376381064, 2013.22517523963, 1064.846373680465],
  [0.444, 4.627687177366957, 1418.855338584229, 1702.295545609138, 2458.114767859596, 1178.875031585276],
  [1.19325, 8.408553233273855, 2578.074141041761, 3748.754723160362, 8221.956296571463, 1709.223628478451],
  [2.2824, 10.638555350598, 3261.795898358073, 5562.746877045858, 18259.16034921533, 1694.719375166299],
  [2.379, 10.75660111776605, 3297.988895102281, 5683.27451875062, 19203.78459885834, 1681.939780630547],
  [7.6423, 12.79819152999434, 3923.943361030692, 8836.602832851706, 76368.57266235429, 1022.482768805955],
  [1100, 13.46651855853435, 4128.853359485614, 13683.51050994207, 15065545.07144622, 12.42825659395284],
  [1e+06, 13.46698393006004, 4128.996043044018, 14139.17313939082, 14139187278.56396, 0.01413915900023182],
];

const tolerance = 2e-12;
let maxRelativeError = 0;
function near(actual, expected, label, limit = tolerance) {
  if (expected === 0) {
    assert.equal(actual, 0, label);
    return;
  }
  const relativeError = Math.abs(actual / expected - 1);
  assert.ok(relativeError <= limit, `${label}: ${actual} vs ${expected} (relative error ${relativeError})`);
  maxRelativeError = Math.max(maxRelativeError, relativeError);
}
const measureKeys = ['lookbackTime', 'lightTravel', 'comoving', 'luminosity', 'angularDiameter'];
for (const [z, ...expected] of reference) {
  const actual = reachCosmologicalDistances(z);
  assert.equal(actual.cosmologyId, REACH_REFERENCE_COSMOLOGY.id);
  assert.deepEqual(measureKeys.map(key => actual[key].unit), ['Gyr', 'Mpc', 'Mpc', 'Mpc', 'Mpc']);
  const distanceKeys = measureKeys.slice(1);
  assert.deepEqual(distanceKeys.map(key => actual[key].convention),
    ['light-travel', 'present-epoch-comoving', 'luminosity', 'angular-diameter']);
  measureKeys.forEach((key, index) => near(actual[key].value, expected[index], `z=${z} ${key}`));
}
for (const z of [-1, -Number.EPSILON, NaN, Infinity, -Infinity, Number.MAX_VALUE]) {
  assert.throws(() => reachCosmologicalDistances(z), RangeError);
}
assert.ok(reachCosmologicalDistances(Number.MIN_VALUE).comoving.value > 0);
assert.ok(reachCosmologicalDistances(1e300).luminosity.value > 1e304);
console.log(`PASS ${reference.length * measureKeys.length} independent cosmology values, max relative error ${maxRelativeError}`);

const kmPerUnit = {
  km: 1, AU: 149597870.7, ly: 9460730472580.8, pc: 3.0856775814913673e13,
  kpc: 3.0856775814913673e16, Mpc: 3.0856775814913673e19, Gpc: 3.0856775814913673e22,
};
for (const [from, fromFactor] of Object.entries(kmPerUnit)) {
  for (const [to, toFactor] of Object.entries(kmPerUnit)) {
    const converted = convertReachDistance({ value: 1, unit: from }, to);
    assert.equal(converted.unit, to);
    near(converted.value, fromFactor / toFactor, `${from} to ${to}`);
  }
}
assert.deepEqual(convertReachDistance({ value: 0, unit: 'AU' }, 'ly'), { value: 0, unit: 'ly' });
for (const value of [-1, NaN, Infinity]) {
  assert.throws(() => convertReachDistance({ value, unit: 'pc' }, 'km'), RangeError);
}
assert.throws(() => convertReachDistance({ value: 1, unit: 'toString' }, 'km'), RangeError);
assert.throws(() => convertReachDistance({ value: 1, unit: 'pc' }, 'km/s'), RangeError);
assert.throws(() => convertReachDistance({ value: Number.MAX_VALUE, unit: 'Gpc' }, 'km'), RangeError);
assert.throws(() => convertReachDistance({ value: Number.MIN_VALUE, unit: 'km' }, 'Gpc'), RangeError);
console.log('PASS 49 unit pairs, zero and malformed conversions');

const at2022cmc = {
  destinationId: 'l-v15-at2022cmc', kind: 'single',
  target: {
    subject: 'AT2022cmc', sightline: { raDeg: 203.680029, decDeg: 33.216817 },
    observation: {
      kind: 'observed-redshift', method: 'spectroscopic', frame: 'as-published', association: 'direct',
      redshift: 1.19325, uncertainty: 0.00024,
      provenance: { measuredFor: 'AT2022cmc sightline', reference: 'https://arxiv.org/abs/2211.16530' },
    },
  },
};
const horseshoe = {
  destinationId: 'galaxy:g57', kind: 'lensed', navigationPlane: 'lens',
  lens: {
    subject: 'Cosmic Horseshoe foreground galaxy', sightline: { raDeg: 177.138152, decDeg: 19.500887 },
    observation: {
      kind: 'observed-redshift', method: 'spectroscopic', frame: 'as-published', association: 'direct', redshift: 0.444,
      provenance: { measuredFor: 'Foreground galaxy', reference: 'https://arxiv.org/abs/0706.2326' },
    },
  },
  source: {
    subject: 'Cosmic Horseshoe background galaxy', sightline: { raDeg: 177.138152, decDeg: 19.500887 },
    observation: {
      kind: 'observed-redshift', method: 'spectroscopic', frame: 'as-published', association: 'direct', redshift: 2.379,
      provenance: { measuredFor: 'Background galaxy', reference: 'https://arxiv.org/abs/0706.2326' },
    },
  },
};
const slug = {
  destinationId: 'l-v17-slug', kind: 'extended',
  waypoint: {
    subject: 'Slug Nebula representative UM 287 field', sightline: { raDeg: 13.008333, decDeg: 1.024722 },
    observation: {
      kind: 'observed-redshift', method: 'spectroscopic', frame: 'as-published', association: 'proxy',
      redshift: 2.2824, uncertainty: 0.0003,
      provenance: { measuredFor: 'UM 287 CO', reference: 'https://doi.org/10.1051/0004-6361/202039814' },
    },
  },
  dimensions: [],
};
// Synthetic dimensions test the contract without asserting an independently measured Slug depth.
const syntheticDimensions = [
  { subject: 'Extent', kind: 'physical-extent', distance: { value: 400, unit: 'kpc' } },
  { subject: 'Projected pair', kind: 'projected-separation', distance: { value: 100, unit: 'kpc' } },
  { subject: 'Depth bracket', kind: 'radial-range', convention: 'present-epoch-comoving',
    near: { value: 5.5, unit: 'Gpc' }, far: { value: 5.6, unit: 'Gpc' } },
].map(entry => ({ ...entry, provenance: { reference: 'Synthetic test', measuredFor: entry.subject } }));
const cygnus = {
  destinationId: 'cygx1', kind: 'single',
  target: {
    subject: 'Cygnus X-1 binary', sightline: { raDeg: 299.590316, decDeg: 35.201607 },
    observation: {
      kind: 'measured-distance', method: 'parallax', frame: 'barycentric', association: 'direct',
      distance: { value: 2.22, unit: 'kpc' },
      measurementInterval: { lower: { value: 2050, unit: 'pc' }, upper: { value: 2.40, unit: 'kpc' } },
      provenance: { measuredFor: 'Cygnus X-1 binary', reference: 'https://arxiv.org/abs/2102.09091' },
    },
  },
};
const quasar = {
  destinationId: 'l-v14-j0313', kind: 'single',
  target: {
    subject: 'J0313-1806', sightline: { raDeg: 48.432667, decDeg: -18.110111 },
    observation: {
      kind: 'observed-redshift', method: 'spectroscopic', frame: 'as-published', association: 'proxy',
      redshift: 7.6423, uncertainty: 0.0013,
      provenance: { measuredFor: 'J0313-1806 host [C II]', reference: 'https://arxiv.org/abs/2101.03179' },
    },
  },
};

const radius = ({ position: { x, y, z } }) => Math.hypot(x, y, z);
for (const [record, expectedMpc] of [[at2022cmc, 3748.754723160362], [horseshoe, 1702.295545609138],
  [slug, 5562.746877045858], [cygnus, 0.00222], [quasar, 8836.602832851706]]) {
  const anchor = reachNavigationAnchor(record);
  assert.equal(anchor.destinationId, record.destinationId);
  assert.equal(anchor.position.unit, 'km');
  near(radius(anchor), expectedMpc * kmPerUnit.Mpc, record.destinationId);
}
const foreground = reachNavigationAnchor(horseshoe);
const background = reachNavigationAnchor({ ...horseshoe, navigationPlane: 'source' });
near(radius(background), 5683.27451875062 * kmPerUnit.Mpc, 'Horseshoe source radius');
near(foreground.distance.quantities.lightTravel.value, 1418.855338584229, 'Horseshoe lens light travel');
near(background.distance.quantities.lightTravel.value, 3297.988895102281, 'Horseshoe source light travel');
assert.equal(foreground.destinationId, background.destinationId);
assert.notEqual(foreground.subject, background.subject);
assert.deepEqual(reachNavigationAnchor({ ...slug, dimensions: syntheticDimensions }), reachNavigationAnchor(slug));
assert.equal(reachNavigationAnchor(slug).distance.observation.association, 'proxy');

const local = reachNavigationAnchor(cygnus);
assert.equal(local.position.origin, 'barycentric');
assert.equal(local.distance.navigation.convention, 'measured-local');
assert.equal(local.distance.quantities, undefined);
assert.equal(local.distance.observation.measurementInterval.lower.value, 2050);
assert.throws(() => resolveReachDistance({
  ...cygnus.target.observation, measurementInterval: { lower: { value: 2.3, unit: 'kpc' },
    upper: { value: 2.4, unit: 'kpc' } },
}), RangeError);
assert.throws(() => resolveReachDistance({ ...at2022cmc.target.observation, uncertainty: -1 }), RangeError);

const axisQuasar = { ...quasar, target: { ...quasar.target, sightline: { raDeg: 0, decDeg: 0 } } };
const deepPosition = reachNavigationAnchor(quasar).position;
const axisPosition = reachNavigationAnchor(axisQuasar).position;
assert.ok(radius(reachNavigationAnchor(quasar)) > 2e23);
assert.ok(Math.max(Math.abs(deepPosition.x), Math.abs(deepPosition.y), Math.abs(deepPosition.z)) < 2e23);
assert.ok(axisPosition.x > 2e23);
assert.equal(axisPosition.y, 0);
assert.ok(axisPosition.z === 0);
for (const sightline of [{ raDeg: 360, decDeg: 0 }, { raDeg: -0.01, decDeg: 0 },
  { raDeg: 0, decDeg: 91 }, { raDeg: Infinity, decDeg: 0 }, { raDeg: 0, decDeg: NaN }]) {
  assert.throws(() => reachNavigationAnchor({ ...quasar, target: { ...quasar.target, sightline } }), RangeError);
}
console.log('PASS measured distance, five isolated destination records, lens planes, extent and coordinate envelope');
console.log(`J0313-1806 navigation position km: ${JSON.stringify(deepPosition)}`);
