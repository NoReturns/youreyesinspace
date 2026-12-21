import { reachNavigationAnchor, resolveReachDistance, type ReachAstronomicalDistance } from './ReachAstronomicalDistance';
import { REACH_LENS_ASTRONOMY } from './ReachLensAstronomy';
import { HORSESHOE_GALAXY_ID } from './ReachEncounterImages';
import { REACH_RECALIBRATED_METRIC, type ReachKmVector, type ReachNavigationPoint } from './ReachNavigation';
import { convertReachDistance, type ReachDistance } from './ReachDistanceUnits';

const cygnusAstrometry = 'https://arxiv.org/abs/2102.09091';
const slugCO = 'https://doi.org/10.3847/1538-4357/ac2b9d';
const transient = 'https://www.nature.com/articles/s41586-022-05465-8';
const horseshoe = 'https://arxiv.org/abs/0706.2326';
const horseshoeSource = 'https://arxiv.org/abs/0906.2197';
const quasar = 'https://arxiv.org/abs/2101.03179';

export const REACH_PILOT_ASTRONOMY: readonly ReachAstronomicalDistance[] = [
  {
    destinationId: 'cygx1', kind: 'single', target: {
      subject: 'Cygnus X-1 binary barycentre',
      sightline: { raDeg: 299.5902990804, decDeg: 35.2015848603 },
      observation: {
        kind: 'measured-distance', method: 'parallax', frame: 'barycentric', association: 'direct',
        distance: { value: 2.22, unit: 'kpc' },
        measurementInterval: { lower: { value: 2.05, unit: 'kpc' }, upper: { value: 2.40, unit: 'kpc' } },
        provenance: { reference: cygnusAstrometry, measuredFor: 'Cygnus X-1 VLBI astrometric orbit', epoch: 'MJD 56198.0' },
      },
    },
  },
  {
    destinationId: 'l-v17-slug', kind: 'extended',
    waypoint: {
      subject: 'UM 287 quasar field',
      sightline: { raDeg: 13.010083, decDeg: 1.024816 },
      observation: {
        kind: 'observed-redshift', method: 'spectroscopic', frame: 'as-published',
        association: 'proxy', redshift: 2.2825, uncertainty: 0.0001,
        provenance: { reference: slugCO, measuredFor: 'UM 287 CO(4-3) emission' },
      },
    },
    dimensions: [{
      kind: 'physical-extent', subject: 'Projected Ly-alpha emission span',
      distance: { value: 460, unit: 'kpc' },
      provenance: { reference: 'https://doi.org/10.1038/nature12898', measuredFor: 'Slug Ly-alpha emission' },
    }, {
      kind: 'projected-separation', subject: 'UM 287 to the Slug dusty star-forming galaxy',
      distance: { value: 98, unit: 'kpc' },
      provenance: { reference: slugCO, measuredFor: 'Table 1 continuum positions, projected at UM 287' },
    }],
  },
  {
    destinationId: 'l-v15-at2022cmc', kind: 'single', target: {
      subject: 'AT2022cmc observed tidal disruption event',
      sightline: { raDeg: 203.6800096667, decDeg: 33.2168490278 },
      observation: {
        kind: 'observed-redshift', method: 'spectroscopic', frame: 'as-published',
        association: 'direct', redshift: 1.19325, uncertainty: 0.00024,
        provenance: { reference: transient, measuredFor: 'AT2022cmc sightline', epoch: '2022 discovery' },
      },
    },
  },
  {
    destinationId: 'galaxy:' + HORSESHOE_GALAXY_ID, kind: 'lensed', navigationPlane: 'lens',
    lens: {
      subject: 'Cosmic Horseshoe foreground luminous red galaxy',
      sightline: { raDeg: 177.138125, decDeg: 19.5009722222 },
      observation: {
        kind: 'observed-redshift', method: 'spectroscopic', frame: 'as-published',
        association: 'direct', redshift: 0.444,
        provenance: { reference: horseshoe, measuredFor: 'Foreground lens absorption spectrum' },
      },
    },
    source: {
      // Published pointing identifies the arc field. An unlensed source-plane centroid is model-dependent.
      subject: 'Cosmic Horseshoe tangential arc spectroscopic field',
      sightline: { raDeg: 177.1380833333, decDeg: 19.5008888889, kind: 'observed-image' },
      observation: {
        kind: 'observed-redshift', method: 'spectroscopic', frame: 'as-published',
        association: 'direct', redshift: 2.3813,
        provenance: { reference: horseshoeSource, measuredFor: 'Tangential arc H-alpha emission' },
      },
    },
  },
  {
    destinationId: 'l-v14-j0313', kind: 'single', target: {
      subject: 'J0313-1806 quasar',
      sightline: { raDeg: 48.4326666667, decDeg: -18.1101111111 },
      observation: {
        kind: 'observed-redshift', method: 'spectroscopic', frame: 'as-published',
        association: 'proxy', redshift: 7.6423, uncertainty: 0.0013,
        provenance: { reference: quasar, measuredFor: 'J0313-1806 host [C II] emission' },
      },
    },
  },
  ...REACH_LENS_ASTRONOMY,
];

const zero: ReachKmVector = [0, 0, 0];

export function reachScientificCatalogue(records: readonly ReachAstronomicalDistance[]) {
  const entries = records.map(record => {
    const anchor = reachNavigationAnchor(record);
    const { x, y, z } = anchor.position;
    // At the precision of the pilot measurements, use a shared Solar System origin.
    // The ignored Solar System baseline is of order 1 AU. Local orbit and camera offsets
    // never enter this waypoint. The binary's local origin is its barycentre.
    const point: ReachNavigationPoint = { originKm: [x, y, z], offsetKm: zero };
    return [record.destinationId, {
      record, anchor, point,
    }] as const;
  });
  const catalogue = new Map(entries);
  if (catalogue.size !== entries.length) throw new Error('Duplicate astronomical destination record');
  return catalogue;
}

export const REACH_PILOT_CATALOGUE = reachScientificCatalogue(REACH_PILOT_ASTRONOMY);

// Validate the pilot contract before any route can use its explicitly uncalibrated endpoints.
const requiredPilotIds = ['cygx1', 'l-v17-slug', 'l-v15-at2022cmc', 'galaxy:' + HORSESHOE_GALAXY_ID, 'l-v14-j0313',
  ...REACH_LENS_ASTRONOMY.map(record => record.destinationId)];
if (REACH_PILOT_CATALOGUE.size !== requiredPilotIds.length
  || requiredPilotIds.some(id => !REACH_PILOT_CATALOGUE.has(id))) {
  throw new Error('The astronomical pilot catalogue does not cover the approved destinations');
}

export function reachPilotNavigation(resolveUncalibrated: (id: string, jd: number) => ReachNavigationPoint,
  catalogue = REACH_PILOT_CATALOGUE) {
  return {
    metric: REACH_RECALIBRATED_METRIC,
    anchorFor(id: string, jd: number) {
      const calibrated = catalogue.get(id);
      return calibrated ? calibrated.point : resolveUncalibrated(id, jd);
    },
  } as const;
}

function inBillionsOfLightYears(distance: ReachDistance): string {
  const lightYears = convertReachDistance(distance, 'ly').value;
  return lightYears < 1e9 ? `${Math.round(lightYears / 1e6)} million ly`
    : `${(lightYears / 1e9).toFixed(2)} billion ly`;
}

const distanceRows = new Map([...REACH_PILOT_CATALOGUE].map(([id, { record, anchor }]) => {
  const distance = anchor.distance;
  const rows: [string, string][] = [];
  if (distance.quantities) {
    if (record.kind === 'lensed') {
      const lens = resolveReachDistance(record.lens.observation);
      rows.push([record.navigationPlane === 'lens' ? 'Foreground lens (navigation)' : 'Foreground lens (comoving)',
        inBillionsOfLightYears(lens.navigation)]);
      if (lens.quantities) rows.push(['Foreground light travel', inBillionsOfLightYears(lens.quantities.lightTravel)]);
    } else {
      rows.push(['Navigation (comoving)', inBillionsOfLightYears(distance.navigation)],
        ['Light-travel distance', inBillionsOfLightYears(distance.quantities.lightTravel)]);
    }
  } else if (distance.observation.measurementInterval) {
    const { lower, upper } = distance.observation.measurementInterval;
    const measured = distance.observation.distance;
    const lightYears = Math.round(convertReachDistance(measured, 'ly').value).toLocaleString('en-US');
    rows.push(['Navigation distance', `About ${lightYears} light-years (${measured.value} ${measured.unit})`],
      ['Measurement interval', `${lower.value} to ${upper.value} ${lower.unit}`]);
  }
  if (record.kind === 'lensed') {
    const source = resolveReachDistance(record.source.observation);
    for (const [index, component] of (record.additionalDeflectors ?? []).entries()) {
      const deflector = resolveReachDistance(component.observation);
      const label = record.additionalDeflectors!.length === 1 ? 'Intermediate lens' : `Intermediate lens ${index + 1}`;
      rows.push([`${label} (comoving)`, inBillionsOfLightYears(deflector.navigation)]);
      if (deflector.quantities) rows.push([`${label} light travel`, inBillionsOfLightYears(deflector.quantities.lightTravel)]);
    }
    rows.push([record.navigationPlane === 'source' ? 'Background source (navigation)' : 'Background source (comoving)',
      inBillionsOfLightYears(source.navigation)]);
    if (source.quantities) rows.push(['Background light travel', inBillionsOfLightYears(source.quantities.lightTravel)]);
    if (record.placementNote) rows.push(['Placement', record.placementNote]);
  } else if (record.kind === 'extended') {
    const span = record.dimensions.find(dimension => dimension.kind === 'physical-extent');
    rows.push(['Representative waypoint', record.waypoint.subject]);
    if (span && 'distance' in span) rows.push(['Projected emission span', `About ${span.distance.value} ${span.distance.unit}`]);
  } else if (distance.observation.association === 'proxy') {
    rows.push(['Distance proxy', distance.observation.provenance.measuredFor]);
  }
  return [id, rows] as const;
}));

export function reachPilotDistanceRows(id: string): readonly (readonly [string, string])[] | undefined {
  return distanceRows.get(id);
}
