"""Optional developer acquisition. Horizons is never contacted by playback."""
import argparse
import base64
from hashlib import sha256
import json
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen

TARGETS = {'vesta': '4;', 'ceres': '1;', 'halley': 'DES=1P;CAP', 'comet-67p': 'DES=67P;CAP',
           'haumea': '136108;', 'makemake': '136472;', 'arrokoth': '486958;', 'eris': '136199;'}
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('sources', type=Path, help='Local folder for archived responses and SPK inputs')
parser.add_argument('--contact', help='Email or project contact URL for a fresh Horizons request')
args = parser.parse_args()
root = args.sources
root.mkdir(parents=True, exist_ok=True)
for name, command in TARGETS.items():
    path = root / f'{name}-horizons.json'
    params = dict(format='json', COMMAND=f"'{command}'", EPHEM_TYPE='SPK',
                  START_TIME="'2019-12-31'", STOP_TIME="'2050-01-02'")
    url = 'https://ssd.jpl.nasa.gov/api/horizons.api?' + urlencode(params)
    try:
        if not path.exists():
            if not args.contact:
                raise ValueError('Supply the archived response or --contact for a fresh query')
            request = Request(url, headers={'User-Agent': f'Reach-Ephemeris/4G ({args.contact})'})
            with urlopen(request, timeout=55) as response:
                path.write_bytes(response.read())
        response = json.loads(path.read_bytes())
        data = base64.b64decode(''.join(response['spk'].split()), validate=True)
        if (not data.startswith(b'DAF/SPK') or response['signature']['source'] != 'NASA/JPL Horizons API'
                or response['signature']['version'] != '1.2'):
            raise ValueError(f'{name}: invalid SPK response')
        (root / f'{name}.bsp').write_bytes(data)
        print(name, response['spk_file_id'], len(data), sha256(data).hexdigest(), url, flush=True)
    except (OSError, ValueError, KeyError) as error:
        raise SystemExit(f"{name}: {error}") from error
