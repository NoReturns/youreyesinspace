import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { rolldown } from 'rolldown';
import * as THREE from 'three';

// Use Reach's own catalogue, orbit solver, Earth spin, and solar position.
const bundle = await rolldown({
  input: '\0iss-sunlight',
  external: (id) => id === 'three' || id.includes('i18n'),
  plugins: [{
    name: 'iss-sunlight',
    resolveId(id, importer) {
      if (id === '\0iss-sunlight') return id;
      if (id.endsWith('?raw') && importer) return `${resolve(dirname(importer), id.slice(0, -4))}?raw`;
    },
    load(id) {
      if (id === '\0iss-sunlight') return `
        export { SOLAR_SYSTEM } from './src/data/solarSystem.ts';
        export { StarSystem } from './src/core/StarSystem.ts';
      `;
      if (id.endsWith('?raw')) return `export default ${JSON.stringify(readFileSync(id.slice(0, -4), 'utf8'))};`;
    },
  }],
});
const output = await bundle.generate({ format: 'cjs' });
const module = { exports: {} };
new Function('require', 'module', 'exports', output.output[0].code)(
  (id) => id === 'three' ? THREE : { _: (value) => value, fixed: String },
  module, module.exports,
);
const { SOLAR_SYSTEM, StarSystem } = module.exports;
const system = new StarSystem('c0', 'c0', 0, new THREE.Vector3(), SOLAR_SYSTEM, [], []);
const earth = system.get('earth');
const iss = system.get('iss');
const sun = system.get('sun');
const dayMs = 86_400_000;
const epochJd = 2_440_587.5;
const j2000Jd = 2_451_545;

function at(ms) {
  const jd = ms / dayMs + epochJd;
  system.update(jd, (jd - j2000Jd) * 86400);
  const r = iss.position.clone().sub(earth.position);
  const toSun = sun.position.clone().sub(iss.position).normalize();
  const projected = r.dot(toSun);
  const axisDistance = Math.sqrt(Math.max(0, r.lengthSq() - projected * projected));
  const sunlit = projected >= 0 || axisDistance >= earth.radius;
  const fixed = r.clone().applyQuaternion(earth.rotation.clone().invert());
  return {
    sunlit,
    earthShadowMarginKm: projected >= 0 ? null : axisDistance - earth.radius,
    orbitalPhaseDeg: ((iss.resolved.M * 180 / Math.PI) % 360 + 360) % 360,
    latitudeDeg: Math.asin(fixed.y / fixed.length()) * 180 / Math.PI,
    longitudeDeg: Math.atan2(-fixed.z, fixed.x) * 180 / Math.PI,
    altitudeKm: r.length() - earth.radius,
    earthRelativeSceneKm: r.toArray(),
    sunDirectionScene: toSun.toArray(),
  };
}

function nextSunrise(startMs) {
  let previousMs = startMs;
  let previous = at(previousMs).sunlit;
  for (let ms = startMs + 5000; ms <= startMs + 3 * 3600_000; ms += 5000) {
    const current = at(ms).sunlit;
    if (!previous && current) {
      let low = previousMs, high = ms;
      for (let i = 0; i < 25; i++) {
        const mid = (low + high) / 2;
        if (at(mid).sunlit) high = mid;
        else low = mid;
      }
      return high;
    }
    previousMs = ms;
    previous = current;
  }
  throw new Error('No shadow exit found in three simulated hours');
}

for (const raw of process.argv.slice(2).length ? process.argv.slice(2) : [new Date().toISOString()]) {
  const startMs = Date.parse(raw);
  if (!Number.isFinite(startMs)) throw new Error(`Invalid ISO date: ${raw}`);
  const sunriseMs = nextSunrise(startMs);
  console.log(JSON.stringify({
    startUtc: new Date(startMs).toISOString(),
    start: at(startMs),
    nextShadowExitUtc: new Date(sunriseMs).toISOString(),
    waitMinutes: (sunriseMs - startMs) / 60000,
    exit: at(sunriseMs),
  }, null, 2));
}
