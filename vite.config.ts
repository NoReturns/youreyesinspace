import { defineConfig } from 'vite';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { isAbsolute, relative, resolve, sep } from 'node:path';

/**
 * Build id stamped into asset URLs that are not content-hashed by Vite (/data, /models).
 * Keeps static asset URLs distinct between builds, including offline Reach bundles.
 */
const BUILD_ID = process.env.BUILD_ID ?? Date.now().toString(36);
const reachPackage = process.env.REACH_PACKAGE === '1';
const kernelInput = process.env.REACH_KERNEL_INPUT;
// The public release may carry one ephemeris pack: the labelled one recorded in scripts/reach-ephemeris/public-pack.json.
const publicEphemeris = reachPackage && process.env.REACH_PUBLIC_EPHEMERIS === '1';
const kernelFiles = ['index.json', 'positions.bin', ...(publicEphemeris ? ['PROVENANCE.txt'] : [])];
if (publicEphemeris) {
  const { files } = JSON.parse(readFileSync(resolve('scripts/reach-ephemeris/public-pack.json'), 'utf8')) as { files: Record<string, string> };
  for (const name of kernelFiles) {
    if (!kernelInput || createHash('sha256').update(readFileSync(resolve(kernelInput, name))).digest('hex') !== files[name]) {
      throw new Error(`Reach release packaging accepts only the ephemeris pack in public-pack.json: ${name} differs`);
    }
  }
}
// The V17.1 and V18 voyage: private local builds, and the public release with the pack above.
const local171 = process.env.VITE_REACH_LOCAL_171 === '1';
const longEphemeris = local171 || process.env.VITE_REACH_LONG_EPHEMERIS === '1';
if (local171 && ((reachPackage && !publicEphemeris) || !kernelInput || Object.keys(process.env).some(
  name => name.startsWith('VITE_REACH_') && name !== 'VITE_REACH_LOCAL_171'))) {
  throw new Error('Local V17.1 requires a private kernel and no pilot or redistribution flags');
}
if (process.env.VITE_REACH_AUDIT02_DH === '1' && !longEphemeris) {
  throw new Error('Audit 02 D-H requires the isolated long-ephemeris build');
}
if (reachPackage && !(publicEphemeris && local171) && (longEphemeris || kernelInput)) {
  throw new Error('Reach release packaging cannot use local ephemeris coefficients');
}
if (!local171 && longEphemeris && (process.env.VITE_REACH_ASTRONOMICAL_PILOT !== '1' || !kernelInput)) {
  throw new Error('Stage 4G requires an isolated astronomical pilot and REACH_KERNEL_INPUT');
}
let reachOutputDir = resolve('dist');

export default defineConfig({
  plugins: [{
    name: 'offline-basis-transcoder',
    configResolved(config) {
      reachOutputDir = resolve(config.root, config.build.outDir);
      const defaultDist = resolve(config.root, 'dist');
      const localOutput = relative(defaultDist, reachOutputDir);
      if (longEphemeris && !isAbsolute(localOutput)
        && localOutput.split(sep)[0] !== '..') {
        throw new Error('Use a separate --outDir outside dist for the local ephemeris build');
      }
      if (config.publicDir && existsSync(config.publicDir) && readdirSync(config.publicDir, { recursive: true }).some(
        name => /(?:^|[/\\])(?:reach-kernel|positions\.bin)$|\.bsp$/i.test(name),
      )) {
        throw new Error('Remove local ephemeris source data from the public directory');
      }
    },
    closeBundle() {
      const basisDir = resolve(reachOutputDir, 'basis');
      mkdirSync(basisDir, { recursive: true });
      for (const name of ['basis_transcoder.js', 'basis_transcoder.wasm']) {
        copyFileSync(resolve('node_modules/three/examples/jsm/libs/basis', name), resolve(basisDir, name));
      }
      if (longEphemeris && kernelInput) {
        const kernelDir = resolve(reachOutputDir, 'reach-kernel');
        mkdirSync(kernelDir, { recursive: true });
        for (const name of kernelFiles) {
          copyFileSync(resolve(kernelInput, name), resolve(kernelDir, name));
        }
      }
    },
  }, ...(reachPackage || local171 ? [{
    name: 'reach-package-brand-cleanup',
    transformIndexHtml(html) {
      return html
        .replace(/<title>.*?<\/title>/, '<title>The Reach Screensaver</title>')
        .replace(/^.*<meta name="description".*\r?\n/gm, '    <meta name="description" content="The Reach Screensaver: an automatic interstellar round trip." />\n')
        .replace(/^.*(?:rel="canonical"|property="og:|name="twitter:|rel="icon"|rel="apple-touch-icon").*\r?\n/gm, '')
        .replace(/^.*<img class="brand-mark".*\r?\n/gm, '')
        .replace('<span class="brand-name">YOUR EYES IN SPACE</span>', '<span class="brand-name">THE REACH SCREENSAVER</span>')
        .replace(/^.*<span class="brand-version".*\r?\n/gm, '')
        .replace(/^.*<a id="copyright".*\r?\n/gm, '')
        .replace(/^.*<p><span data-i18n>Your Eyes In Space bir.*\r?\n/gm,
          '            <p>The Reach Screensaver is based on <a href="https://github.com/berkcomba/youreyesinspace">Your Eyes In Space</a> by Berk Comba / BigBrains. Its source is MIT licensed; see the bundled license and notice.</p>\n');
    },
    closeBundle() {
      for (const name of ['logo.png', 'logo-white.png', 'favicon.png', 'apple-touch-icon.png', 'og-image.jpg']) {
        rmSync(resolve(reachOutputDir, name), { force: true });
      }
      for (const name of ['robots.txt', 'sitemap.xml']) {
        rmSync(resolve(reachOutputDir, name), { force: true });
      }
      for (const name of ['tours', 'tour-media']) {
        rmSync(resolve(reachOutputDir, name), { recursive: true, force: true });
      }
      for (const name of ['dawn.glb', 'galileo.glb']) {
        rmSync(resolve(reachOutputDir, 'models', name), { force: true });
      }
    },
  }] : [])],
  server: {
    port: 5173,
    open: false,
  },
  define: {
    __BUILD_ID__: JSON.stringify(BUILD_ID),
  },
  build: {
    target: 'es2022',
    // release build: no source maps (smaller bundle, no source disclosure)
    sourcemap: false,
  },
  assetsInclude: ['**/*.glsl'],
});
