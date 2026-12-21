// FINALE-03: cosmic-scale timing bundle contract.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { rolldown } from 'rolldown';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(root);

const entry = `export * as timing from './src/reach/ReachExpeditionTiming.ts';`;
const bundle = await rolldown({
  input: '\0cosmic-scale-contract', transform: { define: { 'import.meta.env.DEV': 'false' } },
  external: id => id.includes('i18n'),
  plugins: [{
    name: 'cosmic-scale-contract',
    resolveId(id) { if (id === '\0cosmic-scale-contract') return id; },
    load(id) { if (id === '\0cosmic-scale-contract') return entry; },
  }],
});
const output = await bundle.generate({ format: 'cjs' });
await bundle.close();
const module = { exports: {} };
new Function('require', 'module', 'exports', output.output[0].code)(() => ({}), module, module.exports);
const { productionSuccessorPlannerTiming } = module.exports.timing;

const timingDefaults = JSON.parse(readFileSync('src/reach/ReachTimingDefaults.json', 'utf8'));
assert.ok(timingDefaults.ruleSets.expedition.cosmicScaleFinale);
// FINALE-04 (753cc19, owner accepted for V18 Local RC2) ships the finale enabled with the expedition lifecycle.
assert.deepEqual(timingDefaults.ruleSets.expedition.cosmicScaleFinale, {
  enabled: true, outwardSeconds: 2700, horizonSeconds: 20, returnSeconds: 2700, allowSkipOnError: true,
  expeditionFinaleLifecycle: true });

const expedition = productionSuccessorPlannerTiming();
expedition.replace(JSON.stringify({
  ...timingDefaults,
  ruleSets: {
    ...timingDefaults.ruleSets,
    expedition: { ...timingDefaults.ruleSets.expedition,
      cosmicScaleFinale: { enabled: true, outwardSeconds: 120, horizonSeconds: 20, returnSeconds: 120, allowSkipOnError: true } },
  },
}));
const config = expedition.cosmicScaleFinale();
assert.ok(config?.enabled);
assert.deepEqual(config.durations, { outward: 120, observation: 20, back: 120 });
assert.equal(config.allowSkipOnError, true);

expedition.replace(JSON.stringify(timingDefaults));
const shipped = expedition.cosmicScaleFinale();
assert.deepEqual(shipped?.durations, { outward: 2700, observation: 20, back: 2700 });
assert.equal(shipped.expeditionFinaleLifecycle, true);

// The finale can still be switched off in the same bundle.
expedition.replace(JSON.stringify({
  ...timingDefaults,
  ruleSets: { ...timingDefaults.ruleSets, expedition: { ...timingDefaults.ruleSets.expedition,
    cosmicScaleFinale: { ...timingDefaults.ruleSets.expedition.cosmicScaleFinale, enabled: false } } },
}));
assert.equal(expedition.cosmicScaleFinale(), null);

console.log('PASS cosmic-scale expedition timing bundle (shipped 2700/20/2700 s with the expedition lifecycle, editable, can be disabled)');