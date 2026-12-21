// Label the packed coefficients as The Reach's own derivative of the JPL solutions, for the public package.
// The coefficients are copied unchanged. NAIF asks that a modified kernel name whoever changed it, be renamed and say
// what was done: https://naif.jpl.nasa.gov/naif/rules.html
// Usage: node scripts/reach-ephemeris/prepare-public-pack.mjs <kernel folder> <new output folder>
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [input, output] = process.argv.slice(2);
const read = name => JSON.parse(readFileSync(new URL(name, import.meta.url), 'utf8'));
const approved = read('public-pack.json'), lock = read('source-lock.json');
const sha = data => createHash('sha256').update(data).digest('hex');
const index = JSON.parse(readFileSync(join(input, 'index.json'), 'utf8'));
if (sha(readFileSync(join(input, 'positions.bin'))) !== approved.files['positions.bin']) throw Error('Unexpected coefficients');

const NAIF = { 'de440s.bsp': 'DE440s', 'mar099s.bsp': 'MAR099s', 'jup365.bsp': 'JUP365', 'sat441.bsp': 'SAT441',
  'ura111l.bsp': 'URA111L', 'nep097.bsp': 'NEP097', 'plu060.bsp': 'PLU060' };
const horizons = new Set();
for (const track of Object.values(index.tracks)) {
  if (!NAIF[track.source]) horizons.add(track.source.replace('.bsp', ''));
  track.source = 'The Reach, from JPL ' + (NAIF[track.source] ?? 'Horizons');
}
const day = seconds => new Date((seconds + 946728000) * 1000).toISOString().slice(0, 10);
const provenance = `The Reach ephemeris pack

Producer: The Reach Screensaver (NoReturns). This is a modified derivative, not an official NASA, JPL or NAIF product.
Questions about this pack belong to https://github.com/NoReturns/TheReachScreensaver, not to NAIF or JPL.

Contents: position coefficients for ${Object.keys(index.tracks).length} bodies, ${day(index.start)} to ${day(index.end)}, ICRF, kilometres.
index.json describes the tracks; positions.bin holds little-endian 64-bit Chebyshev coefficients.

Changes made by The Reach:
- Planets, Sun and moons: records clipped to the coverage above and written to this container. Velocity coefficients
  were left out. No coefficient was refitted.
- Small bodies: positions from JPL Horizons SPK files, refitted as Chebyshev polynomials.

Do not use for navigation.

Sources, with the SHA-256 of the file each part was made from:
${Object.keys(NAIF).map(name => `- JPL ${NAIF[name]}, ${lock[name].url}\n  ${lock[name].sha256}`).join('\n')}
${[...horizons].map(name => `- JPL Horizons, ${name}\n  ${(lock[name + '.bsp'] ?? approved.horizons[name]).sha256}`).join('\n')}

Credit: NASA/JPL-Caltech, Navigation and Ancillary Information Facility and Solar System Dynamics Group.
Terms: https://naif.jpl.nasa.gov/naif/rules.html and https://ssd.jpl.nasa.gov/faq.html
`;
mkdirSync(output); // never overwrites a pack
const files = { 'index.json': JSON.stringify(index, null, 2) + '\n', 'PROVENANCE.txt': provenance };
for (const [name, text] of Object.entries(files)) writeFileSync(join(output, name), text);
copyFileSync(join(input, 'positions.bin'), join(output, 'positions.bin'));
for (const [name, hash] of Object.entries(approved.files)) {
  const actual = sha(readFileSync(join(output, name)));
  if (actual !== hash) throw Error(`${name} is ${actual}; public-pack.json approves ${hash}`);
}
console.log('Public ephemeris pack written to ' + output);
