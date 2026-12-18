// Wrapper: run the Screensaver-hosted FINALE-03 lifecycle harness against this tree.
import { spawnSync } from 'node:child_process';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const host = resolve(dirname(fileURLToPath(import.meta.url)), '../../Screensaver');
const script = resolve(host, 'DeveloperTools/test-reach-cosmic-scale-lifecycle.mjs');
const args = process.argv.slice(2);
const result = spawnSync(process.execPath, [script, ...args], { stdio: 'inherit', cwd: host });
process.exit(result.status ?? 1);