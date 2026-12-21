import type { ReachAstronomicalDistance } from './ReachAstronomicalDistance';

export const REACH_NEARBY_GALAXIES: readonly ReachAstronomicalDistance[] = [
  {
    destinationId: "galaxy:g3", kind: 'single', target: {
      subject: "Large Magellanic Cloud catalogue centre",
      sightline: { raDeg: 80.894167, decDeg: -69.756111, frame: 'icrs', epoch: 'J2000', reference: "https://simbad.cds.unistra.fr/simbad/sim-id?Ident=NAME%20LMC" },
      observation: {
        kind: 'measured-distance', method: 'eclipsing-binary', frame: 'geocentric', association: 'direct',
        distance: { value: 49.59, unit: 'kpc' },
        measurementInterval: { lower: { value: 49.043, unit: 'kpc' }, upper: { value: 50.137, unit: 'kpc' } },
        provenance: { reference: "https://doi.org/10.1038/s41586-019-0999-4", measuredFor: "Large Magellanic Cloud catalogue centre" },
      },
    },
  },
  {
    destinationId: "galaxy:g4", kind: 'single', target: {
      subject: "Small Magellanic Cloud catalogue centre",
      sightline: { raDeg: 13.158333, decDeg: -72.800278, frame: 'icrs', epoch: 'J2000', reference: "https://simbad.cds.unistra.fr/simbad/sim-id?Ident=NAME%20SMC" },
      observation: {
        kind: 'measured-distance', method: 'eclipsing-binary', frame: 'geocentric', association: 'direct',
        distance: { value: 62.44, unit: 'kpc' },
        measurementInterval: { lower: { value: 61.504, unit: 'kpc' }, upper: { value: 63.376, unit: 'kpc' } },
        provenance: { reference: "https://arxiv.org/abs/2010.08754", measuredFor: "Small Magellanic Cloud catalogue centre" },
      },
    },
  },
  {
    destinationId: "galaxy:g36", kind: 'single', target: {
      subject: "M106 (NGC 4258) nucleus",
      sightline: { raDeg: 184.7396, decDeg: 47.30397, frame: 'icrs', epoch: 'J2000', reference: "https://simbad.cds.unistra.fr/simbad/sim-id?Ident=M%20106" },
      observation: {
        kind: 'measured-distance', method: 'maser', frame: 'geocentric', association: 'direct',
        distance: { value: 7.576, unit: 'Mpc' },
        measurementInterval: { lower: { value: 7.464, unit: 'Mpc' }, upper: { value: 7.688, unit: 'Mpc' } },
        provenance: { reference: "https://arxiv.org/abs/1908.05625", measuredFor: "M106 (NGC 4258) nucleus" },
      },
    },
  },
  {
    destinationId: "galaxy:g25", kind: 'single', target: {
      subject: "M87 (Virgo A) nuclear reference",
      sightline: { raDeg: 187.70593075, decDeg: 12.39112331, frame: 'icrs', epoch: 'J2000', reference: "https://simbad.cds.unistra.fr/simbad/sim-id?Ident=M%2087" },
      observation: {
        kind: 'measured-distance', method: 'other', frame: 'geocentric', association: 'direct',
        distance: { value: 16.8, unit: 'Mpc' },
        measurementInterval: { lower: { value: 16, unit: 'Mpc' }, upper: { value: 17.6, unit: 'Mpc' } },
        provenance: { reference: "https://doi.org/10.3847/2041-8213/ab0ec7", measuredFor: "M87 (Virgo A) nuclear reference" },
      },
    },
  },
  {
    destinationId: "m87star", kind: 'single', target: {
      subject: "M87* radio nucleus",
      sightline: { raDeg: 187.70593075, decDeg: 12.39112331, frame: 'icrs', epoch: 'J2000', reference: "https://simbad.cds.unistra.fr/simbad/sim-id?Ident=M%2087" },
      observation: {
        kind: 'measured-distance', method: 'other', frame: 'geocentric', association: 'proxy',
        distance: { value: 16.8, unit: 'Mpc' },
        measurementInterval: { lower: { value: 16, unit: 'Mpc' }, upper: { value: 17.6, unit: 'Mpc' } },
        provenance: { reference: "https://doi.org/10.3847/2041-8213/ab0ec7", measuredFor: "M87 stellar population distance" },
      },
    },
  },
  {
    destinationId: "l-v15-jo206", kind: 'single', target: {
      subject: "GASP JO206 galaxy nucleus",
      sightline: { raDeg: 318.447542, decDeg: 2.476528, frame: 'icrs', epoch: 'J2000', reference: "https://doi.org/10.3847/1538-4357/acc5ee" },
      observation: {
        kind: 'observed-redshift', method: 'spectroscopic', frame: 'as-published', association: 'direct',
        redshift: 0.0513, peculiarVelocityKmS: 575,
        provenance: { reference: "https://doi.org/10.3847/1538-4357/acc5ee", measuredFor: "GASP JO206 galaxy nucleus" },
      },
    },
  },
  { destinationId: "l-v16-snr0509", kind: 'single', target: {
    subject: "SNR 0509-67.5 remnant",
    sightline: { raDeg: 77.379167, decDeg: -67.521667, frame: 'icrs', epoch: 'J2000', reference: "https://simbad.harvard.edu/simbad/sim-id?Ident=SNR%20B0509-67.5" },
    observation: { kind: 'measured-distance', method: 'eclipsing-binary', frame: 'geocentric', association: 'proxy',
      distance: { value: 49.59, unit: 'kpc' },
      measurementInterval: { lower: { value: 49.04, unit: 'kpc' }, upper: { value: 50.14, unit: 'kpc' } },
      provenance: { reference: "https://doi.org/10.1038/s41586-019-0999-4", measuredFor: "LMC eclipsing-binary mean" },
    },
  } },
  { destinationId: "l-v12-n49", kind: 'single', target: {
    subject: "N49 remnant field",
    sightline: { raDeg: 81.501667, decDeg: -66.083889, frame: 'icrs', epoch: 'J2000', reference: "https://simbad.harvard.edu/simbad/sim-id?Ident=SNR%20J052559-660453" },
    observation: { kind: 'measured-distance', method: 'eclipsing-binary', frame: 'geocentric', association: 'proxy',
      distance: { value: 49.59, unit: 'kpc' },
      measurementInterval: { lower: { value: 49.04, unit: 'kpc' }, upper: { value: 50.14, unit: 'kpc' } },
      provenance: { reference: "https://doi.org/10.1038/s41586-019-0999-4", measuredFor: "LMC eclipsing-binary mean" },
    },
  } },
  { destinationId: "l-v13-snr0540", kind: 'single', target: {
    subject: "SNR 0540 pulsar-wind field, PSR B0540-69",
    sightline: { raDeg: 85.046667, decDeg: -69.331722, frame: 'icrs', epoch: 'J2000', reference: "https://simbad.harvard.edu/simbad/sim-id?Ident=PSR%20B0540-69" },
    observation: { kind: 'measured-distance', method: 'eclipsing-binary', frame: 'geocentric', association: 'proxy',
      distance: { value: 49.59, unit: 'kpc' },
      measurementInterval: { lower: { value: 49.04, unit: 'kpc' }, upper: { value: 50.14, unit: 'kpc' } },
      provenance: { reference: "https://doi.org/10.1038/s41586-019-0999-4", measuredFor: "LMC eclipsing-binary mean" },
    },
  } },
  { destinationId: "l-v13-e0102", kind: 'single', target: {
    subject: "SNR 1E 0102.2-7219",
    sightline: { raDeg: 16.005, decDeg: -72.0312, frame: 'icrs', epoch: 'J2000', reference: "https://simbad.harvard.edu/simbad/sim-id?Ident=SNR%20B0102-72.3" },
    observation: { kind: 'measured-distance', method: 'eclipsing-binary', frame: 'geocentric', association: 'proxy',
      distance: { value: 62.44, unit: 'kpc' },
      measurementInterval: { lower: { value: 61.504, unit: 'kpc' }, upper: { value: 63.376, unit: 'kpc' } },
      provenance: { reference: "https://arxiv.org/abs/2010.08754", measuredFor: "SMC eclipsing-binary mean" },
    },
  } },
  { destinationId: "l-v12-wlm", kind: 'single', target: {
    subject: "WLM dwarf galaxy",
    sightline: { raDeg: 0.49125, decDeg: -15.463889, frame: 'icrs', epoch: 'J2000', reference: "https://simbad.harvard.edu/simbad/sim-id?Ident=MCG-03-01-015" },
    observation: { kind: 'measured-distance', method: 'standard-candle', frame: 'geocentric', association: 'direct',
      distance: { value: 0.98, unit: 'Mpc' },
      measurementInterval: { lower: { value: 0.93, unit: 'Mpc' }, upper: { value: 1.03, unit: 'Mpc' } },
      provenance: { reference: "https://ui.adsabs.harvard.edu/abs/2016ApJ...816L..14L/abstract", measuredFor: "WLM dwarf galaxy" },
    },
  } },
  { destinationId: "galaxy:g19", kind: 'single', target: {
    subject: "M81 nucleus",
    sightline: { raDeg: 148.888219, decDeg: 69.065295, frame: 'icrs', epoch: 'J2000', reference: "https://simbad.harvard.edu/simbad/sim-id?Ident=M%2081" },
    observation: { kind: 'measured-distance', method: 'standard-candle', frame: 'geocentric', association: 'direct',
      distance: { value: 3.63, unit: 'Mpc' },
      measurementInterval: { lower: { value: 3.29, unit: 'Mpc' }, upper: { value: 3.97, unit: 'Mpc' } },
      provenance: { reference: "https://scixplorer.org/abs/1994ApJ...427..628F/abstract", measuredFor: "M81 nucleus" },
    },
  } },
  { destinationId: "l-v13-s26", kind: 'single', target: {
    subject: "S26 central radio source",
    sightline: { raDeg: 359.501125, decDeg: -32.556139, frame: 'icrs', epoch: 'J2000', reference: "https://academic.oup.com/mnras/article/427/2/956/977856" },
    observation: { kind: 'measured-distance', method: 'standard-candle', frame: 'geocentric', association: 'proxy',
      distance: { value: 3.44, unit: 'Mpc' },
      measurementInterval: { lower: { value: 3.29, unit: 'Mpc' }, upper: { value: 3.59, unit: 'Mpc' } },
      provenance: { reference: "https://araucaria.camk.edu.pl/index.php/distances-target/", measuredFor: "NGC 7793 Cepheid distance" },
    },
  } },
  {
    destinationId: "l-sn1987a", kind: 'single', target: {
      subject: "SN 1987A geometric ring distance", sightline: { raDeg: 83.866618, decDeg: -69.269754, frame: 'icrs', epoch: 'J2000',
        reference: "https://simbad.harvard.edu/simbad/sim-id?Ident=SN%201987A" },
      observation: {
        kind: 'measured-distance', method: 'other', frame: 'geocentric', association: 'direct',
        distance: { value: 51.4, unit: 'kpc' },
        measurementInterval: { lower: { value: 50.2, unit: 'kpc' }, upper: { value: 52.6, unit: 'kpc' } },
        provenance: { reference: "https://arxiv.org/abs/astro-ph/0309416", measuredFor: "SN 1987A geometric ring distance" },
      },
    },
  },
  {
    destinationId: "l-v13-sn1993j", kind: 'single', target: {
      subject: "SN 1993J expanding radio shock", sightline: { raDeg: 148.853228, decDeg: 69.020473, frame: 'icrs', epoch: 'J2000',
        reference: "https://simbad.harvard.edu/simbad/sim-id?Ident=SN%201993J" },
      observation: {
        kind: 'measured-distance', method: 'other', frame: 'geocentric', association: 'direct',
        distance: { value: 3.96, unit: 'Mpc' },
        measurementInterval: { lower: { value: 3.67, unit: 'Mpc' }, upper: { value: 4.25, unit: 'Mpc' } },
        provenance: { reference: "https://arxiv.org/abs/0707.0881", measuredFor: "SN 1993J expanding radio shock" },
      },
    },
  },
  {
    destinationId: "l-v13-frb20200120e", kind: 'single', target: {
      subject: "FRB 20200120E EVN localisation", sightline: { raDeg: 149.4779139583, decDeg: 68.8169035833, frame: 'icrs', epoch: 'J2000',
        reference: "https://arxiv.org/abs/2105.11445" },
      observation: {
        kind: 'measured-distance', method: 'other', frame: 'geocentric', association: 'proxy',
        distance: { value: 3.63, unit: 'Mpc' },
        measurementInterval: { lower: { value: 3.29, unit: 'Mpc' }, upper: { value: 3.97, unit: 'Mpc' } },
        provenance: { reference: "https://scixplorer.org/abs/1994ApJ...427..628F/abstract", measuredFor: "M81 Cepheid distance through the [PR95] 30244 globular cluster association" },
      },
    },
  },
  {
    destinationId: "l-v15-ngc1569", kind: 'single', target: {
      subject: "NGC 1569 nucleus", sightline: { raDeg: 67.704417, decDeg: 64.847944, frame: 'icrs', epoch: 'J2000',
        reference: "https://simbad.harvard.edu/simbad/sim-id?Ident=NGC%201569" },
      observation: {
        kind: 'measured-distance', method: 'other', frame: 'geocentric', association: 'direct',
        distance: { value: 2.96, unit: 'Mpc' },
        measurementInterval: { lower: { value: 2.74, unit: 'Mpc' }, upper: { value: 3.18, unit: 'Mpc' } },
        provenance: { reference: "https://doi.org/10.1088/0004-6256/143/5/117", measuredFor: "NGC 1569 nucleus" },
      },
    },
  },
  {
    destinationId: "l-v13-ngc4631", kind: 'single', target: {
      subject: "NGC 4631 nucleus", sightline: { raDeg: 190.533375, decDeg: 32.5415, frame: 'icrs', epoch: 'J2000',
        reference: "https://simbad.harvard.edu/simbad/sim-id?Ident=NGC%204631" },
      observation: {
        kind: 'measured-distance', method: 'other', frame: 'geocentric', association: 'direct',
        distance: { value: 7.46, unit: 'Mpc' },
        measurementInterval: { lower: { value: 6.96, unit: 'Mpc' }, upper: { value: 7.96, unit: 'Mpc' } },
        provenance: { reference: "https://academic.oup.com/view-large/16587705", measuredFor: "NGC 4631 nucleus" },
      },
    },
  },
  {
    destinationId: "l-v15-ic3418", kind: 'single', target: {
      subject: "IC 3418 dwarf galaxy and stripping field", sightline: { raDeg: 187.432996, decDeg: 11.404686, frame: 'icrs', epoch: 'J2000',
        reference: "https://doi.org/10.1088/0004-637X/780/2/119" },
      observation: {
        kind: 'measured-distance', method: 'other', frame: 'geocentric', association: 'proxy',
        distance: { value: 17, unit: 'Mpc' },
        provenance: { reference: "https://doi.org/10.1088/0004-637X/780/2/119", measuredFor: "Virgo membership, adopted distance" },
      },
    },
  },
  {
    destinationId: "l-v12-m60ucd1", kind: 'single', target: {
      subject: "M60-UCD1 compact galaxy", sightline: { raDeg: 190.89987, decDeg: 11.534639, frame: 'icrs', epoch: 'J2000',
        reference: "https://simbad.harvard.edu/simbad/sim-id?Ident=NAME%20M60-UCD1" },
      observation: {
        kind: 'measured-distance', method: 'other', frame: 'geocentric', association: 'proxy',
        distance: { value: 16.5, unit: 'Mpc' },
        provenance: { reference: "https://arxiv.org/abs/1409.4769", measuredFor: "M60 host, adopted distance" },
      },
    },
  },
  {
    destinationId: "l-v14-df2", kind: 'single', target: {
      subject: "NGC 1052-DF2 stellar body", sightline: { raDeg: 40.445, decDeg: -8.402583, frame: 'icrs', epoch: 'J2000',
        reference: "https://doi.org/10.1051/0004-6361/202452446" },
      observation: {
        kind: 'measured-distance', method: 'other', frame: 'geocentric', association: 'direct',
        distance: { value: 21.7, unit: 'Mpc' },
        measurementInterval: { lower: { value: 20.5, unit: 'Mpc' }, upper: { value: 22.9, unit: 'Mpc' } },
        provenance: { reference: "https://arxiv.org/abs/2606.05144", measuredFor: "NGC 1052-DF2 stellar body" },
      },
    },
  },
  {
    destinationId: "l-v12-m77", kind: 'single', target: {
      subject: "M77 (NGC 1068) nucleus", sightline: { raDeg: 40.669622, decDeg: -0.013294, frame: 'icrs', epoch: 'J2000',
        reference: "https://simbad.harvard.edu/simbad/sim-id?Ident=M%2077" },
      observation: {
        kind: 'measured-distance', method: 'other', frame: 'geocentric',
        association: 'proxy', distance: { value: 14.4, unit: 'Mpc' },
        provenance: { reference: "https://arxiv.org/abs/1811.05273", measuredFor: "Adopted NGC 1068 distance in Bland-Hawthorn et al.; the cone depth is unmeasured" },
      },
    },
  },
  {
    destinationId: "l-v15-leda074886", kind: 'single', target: {
      subject: "LEDA 074886 dwarf galaxy", sightline: { raDeg: 55.18, decDeg: -18.645278, frame: 'icrs', epoch: 'J2000',
        reference: "https://simbad.harvard.edu/simbad/sim-id?Ident=LEDA%20074886" },
      observation: {
        kind: 'measured-distance', method: 'other', frame: 'geocentric',
        association: 'proxy', distance: { value: 21, unit: 'Mpc' },
        provenance: { reference: "https://doi.org/10.1088/0004-637X/750/2/121", measuredFor: "NGC 1407 association and adopted distance" },
      },
    },
  },
  {
    destinationId: "l-v15-holmberg2x1", kind: 'single', target: {
      subject: "Holmberg II X-1 X-ray and optical field", sightline: { raDeg: 124.870792, decDeg: 70.705389, frame: 'icrs', epoch: 'J2000',
        reference: "https://simbad.harvard.edu/simbad/sim-id?Ident=%5BSST2011%5D%20J081929.00%2B704219.3" },
      observation: {
        kind: 'measured-distance', method: 'other', frame: 'geocentric',
        association: 'proxy', distance: { value: 3.39, unit: 'Mpc' },
        measurementInterval: { lower: { value: 3.19, unit: 'Mpc' }, upper: { value: 3.59, unit: 'Mpc' } },
        provenance: { reference: "https://iopscience.iop.org/article/10.1086/422338/pdf", measuredFor: "Holmberg II host" },
      },
    },
  },
  {
    destinationId: "l-v12-ic342", kind: 'single', target: {
      subject: "IC 342 nucleus", sightline: { raDeg: 56.702142, decDeg: 68.096106, frame: 'icrs', epoch: 'J2000',
        reference: "https://simbad.harvard.edu/simbad/sim-id?Ident=IC%20342" },
      observation: {
        kind: 'measured-distance', method: 'standard-candle', frame: 'geocentric',
        association: 'direct', distance: { value: 3.28, unit: 'Mpc' },
        measurementInterval: { lower: { value: 3.01, unit: 'Mpc' }, upper: { value: 3.55, unit: 'Mpc' } },
        provenance: { reference: "https://doi.org/10.1086/341649", measuredFor: "IC 342 Cepheids with extinction correction" },
      },
    },
  },
];
