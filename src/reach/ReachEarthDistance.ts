import { AU_KM } from '../core/constants';

// Card estimates are observational or use the observed host distance.
// Solar System cards use the geocentric separation at the simulation epoch.
export const REACH_CATALOG_EARTH_DISTANCES: Readonly<Partial<Record<string, string>>> = {
  'star:c64548': 'About 4.23 light-years',
  'alpha-centauri-ab': 'About 4.32 light-years',
  'star:c80155': 'About 5.95 light-years',
  'star:c108500': 'About 7.8 light-years',
  'star:c49269': 'About 8.3 light-years',
  'star:c29786': 'About 8.6 light-years',
  'star:c109365': 'About 10.3 light-years',
  'star:c15247': 'About 10.5 light-years',
  'star:c7458': 'About 11.9 light-years',
  'star:c83130': 'About 25 light-years',
  'star:c19796': 'About 66.6 light-years',
  'star:c10818': 'About 430 light-years',
  'l-pleiades': 'About 444 light-years',
  'star:c25822': 'About 500 light-years',
  'star:c73646': 'About 550 light-years',
  'l-helix': 'About 650 light-years',
  'l-vela': 'About 940 light-years',
  'l-m27': 'About 1,240 light-years',
  'star:c22577': 'About 860 light-years',
  'l-m42': 'About 1,340 light-years',
  'star:c92866': 'About 1,400 light-years',
  'l-lich': 'About 2,000 light-years',
  'l-m57': 'About 2,570 light-years',
  'a0620': 'About 3,500 light-years',
  'l-m8': 'About 4,100 light-years',
  'l-m16': 'About 5,700 light-years',
  'l-m1': 'About 6,500 light-years',
  'l-crabpsr': 'About 6,500 light-years',
  'cygx1': 'About 7,200 light-years',
  'v404': 'About 7,800 light-years',
  'l-carina': 'About 8,500 light-years',
  'l-casa': 'About 11,000 light-years',
  'l-omegacen': 'About 17,000 light-years',
  'sgra': 'About 27,000 light-years',
  'star:l15': 'About 163,000 light-years',
  'l-30dor': 'About 162,000 light-years',
  'star:l17': 'About 163,000 light-years',
  'galaxy:g3': 'About 160,000 light-years',
  'lmcx1': 'About 163,000 light-years',
  'lmcx3': 'About 163,000 light-years',
  'l-ngc1850': 'About 162,000 light-years',
  'galaxy:g4': 'About 200,000 light-years',
  'l-ngc346': 'About 200,000 light-years',
  'galaxy:g5': 'About 2.5 million light-years',
  'galaxy:g1': 'About 2.5 million light-years',
  'l-g1': 'About 2.5 million light-years',
  'l-ngc206': 'About 2.5 million light-years',
  'star:l23': 'About 2.5 million light-years',
  'm31star': 'About 2.5 million light-years',
  'galaxy:g6': 'About 2.7 million light-years',
  'galaxy:g2': 'About 2.7 million light-years',
  'l-ngc604': 'About 2.7 million light-years',
  'galaxy:g16': 'About 6.2 million light-years',
  'galaxy:g14': 'About 11 million light-years',
  'galaxy:g19': 'About 12 million light-years',
  'cenastar': 'About 12 million light-years',
  'galaxy:g33': 'About 17 million light-years',
  'galaxy:g22': 'About 21 million light-years',
  'galaxy:g36': 'About 23 million light-years',
  'galaxy:g23': 'About 28 million light-years',
  'galaxy:g24': 'About 31 million light-years',
  'galaxy:g49': 'About 61 million light-years',
  'galaxy:g48': 'About 39 million light-years',
  'galaxy:g56': 'About 290 million light-years',
  'galaxy:g55': 'About 500 million light-years',
  'galaxy:g57': 'About 11 billion light-years (light-travel distance)',
  'm87star': 'About 53 million light-years',
};

const number = String.raw`(?:0|[1-9]\d*(?:,\d{3})*)(?:\.\d+)?`;
const distanceOnly = new RegExp(String.raw`^(?:About )?${number}(?:(?:-| and )${number})? (?:km|AU|(?:(?:million|billion) )?light-years)(?: \(light-travel distance\)| \(simulated position\))?$`);

export function isReachEarthDistance(value: string): boolean {
  return distanceOnly.test(value);
}

export function reachSolarEarthDistance(km: number): string {
  if (!Number.isFinite(km) || km < 0) throw new Error('Invalid geocentric separation');
  if (km === 0) return '0 km';
  const inKm = km < 1_000_000;
  const rounded = Number((inKm ? km : km / AU_KM).toPrecision(3));
  return `About ${rounded.toLocaleString('en-US', { maximumFractionDigits: 3 })} ${inKm ? 'km' : 'AU'} (simulated position)`;
}
