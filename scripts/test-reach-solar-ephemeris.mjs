import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const AU_KM = 149597870.7;
const delta = (a, b) => a.map((x, i) => x - b[i]);
const norm = v => Math.hypot(...v);
const angle = ([x, y, z], [a, b, c]) =>
  Math.atan2(Math.hypot(y*c - z*b, z*a - x*c, x*b - y*a), x*a + y*b + z*c);
const rangeVector = (from, to) => from.originKm.map((x, i) =>
  (to.originKm[i] - x) + (to.offsetKm[i] - from.offsetKm[i]));
// Use the documented Reach angle for vector gates. Also measure the effect of the IAU angle.
const ecliptic = ([x, y, z], degrees) => {
  const obliquity = degrees * Math.PI / 180;
  return [x, z*Math.cos(obliquity) - y*Math.sin(obliquity), -y*Math.cos(obliquity) - z*Math.sin(obliquity)];
};
const utcMs = jd => Math.round((jd - 2440587.5) * 86400000 - 69184);
const publicationFile = 'src/reach/ReachSolarEphemerisData.json';

export function verifySolarEphemerides(context) {
  const { solar, pilot, extended, metric, accumulator, journey, kepler, make, step, same, hasTarget,
    expectedLegs, ids, baseline, out, reference, priorCatalogue, priorShadow } = context;
  assert.ok(out && priorCatalogue && priorShadow);
  mkdirSync(out, { recursive: true });
  const dump = (name, object) => writeFileSync(join(out, name), JSON.stringify(object, null, 2) + '\n');
  const encoded = readFileSync(publicationFile);
  const heapBefore = process.memoryUsage();
  const initStart = performance.now();
  const ephemeris = new solar.ReachSolarEphemeris(JSON.parse(encoded));
  const solarIds = Object.keys(ephemeris.data.targets);
  const epoch = solar.REACH_SOLAR_REFERENCE_JD_TDB;
  for (const id of solarIds) ephemeris.point(id, epoch);
  const coldEvaluationMs = performance.now() - initStart;
  const heapAfter = process.memoryUsage();
  assert.equal(solarIds.length, 49);
  assert.equal(new Set(solarIds.filter(id => ids.includes(id))).size, 49);
  const testStart = performance.now();
  for (let n = 0; n < 1000; n++) {
    for (const id of solarIds) ephemeris.point(id, epoch + n / 1440);
  }
  const warm = performance.now() - testStart;
  dump('provider-cost.json', { coldEvaluationMs, samples: 49_000, warmMs: warm,
    microsecondsPerEvaluation: warm * 1000 / 49_000, runtime: process.version,
    acquiredDataBytes: encoded.length, gzipDataBytes: gzipSync(encoded).length,
    decodedBufferBytes: Object.values(ephemeris.data.targets).reduce((bytes, target) => bytes + (target.track?.count ?? 0) * 48, 0),
    heapDeltaBytes: heapAfter.heapUsed - heapBefore.heapUsed,
    arrayBufferDeltaBytes: heapAfter.arrayBuffers - heapBefore.arrayBuffers });

  const residuals = {};
  for (const id of solarIds) {
    const track = ephemeris.data.targets[id].track;
    if (!track) {
      assert.equal(ephemeris.point(id, epoch), undefined);
      continue;
    }
    const info = reference[id];
    const cases = new Map();
    for (const [jd, ...state] of info.reference) {
      const km = norm(delta(ephemeris.icrf(id, jd), state.slice(0, 3)));
      cases.set(jd, { jdTdb: jd, positionKm: km,
        directionRad: angle(ephemeris.icrf(id, jd), state) });
    }
    for (const [jd, ...state] of info.earth ?? []) {
      const from = ephemeris.point('earth', jd);
      const to = ephemeris.point(id, jd);
      const expected = ecliptic(state, 23.439291);
      const iau = ecliptic(state, 84381.448 / 3600);
      const actual = rangeVector(from, to);
      const km = metric.recalibratedLegKm(from, to);
      const referenceRangeKm = state[7];
      assert.ok(Math.abs(referenceRangeKm - norm(expected)) < Math.max(1e-6, referenceRangeKm * 1e-14));
      Object.assign(cases.get(jd), { earthRangeKm: km, earthRangeErrorKm: Math.abs(km - referenceRangeKm),
        earthVectorErrorKm: norm(delta(actual, expected)), earthDirectionRad: angle(actual, expected),
        iauObliquityDifferenceKm: norm(delta(expected, iau)) });
    }
    const end = track.startJdTdb + (track.count - 1) * track.stepSeconds / 86400;
    assert.ok(ephemeris.point(id, track.startJdTdb));
    assert.ok(ephemeris.point(id, end));
    for (const jd of [track.startJdTdb - 1e-8, end + 1e-8, NaN, Infinity]) assert.equal(ephemeris.point(id, jd), undefined);
    // Check interpolation around every node using chord continuity and the supplied endpoint derivative.
    const intervalSeconds = track.stepSeconds;
    const probeDays = 1e-6;
    let maxSpeedJump = 0;
    const raw = Buffer.from(track.states, 'base64');
    for (let i = 1; i < track.count - 1; i++) {
      const knot = track.startJdTdb + intervalSeconds * i / 86400;
      const p = ephemeris.icrf(id, knot - probeDays);
      const q = ephemeris.icrf(id, knot);
      const r = ephemeris.icrf(id, knot + probeDays);
      const suppliedVelocity = [0, 1, 2].map(j => raw.readDoubleLE((6*i + 3 + j)*8));
      const leftRate = delta(q, p).map(x => x / ((knot - (knot - probeDays)) * 86400));
      const rightRate = delta(r, q).map(x => x / (((knot + probeDays) - knot) * 86400));
      maxSpeedJump = Math.max(maxSpeedJump, norm(delta(leftRate, suppliedVelocity)),
        norm(delta(rightRate, suppliedVelocity)));
    }
    residuals[id] = { ...Object.fromEntries(Object.entries(info).filter(([key]) => !['reference', 'earth'].includes(key))),
      startJdTdb: track.startJdTdb, endJdTdb: end, maxKnotVelocityErrorKmPerSec: maxSpeedJump, samples: [...cases.values()] };
  }
  dump('numerical-residuals.json', residuals);
  for (const [id, row] of Object.entries(residuals)) {
    assert.ok(row.samples.length >= 4, id);
    assert.ok(row.maxKnotVelocityErrorKmPerSec < 0.001, `${id} continuity ${row.maxKnotVelocityErrorKmPerSec}`);
    for (const sample of row.samples) {
      assert.ok(sample.positionKm < row.positionBudgetKm, `${id} position ${sample.positionKm} km at ${sample.jdTdb}`);
      assert.ok((sample.earthRangeErrorKm ?? 0) < row.rangeBudgetKm, `${id} range at ${sample.jdTdb}`);
      assert.ok((sample.earthVectorErrorKm ?? 0) < row.rangeBudgetKm, `${id} Earth vector at ${sample.jdTdb}`);
      const earthDirectionBudget = Math.min(0.0002, row.rangeBudgetKm / (sample.earthRangeKm || 1));
      assert.ok((sample.earthDirectionRad ?? 0) < earthDirectionBudget, `${id} Earth direction at ${sample.jdTdb}`);
      if (row.centre) assert.ok(sample.directionRad < row.parentDirectionBudgetRad, `${id} parent direction at ${sample.jdTdb}`);
    }
  }

  let wall = utcMs(epoch);
  assert.ok(Math.abs((solar.reachUtcMsToJdTdb(wall) - epoch) * 86400) < 0.002);
  const stage8 = world => pilot.reachAstronomicalPilotRoute(world, '4F', ephemeris, () => wall);
  const stage7 = world => pilot.reachAstronomicalPilotRoute(world, '4E');
  const first = make(null, stage8);
  const currentRoute = stage8(first.world);
  const previous = stage7(first.world);
  assert.equal(currentRoute.version, 8);
  assert.deepEqual(currentRoute.stops, previous.stops);
  assert.equal(ids[0], 'earth');
  assert.equal(baseline.timing.expected.roundTrip, 290084);
  assert.notEqual(metric.reachDevelopmentJourneyKey(currentRoute), metric.reachDevelopmentJourneyKey(previous));
  assert.equal(priorCatalogue.length, 196);
  for (const record of priorCatalogue) {
    const id = record.record.destinationId;
    assert.deepEqual(currentRoute.navigation.anchorFor(id, epoch), record.point);
    assert.deepEqual(currentRoute.navigation.anchorFor(id, epoch + 6200), record.point);
    assert.deepEqual(extended.reachExtendedDistanceRows(id), record.rows);
  }
  const legKm = (from, to, jd) => metric.reachNavigationLegKm(currentRoute.navigation, from, to, jd);
  const later = epoch + 5;
  const expiry = epoch + 50;
  assert.equal(legKm('earth', 'moon', expiry), legKm('earth', 'moon', epoch));
  assert.equal(legKm('earth', 'iss', epoch + 10), legKm('earth', 'iss', epoch));
  assert.equal(legKm('sun', 'parker', later), legKm('sun', 'parker', epoch));
  assert.ok(legKm('sun', 'parker', epoch) > 1e6, 'Reject the Horizons series that puts Parker at the Sun');
  assert.match(ephemeris.cardRows('parker', epoch).flat().join(' '), /Provisional legacy waypoint/);
  assert.notEqual(legKm('earth', 'moon', later), legKm('earth', 'moon', epoch));
  assert.equal(legKm('l-m1', 'l-crabpsr', epoch), 0);
  assert.equal(legKm('l-crabpsr', 'l-m1', later), 0);
  assert.match(ephemeris.cardRows('halley', epoch).flat().join(' '), /0\.42 AU \(1986 apparition\)/);
  assert.match(ephemeris.cardRows('halley', expiry).flat().join(' '), /Unavailable at present date/);
  assert.match(ephemeris.cardRows('juno', epoch).flat().join(' '), /planning prediction/);
  const missingData = { ...ephemeris.data, targets: { ...ephemeris.data.targets,
    juno: { classification: 'compatibility', trajectory: 'Unavailable', track: null } } };
  const unavailable = new solar.ReachSolarEphemeris(missingData);
  const unavailableRoute = pilot.reachAstronomicalPilotRoute(first.world, '4F', unavailable, () => wall);
  assert.match(unavailable.cardRows('juno', epoch).flat().join(' '), /Unavailable at present date/);
  assert.equal(metric.reachNavigationLegKm(unavailableRoute.navigation, 'juno', 'jupiter', later),
    metric.reachNavigationLegKm(unavailableRoute.navigation, 'juno', 'jupiter', epoch));
  const rows = expectedLegs.map(([from, to], i) => {
    const old = priorShadow.rows[i];
    assert.deepEqual([old.from, old.to], [from, to]);
    const frozenKm = legKm(from, to, epoch);
    const laterKm = legKm(from, to, later);
    if (!ephemeris.has(from) && !ephemeris.has(to)) assert.equal(frozenKm, old.afterKm);
    return { index: i + 1, direction: i < 249 ? 'outbound' : 'inbound', from, to, v17Km: old.beforeKm,
      stage4eKm: old.afterKm, frozenKm, laterKm, deltaStage4eKm: frozenKm - old.afterKm,
      deltaV17Km: frozenKm - old.beforeKm, deltaLaterKm: laterKm - frozenKm };
  });
  assert.equal(rows.length, 498);
  for (let i = 0; i < 249; i++) assert.equal(rows[i].frozenKm, rows[497-i].frozenKm);
  dump('shadow.json', rows);
  writeFileSync(join(out, 'shadow-498-edges.csv'), [Object.keys(rows[0]).join(','),
    ...rows.map(row => Object.values(row).join(','))].join('\n') + '\n');

  const legacy = pilot.reachUncalibratedV17Anchors(first.world);
  const world = first.world.system('c0');
  const correction = (id, jd) => {
    const old = legacy(id, jd);
    const calibrated = ephemeris.point(id, jd);
    if (!calibrated) return null;
    const oldGeocentric = rangeVector(legacy('earth', jd), old);
    const newGeocentric = rangeVector(ephemeris.point('earth', jd), calibrated);
    return { heliocentricFrameShiftAu: norm(rangeVector(old, calibrated)) / AU_KM,
      geocentricDirectionChangeDeg: angle(oldGeocentric, newGeocentric) * 180 / Math.PI,
      oldRangeAu: norm(oldGeocentric) / AU_KM, newRangeAu: norm(newGeocentric) / AU_KM };
  };
  dump('solar-corrections.json', Object.fromEntries(solarIds.map(id => [id,
    { frozen: correction(id, epoch), later: correction(id, later) }])));
  dump('legacy-orbit-models.json', Object.fromEntries(solarIds.map(id => {
    const body = world.get(id);
    return [id, { parent: body.data.parent, model: body.data.orbit ?? null }];
  })));
  const outerPhase = {};
  for (const id of ['vesta', 'ceres', 'haumea', 'makemake', 'eris']) {
    const body = world.get(id);
    const elements = kepler.resolveElements(body.data.orbit, epoch, body.parent.gm);
    const ephemerisVector = rangeVector(ephemeris.point('sun', epoch), ephemeris.point(id, epoch));
    const estimate = (offset, jd) => {
      const orbit = kepler.resolveElements(body.data.orbit, jd, body.parent.gm);
      const vector = body.position.clone();
      kepler.positionFromE(orbit, kepler.solveKepler(orbit.M + offset, orbit.e), vector);
      return kepler.mathToScene(vector, body.orbitBasis, vector).toArray();
    };
    let best = { offset: 0, residualAu: Infinity };
    for (let i = -3600; i < 3600; i++) {
      const offset = i * Math.PI / 3600;
      const residualAu = norm(delta(estimate(offset, epoch), ephemerisVector)) / AU_KM;
      if (residualAu < best.residualAu) best = { offset, residualAu };
    }
    outerPhase[id] = { legacyMeanAnomalyDeg: elements.M * 180 / Math.PI,
      fittedPhaseShiftDeg: best.offset * 180 / Math.PI,
      initialResidualAu: norm(delta(estimate(0, epoch), ephemerisVector)) / AU_KM,
      frozenPhaseOnlyResidualAu: best.residualAu, laterPhaseOnlyResidualAu: norm(delta(estimate(best.offset, later),
        rangeVector(ephemeris.point('sun', later), ephemeris.point(id, later)))) / AU_KM };
  }
  dump('outer-phase-diagnostic.json', outerPhase);

  const moon = world.get('moon');
  const parker = world.get('parker');
  const currentVectors = () => solarIds.map(id => currentRoute.navigation.anchorFor(id, epoch));
  const currentChords = () => expectedLegs.filter(([from, to]) => ephemeris.has(from) || ephemeris.has(to))
    .map(([from, to]) => legKm(from, to, epoch));
  const vectors = currentVectors();
  const chords = currentChords();
  const mutations = [];
  function preserve(label, mutate, read) {
    const before = read();
    const undo = mutate();
    try {
      assert.notDeepEqual(read(), before, label);
      assert.deepEqual(currentVectors(), vectors, label);
      assert.deepEqual(currentChords(), chords, label);
      mutations.push(label);
    } finally { undo(); }
  }
  function property(object, key, value) {
    const prior = object[key];
    object[key] = value;
    return () => { object[key] = prior; };
  }
  preserve('artistic orbit radius', () => property(moon.data.orbit, 'a', 800_000), () => moon.data.orbit.a);
  preserve('rendered body size', () => property(moon.data, 'radius', 4000), () => moon.radius);
  preserve('presentation orbit speed', () => property(moon.data.orbit, 'period', 5), () => moon.data.orbit.period);
  preserve('spacecraft model scale', () => property(parker.data, 'radius', 0.1), () => parker.radius);
  preserve('rotation and orientation', () => {
    const before = moon.rotation.clone();
    moon.rotation.set(0.5, 0.5, 0.5, 0.5);
    return () => moon.rotation.copy(before);
  }, () => moon.rotation.toArray());
  preserve('scene-relative placement', () => {
    const before = moon.position.clone();
    moon.position.addScalar(123456);
    return () => moon.position.copy(before);
  }, () => moon.position.toArray());
  preserve('local camera position', () => {
    const before = first.camera.position.clone();
    first.camera.position.addScalar(1e6);
    return () => first.camera.position.copy(before);
  }, () => first.camera.position.toArray());
  preserve('accelerated local animation', () => {
    const { jd, rate } = first.time;
    first.time.setRate(86400);
    first.time.advance(10);
    return () => { first.time.jd = jd; first.time.setRate(rate); };
  }, () => first.time.jd);
  dump('presentation-invariance.json', { mutations, preservedSolarVectors: vectors.length, preservedChords: chords.length,
    unavailableMissionFallback: true });
  const paired = {};
  const resume = [];
  const fixtureIds = ['earth', 'iss', 'moon', 'hubble', 'jwst', 'mercury', 'neptune', 'io', 'pluto',
    'halley', 'comet-67p', 'arrokoth', 'parker', 'newhorizons', 'juno', 'pioneer10', 'pioneer11', 'voyager1', 'voyager2'];
  for (const direction of ['outbound', 'inbound']) {
    for (const id of fixtureIds) {
      if (id === 'earth' && direction === 'outbound') continue;
      wall = utcMs(epoch);
      const run = make(null, stage8);
      const referenceRun = make(null, stage7);
      for (const instance of [run, referenceRun]) instance.director.startAstronomicalApproach(id, direction);
      for (let i = 0; i < 400; i++) {
        const state = run.director.capture();
        const target = state.phase.kind === 'departure' ? state.phase.nextId : state.destinationId;
        const tag = [direction, id, state.phase.kind].join('|');
        if (target !== id) break;
        if (!paired[tag] && state.phase.elapsed >= state.phase.duration * 0.48) {
          const saved = referenceRun.director.capture();
          const completedLegs = (direction === 'outbound' ? state.routeIndex : 498 - state.routeIndex)
            - Number(state.phase.kind === 'cruise');
          const parts = accumulator.addReachDistance(state.odometer.completedDistanceParts, completedLegs ? 1e19 : 0);
          state.odometer.completedDistanceParts = parts;
          state.odometer.completedKm = accumulator.reachDistanceKm(parts);
          assert.deepEqual(state.camera, saved.camera, tag);
          assert.deepEqual(state.simulation, saved.simulation, tag);
          const resumeEpoch = direction === 'outbound' ? later : expiry;
          wall = utcMs(resumeEpoch);
          const parsed = journey.parseReachJourney(JSON.stringify(state), currentRoute, hasTarget(run));
          assert.ok(parsed, tag);
          assert.deepEqual(parsed.odometer, state.odometer, tag);
          const reopened = make(parsed, stage8);
          const normal = make(parsed, stage8);
          same(reopened, normal, tag);
          assert.deepEqual(reopened.camera.position.toArray(), run.camera.position.toArray(), tag);
          assert.deepEqual(reopened.camera.quaternion.toArray(), run.camera.quaternion.toArray(), tag);
          assert.equal(reopened.director.capture().simulation.jd, state.simulation.jd, tag);
          assert.equal(reopened.director.capture().odometer.completedKm, state.odometer.completedKm, tag);
          const before = reopened.director.capture();
          reopened.director.capture();
          assert.deepEqual(reopened.director.capture().odometer, before.odometer, tag);
          if (state.odometer.leg) {
            const invalid = structuredClone(state);
            delete invalid.odometer.leg.astronomicalEpochJdTdb;
            assert.equal(journey.parseReachJourney(JSON.stringify(invalid), currentRoute, hasTarget(run)), null, tag);
            const completed = before.odometer.completedDistanceParts;
            for (let j = 0; j < 120 && reopened.director.capture().odometer.leg; j++) step(reopened);
            const observed = reopened.director.capture();
            assert.equal(observed.odometer.leg, null, tag);
            assert.deepEqual(observed.odometer.completedDistanceParts,
              accumulator.addReachDistance(completed, before.odometer.leg.distanceKm), tag);
          } else if (id !== 'earth') {
            for (let j = 0; j < 180 && !reopened.director.capture().odometer.leg; j++) step(reopened);
            const departure = reopened.director.capture();
            assert.equal(departure.phase.kind, 'departure', tag);
            assert.equal(departure.odometer.completedKm, state.odometer.completedKm, tag);
            assert.ok(Math.abs(departure.odometer.leg.astronomicalEpochJdTdb - resumeEpoch) < 1e-7);
          }
          resume.push({ tag, savedEpoch: state.odometer.leg?.astronomicalEpochJdTdb, resumeEpoch: currentRoute.navigation.astronomicalEpochJdTdb(),
            sameCamera: true, sameCompletedDistance: true });
          paired[tag] = { saved, calibrated: state };
          wall = utcMs(epoch);
        }
        step(run);
        step(referenceRun);
      }
    }
  }
  assert.ok(Object.hasOwn(paired, 'inbound|moon|cruise') && Object.hasOwn(paired, 'outbound|moon|cruise'));
  dump('paired.json', paired);
  dump('moving-epoch-restoration.json', resume);
  console.log(`Validated ${Object.keys(residuals).length} supported providers, ${rows.length} chords, 196 fixed anchors and ${resume.length} paired fixtures.`);
}
