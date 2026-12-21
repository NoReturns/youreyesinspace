"""Clip original NAIF ICRF position coefficients with no refit or extrapolation."""
import argparse
from datetime import datetime, timezone
from hashlib import file_digest, sha256
import json
from pathlib import Path
from math import floor

import numpy as np
from jplephem.spk import SPK
import spiceypy as spice
from urllib.parse import urlencode

NAIF = 'https://naif.jpl.nasa.gov/pub/naif/generic_kernels/spk/'
SOURCES = {
    'de440s.bsp': (NAIF + 'planets/de440s.bsp', [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 199, 299, 301, 399]),
    'mar099s.bsp': (NAIF + 'satellites/mar099s.bsp', [401, 402, 499]),
    'jup365.bsp': (NAIF + 'satellites/jup365.bsp', [501, 502, 503, 504, 599]),
    'sat441.bsp': (NAIF + 'satellites/sat441.bsp', [601, 602, 603, 604, 605, 606, 608, 699]),
    'ura111l.bsp': (NAIF + 'satellites/a_old_versions/ura111l.bsp', [701, 702, 703, 704, 705, 799]),
    'nep097.bsp': (NAIF + 'satellites/nep097.bsp', [801, 899]),
    'plu060.bsp': (NAIF + 'satellites/plu060.bsp', [901, 999]),
}
START = (datetime(2020, 1, 1, tzinfo=timezone.utc).timestamp() - 946728000)
END = (datetime(2050, 1, 1, tzinfo=timezone.utc).timestamp() - 946728000)
SMALL_BODIES = {
    'vesta': (20000004, '4;'), 'ceres': (20000001, '1;'), 'halley': (1000036, 'DES=1P;CAP'),
    'comet-67p': (1000012, 'DES=67P;CAP'), 'haumea': (20136108, '136108;'),
    'makemake': (20136472, '136472;'), 'arrokoth': (20486958, '486958;'), 'eris': (20136199, '136199;'),
}


def digest(path):
    with path.open('rb') as stream:
        return file_digest(stream, 'sha256').hexdigest()


def verify_source(path, lock, register):
    checksum = digest(path)
    if not register and (lock.get(path.name) or {}).get('sha256') != checksum:
        raise ValueError(f'Source SHA-256 mismatch: {path.name}')
    return checksum


def fit_small_body(path, target):
    """Fit position-only records and test separate epochs including record seams."""
    step = 16 * 86400
    terms = 13
    x = np.cos(np.pi * (np.arange(terms) + 0.5) / terms)
    inspect = np.linspace(-1., 1., 9)
    kernel = SPK.open(path)
    try:
        if not kernel.segments or any(s.center != 10 or s.target != target or s.data_type != 21 or s.frame != 1
                                      for s in kernel.segments):
            raise ValueError(f'Unexpected Horizons source segments for {target}')
    finally:
        kernel.close()
    spice.furnsh(str(path))
    try:
        def positions(grid):
            epochs = (mid[:, None] + grid * (step / 2)).ravel()
            positions, _ = spice.spkpos(str(target), epochs, 'J2000', 'NONE', 'SUN')
            return np.asarray(positions).reshape(len(mid), len(grid), 3)
        # The final record's evaluation nodes must remain inside source coverage.
        # Use a common integral number of equal records spanning exactly START..END.
        count = int(np.ceil((END - START) / step))
        step = (END - START) / count
        mid = START + (np.arange(count) + 0.5) * step
        design = np.polynomial.chebyshev.chebvander(x, terms - 1)
        coefficients = np.einsum('ki,nic->nck', np.linalg.inv(design), positions(x))
        interpolated = np.einsum('ik,nck->nic', np.polynomial.chebyshev.chebvander(inspect, terms - 1), coefficients)
        residual = np.linalg.norm(interpolated - positions(inspect), axis=2)
        worst = float(residual.max())
        if not np.isfinite(worst) or worst > 1.0:
            raise ValueError(f'{target}: source reproduction error {worst:.6g} km')
    finally:
        spice.unload(str(path))
    return step, terms, coefficients, worst


def pack(sources, output, lock, register):
    binary = bytearray()
    tracks = {}
    provenance = {}
    for filename, (url, targets) in SOURCES.items():
        path = sources / filename
        checksum = verify_source(path, lock, register)
        kernel = SPK.open(path)
        try:
            for target in targets:
                candidates = [s for s in kernel.segments if s.target == target and s.frame == 1
                              and s.start_second <= START and s.end_second >= END]
                if len(candidates) != 1:
                    raise ValueError(f'{filename}: expected one covering J2000 segment for {target}')
                segment = candidates[0]
                components = {2: 3, 3: 6}[segment.data_type]
                init, step, size, count = segment.daf.read_array(segment.end_i - 3, segment.end_i)
                size, count = int(size), int(count)
                degree = (size - 2) // components
                first = floor((START - init) / step)
                last = min(count - 1, floor((END - init) / step))
                values = segment.daf.map_array(segment.start_i + first * size,
                                               segment.start_i + (last + 1) * size - 1)
                records = values.reshape(-1, size)
                expected_midpoints = init + (np.arange(first, last + 1) + 0.5) * step
                if not (np.all(records[:, 0] == expected_midpoints) and np.all(records[:, 1] == step / 2)):
                    raise ValueError(f'{target}: invalid record times')
                coefficients = records[:, 2:2 + 3 * degree]
                if not np.all(np.isfinite(coefficients)):
                    raise ValueError(f'{target}: invalid coefficients')
                tracks[target] = dict(centre=segment.center, first=float(init + first * step),
                                      step=float(step), count=len(records), terms=degree,
                                      offset=len(binary), source=filename)
                binary.extend(coefficients.astype('<f8').tobytes())
        finally:
            kernel.close()
        provenance[filename] = dict(url=url, sha256=checksum, bytes=path.stat().st_size)
        print(filename, len(binary), flush=True)
    for name, (target, command) in SMALL_BODIES.items():
        path = sources / f'{name}.bsp'
        checksum = verify_source(path, lock, register)
        step, terms, coefficients, worst = fit_small_body(path, target)
        tracks[target] = dict(centre=10, first=START, step=step, count=len(coefficients),
                              terms=terms, offset=len(binary), source=path.name)
        binary.extend(coefficients.astype('<f8').tobytes())
        params = dict(format='json', COMMAND=f"'{command}'", EPHEM_TYPE='SPK',
                      START_TIME="'2019-12-31'", STOP_TIME="'2050-01-02'")
        provenance[path.name] = dict(url='https://ssd.jpl.nasa.gov/api/horizons.api?' + urlencode(params),
                                     sha256=checksum, bytes=path.stat().st_size, fitMaxKm=worst)
        print(path.name, 'fit maximum km', worst, flush=True)
    output.mkdir(parents=True, exist_ok=True)
    (output / 'positions.bin').write_bytes(binary)
    manifest = dict(schema=1, start=START, end=END, sha256=sha256(binary).hexdigest(),
                    bytes=len(binary), tracks=tracks)
    (output / 'index.json').write_text(json.dumps(manifest, indent=2) + '\n', encoding='utf-8', newline='\n')
    return provenance


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('sources', type=Path)
    parser.add_argument('output', type=Path)
    parser.add_argument('lock', type=Path)
    parser.add_argument('--register-source-hashes', action='store_true')
    args = parser.parse_args()
    register = args.register_source_hashes
    if register and args.lock.exists():
        parser.error('write reviewed new source hashes to a different lock file')
    source_lock = {} if register else json.loads(args.lock.read_text(encoding='utf-8'))
    provenance = pack(args.sources, args.output, source_lock, register)
    if register:
        args.lock.write_text(json.dumps(provenance, indent=2) + '\n', encoding='utf-8', newline='\n')
