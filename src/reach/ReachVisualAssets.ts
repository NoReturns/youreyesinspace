import type { BodyImagery, MapLayout } from '../data/imagery';

export type ReachVisualMode = 'basic' | 'procedural' | 'enhanced';

interface HostAsset {
  assetId: string;
  destinationBodyId: string;
  url: string;
  sourceAttribution: string;
  width: number;
  height: number;
}

export interface ReachVisualAssets {
  mode: ReachVisualMode;
  assets: HostAsset[];
}

const BUNDLED: Record<string, { path: string; credit: string; width: number }> = {
  earth: { path: 'textures/reach-earth-bmng-2k.jpg', credit: 'NASA Earth Observatory / Blue Marble Next Generation', width: 2048 },
  mercury: { path: 'textures/reach-mercury-messenger.jpg', credit: 'NASA/Johns Hopkins APL/Carnegie Institution of Washington / MESSENGER', width: 4096 },
  moon: { path: 'textures/reach-moon-lroc-2k.jpg', credit: 'NASA SVS / LRO Camera / Arizona State University', width: 2048 },
  mars: { path: 'textures/reach-mars-viking.jpg', credit: 'NASA/JPL-Caltech/USGS / Viking', width: 1440 },
  phobos: { path: 'textures/reach-phobos-stooke.jpg', credit: 'P. Stooke / NASA PDS', width: 3072 },
  deimos: { path: 'textures/reach-deimos-stooke.jpg', credit: 'P. Stooke / NASA PDS', width: 3072 },
  io: { path: 'textures/reach-io-jpl.jpg', credit: 'NASA/JPL-Caltech/USGS / Voyager and Galileo', width: 1440 },
  europa: { path: 'textures/reach-europa-jpl.jpg', credit: 'NASA/JPL-Caltech/USGS / Voyager', width: 1440 },
  ganymede: { path: 'textures/reach-ganymede-usgs.jpg', credit: 'USGS Astrogeology / NASA/JPL / Voyager and Galileo', width: 3072 },
  callisto: { path: 'textures/reach-callisto-usgs.jpg', credit: 'USGS Astrogeology / NASA/JPL / Voyager and Galileo', width: 3072 },
  mimas: { path: 'textures/reach-mimas-cassini.jpg', credit: 'NASA/JPL-Caltech/Space Science Institute / Cassini', width: 3072 },
  enceladus: { path: 'textures/reach-enceladus-jpl.jpg', credit: 'NASA/JPL-Caltech/USGS / Voyager', width: 1440 },
  tethys: { path: 'textures/reach-tethys-jpl.jpg', credit: 'NASA/JPL-Caltech/USGS / Voyager', width: 1440 },
  dione: { path: 'textures/reach-dione-jpl.jpg', credit: 'NASA/JPL-Caltech/USGS / Voyager', width: 1440 },
  rhea: { path: 'textures/reach-rhea-jpl.jpg', credit: 'NASA/JPL-Caltech/USGS / Voyager', width: 1440 },
  triton: { path: 'textures/reach-triton-voyager.jpg', credit: 'NASA/JPL-Caltech/USGS / Voyager 2 (plain area not observed)', width: 3072 },
  miranda: { path: 'textures/reach-miranda-voyager.jpg', credit: 'NASA/JPL-Caltech/USGS / Voyager 2, 1986 (plain area not observed)', width: 2048 },
  ariel: { path: 'textures/reach-ariel-voyager.jpg', credit: 'NASA/JPL-Caltech/USGS / Voyager 2, 1986 (plain area not observed)', width: 2048 },
  umbriel: { path: 'textures/reach-umbriel-voyager.jpg', credit: 'NASA/JPL-Caltech/USGS / Voyager 2, 1986 (plain area not observed)', width: 2048 },
  titania: { path: 'textures/reach-titania-voyager.jpg', credit: 'NASA/JPL-Caltech/USGS / Voyager 2, 1986 (plain area not observed)', width: 2048 },
  oberon: { path: 'textures/reach-oberon-voyager.jpg', credit: 'NASA/JPL-Caltech/USGS / Voyager 2, 1986 (plain area not observed)', width: 2048 },
  charon: { path: 'textures/reach-charon-new-horizons.jpg', credit: 'NASA/JHUAPL/SwRI/USGS / New Horizons, 2015 (plain area not observed)', width: 3072 },
};

/** Semi-axes in km (IAU Working Group on Cartographic Coordinates, 2015) of mapped moons that are far from round. */
const AXES_KM: Readonly<Record<string, readonly [number, number, number]>> = {
  phobos: [13.0, 11.4, 9.1],
  deimos: [7.8, 6.0, 5.1],
};

/**
 * Layout of each enhanced map that is not a clean image centred on longitude 0, by asset id without its
 * resolution suffix. Centres were confirmed from named surface features at published coordinates, not from the
 * image files, which carry no longitude information. A synchronous moon with the wrong centre turns its far
 * side to its planet. The bundled maps are all centred on longitude 0.
 */
const ENHANCED_LAYOUTS: Readonly<Record<string, MapLayout>> = {
  'europa-grayscale': { centerLongitude: 180, badEdgeDegrees: 0.08 },            // Pwyll
  'tethys-enhanced-color': { centerLongitude: 180 },                            // Odysseus
  'dione-enhanced-color': { centerLongitude: 180 },                             // Aeneas, Dido, Antenor, Creusa
  'rhea-enhanced-color': { centerLongitude: 180, badEdgeDegrees: 0.17, seamBalanceDegrees: 15 }, // Tirawa, Powehiwehi
  'enceladus-enhanced-color': { centerLongitude: 180, badEdgeDegrees: 0.08 },    // Dunyazad, Shahrazad, Al-Haddar
  'iapetus-enhanced-color': { centerLongitude: 180 },                           // Cassini Regio
  'titan-surface-ir': { centerLongitude: 180 },                                 // Xanadu
  'pluto-new-horizons-3filter-color': { centerLongitude: 180 },                 // Sputnik Planitia
  'mars-day': { centerLongitude: 0, badEdgeDegrees: 0.08 },
};
/** Layout of an enhanced map, the same for its 2K and 4K files. Undefined when it needs no correction. */
export function reachMapLayout(assetId: string): MapLayout | undefined {
  const map = assetId.replace(/-\dk$/, '');
  return Object.hasOwn(ENHANCED_LAYOUTS, map) ? ENHANCED_LAYOUTS[map] : undefined;
}

export function readReachVisualAssets(): ReachVisualAssets {
  const host = (window as Window & { __reachVisualAssets?: unknown }).__reachVisualAssets;
  if (!host || typeof host !== 'object') return { mode: 'basic', assets: [] };
  const contract = host as { schema?: unknown; mode?: unknown; assets?: unknown };
  if (contract.schema !== 1) return { mode: 'basic', assets: [] };
  const mode = contract.mode === 'procedural' ? 'procedural'
    : contract.mode === 'enhanced' || contract.mode === 'cached' || contract.mode === 'download' ? 'enhanced' : 'basic';
  const assets = Array.isArray(contract.assets) ? contract.assets.filter((item): item is HostAsset => {
    if (!item || typeof item !== 'object') return false;
    const a = item as Partial<HostAsset>;
    return typeof a.assetId === 'string' && typeof a.destinationBodyId === 'string'
      && typeof a.url === 'string' && /^https:\/\/reach-assets\.example\/[a-zA-Z0-9_./-]+$/.test(a.url)
      && typeof a.sourceAttribution === 'string'
      && Number.isInteger(a.width) && Number.isInteger(a.height);
  }) : [];
  return { mode, assets };
}

export function selectReachAsset(bodyId: string, visuals: ReachVisualAssets, viewportPixels: number): HostAsset | undefined {
  if (visuals.mode !== 'enhanced') return undefined;
  const available = visuals.assets.filter(a => a.destinationBodyId === bodyId);
  const preferredWidth = viewportPixels > 2048 ? 4096 : 2048;
  return available.find(a => a.width === preferredWidth)
    ?? available.find(a => a.width === 4096)
    ?? available.find(a => a.width === 2048)
    ?? available[0];
}

/** Moons whose body +Y, the orbit normal, is their planet's IAU south pole: retrograde Triton, and since DATA-01 the
 * Uranian moons and Charon, which orbit in the sense of their retrograde planets. Their north-up maps are turned over. */
const SOUTH_UP = new Set(['triton', 'miranda', 'ariel', 'umbriel', 'titania', 'oberon', 'charon']);

export function reachImagery(bodyId: string, visuals: ReachVisualAssets): BodyImagery | undefined {
  if (visuals.mode === 'procedural') return undefined;
  const bundled = BUNDLED[bodyId];
  const enhanced = selectReachAsset(bodyId, visuals, window.innerWidth * window.devicePixelRatio);
  if (!bundled && !enhanced) return undefined;
  const local = bundled ? `${import.meta.env.BASE_URL}${bundled.path}` : undefined;
  const url = enhanced?.url ?? local!;
  return {
    day: { url: () => url, layout: enhanced && reachMapLayout(enhanced.assetId), fallbackUrl: enhanced ? local : undefined,
      tileSize: enhanced?.width ?? bundled!.width, span0: 360, maxLevel: 0, fullMap: true },
    credit: enhanced?.sourceAttribution ?? bundled!.credit,
    fallbackCredit: enhanced ? bundled?.credit : undefined,
    axesKm: AXES_KM[bodyId],
    southUp: SOUTH_UP.has(bodyId),
    hasOceanSpecular: bodyId === 'earth',
  };
}
