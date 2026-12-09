import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export async function verifyStage4G(context) {
  const { solar, kernels, pilot, metric, journey, make, step, hasTarget, ids, root } = context;
  const read = name => JSON.parse(readFileSync(join(root, name), 'utf8'));
  const save = (name, value) => writeFileSync(join(root, name), JSON.stringify(value, null, 2) + '\n');
  const data = JSON.parse(readFileSync('src/reach/ReachSolarEphemerisData.json', 'utf8'));
  const index = read('kernel/index.json');
  const bytes = new Uint8Array(readFileSync(join(root, 'kernel/positions.bin'))).buffer;
  const start = performance.now();
  const kernel = await kernels.ReachKernelEphemeris.open(index, bytes);
  const coldMs = performance.now() - start;
  const ephemeris = new solar.ReachSolarEphemeris(data, kernel);
  const old = new solar.ReachSolarEphemeris(data);
  const jd = solar.REACH_SOLAR_REFERENCE_JD_TDB;
  const natural = Object.keys(data.targets).filter(id => kernel.source(id));
  assert.equal(natural.length, 39);
  assert.equal(ephemeris.point('earth', 2458849.5 - 1e-8), undefined);
  assert.equal(ephemeris.point('earth', 2469807.5 + 1e-8), undefined);
  assert.ok(ephemeris.point('earth', 2458849.5));
  assert.ok(ephemeris.point('earth', 2469807.5));
  await assert.rejects(kernels.ReachKernelEphemeris.open({ ...index, sha256: '0'.repeat(64) }, bytes), /integrity/);
  const timings = {};
  for (const [label, provider] of [['stage4f', old], ['stage4g', ephemeris]]) {
    for (const id of natural) provider.point(id, jd);
    const begin = performance.now();
    for (let n = 0; n < 1000; n++) for (const id of natural) provider.point(id, jd + n / 1000);
    timings[label] = { calls: 39000, milliseconds: performance.now() - begin };
  }
  save('provider-performance.json', { bytes: bytes.byteLength, coldIntegrityAndIndexMs: coldMs, timings });

  const reference = read('independent-vectors.json');
  assert.equal(Object.keys(reference).length, 38);
  const accuracy = {};
  for (const id of natural.filter(id => id !== 'earth')) {
    const checks = reference[id].values.map(([epoch, ...sample]) => {
      const actual = kernel.position(id, 'earth', epoch);
      const errorKm = Math.hypot(...sample.map((axis, i) => axis - actual[i]));
      const rangeErrorKm = Math.abs(Math.hypot(...sample) - Math.hypot(...actual));
      const relative = errorKm / Math.hypot(...sample);
      const budgetKm = kernel.source(id) === 'ura111l.bsp' ? 5000
        : kernel.source(id) === 'nep097.bsp' ? 1500 : 1;
      assert.ok(Number.isFinite(relative) && errorKm < budgetKm, `${id} ${epoch}: ${errorKm} km`);
      return { jdTdb: epoch, errorKm, rangeErrorKm, relative };
    });
    accuracy[id] = { source: kernel.source(id), independent: reference[id].identity,
      maxVectorKm: Math.max(...checks.map(check => check.errorKm)),
      maxRangeKm: Math.max(...checks.map(check => check.rangeErrorKm)), checks };
  }
  save('numerical-accuracy.json', accuracy);
  const parentReference = read('independent-parent-vectors.json');
  const parentAccuracy = {};
  for (const [id, reference] of Object.entries(parentReference)) {
    const centre = data.targets[id].track.centre;
    const checks = reference.values.map(([epoch, ...sample]) => {
      const actual = kernel.position(id, centre, epoch);
      const vectorErrorKm = Math.hypot(...sample.map((axis, i) => axis - actual[i]));
      const rangeErrorKm = Math.abs(Math.hypot(...sample) - Math.hypot(...actual));
      assert.ok(Number.isFinite(vectorErrorKm) && vectorErrorKm < 0.01 * Math.hypot(...sample), id);
      return { jdTdb: epoch, vectorErrorKm, rangeErrorKm };
    });
    parentAccuracy[id] = { centre, source: kernel.source(id), independent: reference.identity,
      maxVectorKm: Math.max(...checks.map(test => test.vectorErrorKm)),
      maxRangeKm: Math.max(...checks.map(test => test.rangeErrorKm)), checks };
  }
  save('parent-relative-accuracy.json', parentAccuracy);

  let wall = Date.parse('2026-12-09T23:59:59Z');
  const selected = world => pilot.reachAstronomicalPilotRoute(world, '4G', ephemeris, () => wall);
  const stage4f = world => pilot.reachAstronomicalPilotRoute(world, '4F', old, () => wall);
  const fresh = make(null, selected);
  const route = selected(fresh.world);
  const baselineRoute = stage4f(fresh.world);
  assert.deepEqual(route.stops.map(stop => stop.id), ids);
  assert.deepEqual(route.stops, baselineRoute.stops);
  assert.equal(new Set(ids).size, 250);
  const legs = [...ids.slice(1).map((to, i) => [ids[i], to, 'outbound']),
    ...ids.slice().reverse().slice(1).map((to, i) => [ids[249 - i], to, 'inbound'])];
  assert.equal(legs.length, 498);
  for (const id of ids.filter(id => !ephemeris.has(id))) {
    if (id !== 'l-v17-llpegasi') assert.deepEqual(route.navigation.anchorFor(id, jd), baselineRoute.navigation.anchorFor(id, jd));
    assert.deepEqual(route.navigation.anchorFor(id, jd), route.navigation.anchorFor(id, jd + 8000));
  }
  assert.notDeepEqual(route.navigation.anchorFor('l-v17-llpegasi', jd), baselineRoute.navigation.anchorFor('l-v17-llpegasi', jd));
  const shadow = legs.map(([from, to, direction], i) => {
    const frozen = route.navigation.snapshotLeg(from, to, jd);
    const futureEpoch = solar.reachUtcMsToJdTdb(Date.parse('2040-02-29T12:00:00Z'), true);
    const future = route.navigation.snapshotLeg(from, to, futureEpoch);
    const distance = entry => metric.recalibratedLegKm(entry.from, entry.to);
    const stage4fKm = baselineRoute.navigation.legKm(from, to, jd);
    return { index: i + 1, direction, from, to, stage4fKm, frozenKm: distance(frozen), frozenBasis: frozen.basis,
      futureKm: distance(future), futureBasis: future.basis };
  });
  save('shadow-498-edges.json', shadow);
  writeFileSync(join(root, 'shadow-498-edges.csv'),
    Object.keys(shadow[0]).join(',') + '\n' + shadow.map(row => Object.values(row).join(',')).join('\n') + '\n');

  const saved = (run) => run.director.capture();
  let active;
  for (let count = 0; count < 20000; count++) {
    step(fresh);
    const state = saved(fresh);
    if (state.phase.kind === 'cruise') { active = state; break; }
  }
  assert.ok(active);
  assert.equal(active.odometer.leg.snapshot.basis, 'provisional');
  assert.equal(active.odometer.completedEstimatedLegs, 0);
  const restores = [];
  const dates = ['2026-12-10T00:00:01Z', '2040-02-29T12:00:00Z', '2025-01-01T00:00:00Z',
    '2049-12-31T12:00:00Z', '2050-01-02T12:00:00Z', '2450-01-01T12:00:00Z'];
  const parse = (state, selectedRoute = route) => journey.parseReachJourney(JSON.stringify(state), selectedRoute,
    hasTarget(fresh, state.frame.starId));
  for (const date of dates) {
    wall = Date.parse(date);
    const parsed = parse(active);
    assert.ok(parsed, date);
    assert.deepEqual(parsed.odometer, active.odometer);
    const restored = make(parsed, selected);
    assert.deepEqual(saved(restored).odometer, active.odometer);
    const timeout = active.phase.duration * 2 + 10;
    for (let n = 0; n < timeout && saved(restored).phase.kind === 'cruise'; n++) step(restored);
    const arrived = saved(restored);
    assert.equal(arrived.odometer.completedEstimatedLegs, 1);
    assert.equal(arrived.odometer.completedKm, active.odometer.leg.distanceKm);
    assert.ok(restored.director.hasEstimatedMileage);
    restores.push({ date, phase: arrived.phase.kind, odometer: arrived.odometer });
  }
  const changedRoute = { ...route, navigation: { ...route.navigation, snapshotLeg(...args) {
    const entry = route.navigation.snapshotLeg(...args);
    return { ...entry, revision: createHash('sha256').update('synthetic refresh').digest('hex') + ':2',
      to: { ...entry.to, offsetKm: entry.to.offsetKm.map(v => v + 1) } };
  } } };
  assert.deepEqual(parse(active, changedRoute)?.odometer, active.odometer);
  const shorterIndex = { ...index, end: (2461200 - 2451545) * 86400 };
  const refreshed = new solar.ReachSolarEphemeris(data, await kernels.ReachKernelEphemeris.open(shorterIndex, bytes));
  const refreshedRoute = pilot.reachAstronomicalPilotRoute(fresh.world, '4G', refreshed, () => wall);
  const leg = active.odometer.leg;
  assert.equal(refreshedRoute.navigation.snapshotLeg(leg.fromId, leg.toId, leg.astronomicalEpochJdTdb).basis,
    'compatibility');
  assert.deepEqual(parse(active, refreshedRoute)?.odometer, active.odometer);
  const corrupt = structuredClone(active);
  corrupt.odometer.leg.distanceKm += 1;
  assert.equal(parse(corrupt, changedRoute), null);
  const historical = make(null, stage4f);
  for (let count = 0; count < 20000 && saved(historical).phase.kind !== 'cruise'; count++) step(historical);
  const oldCheckpoint = saved(historical);
  assert.equal(oldCheckpoint.phase.kind, 'cruise');
  assert.ok(parse(oldCheckpoint, baselineRoute));
  assert.equal(parse(oldCheckpoint), null);
  assert.equal(route.navigation.snapshotLeg('earth', 'moon', 2469807.6).basis, 'compatibility');
  assert.equal(route.navigation.snapshotLeg('earth', 'iss', 2461395).basis, 'compatibility');
  assert.equal(route.navigation.snapshotLeg('earth', 'moon', jd).basis, 'evaluated');
  save('clock-and-restoration.json', { cases: restores, historicalVersion: 8, refreshedProviderCoverage: 'preserved',
    expiredFallback: 'compatibility', oldCheckpoint, active });
  console.log('PASS 39 natural providers, independent Earth/parent vectors, 498 shadow legs and clock/refresh restoration');
}
