import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { rolldown } from 'rolldown';
import * as THREE from 'three';

const entry = `
  export { Universe } from './src/core/Universe.ts';
  export { StarCatalog } from './src/data/StarCatalog.ts';
`;
const bundle = await rolldown({
  input: '\0reach-moon-orbit-sense',
  external: (id) => id === 'three' || id.includes('i18n'),
  plugins: [{
    name: 'reach-moon-orbit-sense',
    resolveId(id, importer) {
      if (id === '\0reach-moon-orbit-sense') return id;
      if (id.endsWith('?raw') && importer) return `${resolve(dirname(importer), id.slice(0, -4))}?raw`;
    },
    load(id) {
      if (id === '\0reach-moon-orbit-sense') return entry;
      if (id.endsWith('?raw')) return `export default ${JSON.stringify(readFileSync(id.slice(0, -4), 'utf8'))};`;
    },
  }],
});
const output = await bundle.generate({ format: 'cjs' });
const module = { exports: {} };
new Function('require', 'module', 'exports', output.output[0].code)(
  (id) => id === 'three' ? THREE : { _: (text) => text, fixed: String, localeTag: () => 'en' },
  module, module.exports,
);
const { Universe, StarCatalog } = module.exports;
const bin = readFileSync('public/data/stars.bin');
const names = JSON.parse(readFileSync('public/data/star-names.json', 'utf8'));
const catalog = new StarCatalog(bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength), names);

// DATA-01: a moon in its planet's equatorial frame orbits in the sense in which the planet turns. The orbit normal
// (r x v) is compared with the planet's angular velocity, its IAU north pole times the sign of its rotation period.
// Triton is the one large moon that orbits against its planet's spin.
const solar = new Universe(catalog).current;
const RETROGRADE = new Set(['triton']);
const sampled = [];
for (const jd of [2451545, 2461394.5]) {
  for (const body of solar.bodies) {
    const parent = body.parent;
    const o = body.data.orbit;
    if (body.data.type !== 'moon' || !parent || o?.kind !== 'simple') continue;
    const spin = parent.data.rotationPeriod;
    if (typeof spin !== 'number') continue;
    solar.update(jd, 0);
    const period = body.periodDays;
    assert.ok(period > 0, body.id + ' has an orbital period');
    const r0 = body.position.clone().sub(parent.position);
    solar.update(jd + Math.min(period, 1) / 50, 0);
    const r1 = body.position.clone().sub(parent.position);
    const normal = r0.clone().cross(r1).normalize();
    const axis = parent.pole.clone().normalize().multiplyScalar(Math.sign(spin));
    const alignment = normal.dot(axis);
    const prograde = !RETROGRADE.has(body.id);
    // The Moon's orbit lies 18-29 degrees from Earth's equator; satellites in equatorial frames lie within a few degrees.
    assert.ok(prograde ? alignment > 0.85 : alignment < -0.85,
      `${body.id} orbits ${prograde ? 'with' : 'against'} ${parent.id}'s spin (alignment ${alignment.toFixed(3)})`);
    sampled.push(body.id);
  }
}
for (const id of ['moon', 'io', 'titan', 'miranda', 'ariel', 'umbriel', 'titania', 'oberon', 'triton', 'charon'])
  assert.ok(sampled.includes(id), id + ' was checked');
console.log(`PASS ${sampled.length / 2} moons orbit in their planet's sense of spin, Triton against it`);
