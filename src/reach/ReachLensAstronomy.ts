import type { ReachAstronomicalDistance } from './ReachAstronomicalDistance';

const refsdalCluster = 'https://vizier.cfa.harvard.edu/cgi-bin/VizieR-3?-source=J%2FApJ%2F822%2F78';
const refsdalHost = 'https://doi.org/10.1093/mnras/sty175';
const crossDiscovery = 'https://doi.org/10.1086/113777';
const crossAstrometry = 'https://adsabs.harvard.edu/pdf/1996AJ....112..897F';
const sunburst = 'https://arxiv.org/abs/2209.03417';
const dragon = 'https://arxiv.org/abs/0910.5553';
const zigzag = 'https://doi.org/10.1051/0004-6361/202452970';
const zigzagModel = 'https://arxiv.org/abs/2611.31386';

export const REACH_LENS_ASTRONOMY = [
  {
    destinationId: 'l-v14-refsdal', kind: 'lensed', navigationPlane: 'lens',
    placementNote: 'Cluster centre represents the lens plane.',
    lens: {
      subject: 'MACS J1149.5+2223 cluster, represented by its brightest galaxy',
      sightline: { raDeg: 177.3987458333, decDeg: 22.3985305556, kind: 'representative-centre', reference: refsdalCluster },
      observation: { kind: 'observed-redshift', method: 'spectroscopic', frame: 'as-published', association: 'proxy',
        redshift: 0.544, provenance: { reference: refsdalCluster, measuredFor: 'MACS J1149 cluster plane (CLASH z)' } },
    },
    source: {
      subject: 'SN Refsdal in the spiral galaxy Sp1149',
      sightline: { raDeg: 177.4000416667, decDeg: 22.3967027778, kind: 'observed-image',
        reference: 'https://simbad.idia.ac.za/simbad/sim-ref?bibcode=2024ApJ...961..171F&simbo=on' },
      observation: { kind: 'observed-redshift', method: 'spectroscopic', frame: 'as-published', association: 'proxy',
        redshift: 1.4888, uncertainty: 0.0011, provenance: { reference: refsdalHost, measuredFor: 'Sp1149 integrated [O II] spectrum' } },
    },
  },
  {
    destinationId: 'l-v14-einsteincross', kind: 'lensed', navigationPlane: 'lens',
    lens: {
      subject: "Huchra's Lens (ZW 2237+030), barred spiral nucleus",
      sightline: { raDeg: 340.125958, decDeg: 3.358683, kind: 'foreground-centre', reference: crossAstrometry },
      observation: { kind: 'observed-redshift', method: 'spectroscopic', frame: 'as-published', association: 'direct',
        redshift: 0.0394, provenance: { reference: crossDiscovery, measuredFor: "Spectrum of Huchra's Lens" } },
    },
    source: {
      subject: 'Quasar Q2237+0305, image A sightline',
      sightline: { raDeg: 340.125933, decDeg: 3.358365, kind: 'observed-image', reference: crossAstrometry },
      observation: { kind: 'observed-redshift', method: 'spectroscopic', frame: 'as-published', association: 'direct',
        redshift: 1.695, provenance: { reference: crossDiscovery, measuredFor: 'Q2237+0305 quasar spectrum' } },
    },
  },
  {
    destinationId: 'l-v14-sunburst', kind: 'lensed', navigationPlane: 'lens',
    placementNote: 'Cluster X-ray centroid represents the lens plane.',
    lens: {
      subject: 'PSZ1 G311.65-18.48 cluster X-ray centroid',
      sightline: { raDeg: 237.5284166667, decDeg: -78.1916447222, kind: 'representative-centre', reference: sunburst },
      observation: { kind: 'observed-redshift', method: 'spectroscopic', frame: 'as-published', association: 'proxy',
        redshift: 0.443, provenance: { reference: 'https://arxiv.org/abs/2106.10286', measuredFor: 'PSZ1 G311.65-18.48 cluster' } },
    },
    source: {
      subject: 'Sunburst galaxy, star-forming knot image 1.5',
      sightline: { raDeg: 237.518255, decDeg: -78.183256, kind: 'observed-image', reference: sunburst },
      observation: { kind: 'observed-redshift', method: 'spectroscopic', frame: 'as-published', association: 'direct',
        redshift: 2.3703, provenance: { reference: sunburst, measuredFor: 'Sunburst galaxy multiple-image spectroscopy' } },
    },
  },
  {
    destinationId: 'l-v16-dragon-arc', kind: 'lensed', navigationPlane: 'lens',
    placementNote: 'Catalogue cluster centre represents both main clumps.',
    lens: {
      subject: 'Abell 370 cluster catalogue centre',
      sightline: { raDeg: 39.9604166667, decDeg: -1.5855555556, kind: 'representative-centre',
        reference: 'https://simbad.u-strasbg.fr/simbad/sim-id?Ident=Abell+370' },
      observation: { kind: 'observed-redshift', method: 'spectroscopic', frame: 'as-published', association: 'proxy',
        redshift: 0.375, provenance: { reference: dragon, measuredFor: 'Abell 370 cluster plane' } },
    },
    source: {
      subject: 'Dragon Arc spiral galaxy, image 2.2',
      sightline: { raDeg: 39.970772, decDeg: -1.5850722, kind: 'observed-image', reference: dragon },
      observation: { kind: 'observed-redshift', method: 'spectroscopic', frame: 'as-published', association: 'direct',
        redshift: 0.725, provenance: { reference: dragon, measuredFor: 'System 2 spectroscopic redshift' } },
    },
  },
  {
    destinationId: 'l-v16-zigzag', kind: 'lensed', navigationPlane: 'lens',
    placementNote: 'Nearer deflector is the waypoint. Positions depend on the lens model.',
    lens: {
      subject: 'J1721+8842 nearer deflector D1',
      sightline: { raDeg: 260.4305154, decDeg: 88.70600369, kind: 'lens-model', reference: zigzagModel },
      observation: { kind: 'observed-redshift', method: 'spectroscopic', frame: 'as-published', association: 'direct',
        redshift: 0.184, provenance: { reference: zigzag, measuredFor: 'J1721+8842 nearer deflector' } },
    },
    additionalDeflectors: [{
      subject: 'J1721+8842 intermediate deflector D2, itself seen as a lensed arc',
      sightline: { raDeg: 260.43446698, decDeg: 88.70566049, kind: 'lens-model', reference: zigzagModel },
      observation: { kind: 'observed-redshift', method: 'spectroscopic', frame: 'as-published', association: 'direct',
        redshift: 1.885, uncertainty: 0.001, provenance: { reference: zigzag, measuredFor: 'JWST/NIRSpec Balmer absorption in the lensed arc' } },
    }],
    source: {
      subject: 'J1721+8842 single background quasar',
      sightline: { raDeg: 260.43449773, decDeg: 88.70592294, kind: 'lens-model', reference: zigzagModel },
      observation: { kind: 'observed-redshift', method: 'spectroscopic', frame: 'as-published', association: 'direct',
        redshift: 2.382, uncertainty: 0.002, provenance: { reference: zigzag, measuredFor: 'JWST/NIRSpec spectrum of image F' } },
    },
  },
] as const satisfies readonly ReachAstronomicalDistance[];
