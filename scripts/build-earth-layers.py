"""Derive the Reach Earth cloud and city-light maps from NASA GIBS imagery (REACH-V18-VISUAL-01).

Usage: python scripts/build-earth-layers.py <source-folder> <output-folder>

Sources (8192x4096 PNG, EPSG:4326, whole globe) from
https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi (WMS 1.1.1 GetMap):
  n20.png    VIIRS_NOAA20_CorrectedReflectance_TrueColor  TIME=2024-03-20
  snpp.png   VIIRS_SNPP_CorrectedReflectance_TrueColor    TIME=2024-03-20
  night.png  VIIRS_Black_Marble
The clear-sky reference is the bundled January Blue Marble map. The equinox date gives daylight at both poles.
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, maximum_filter, percentile_filter, zoom

Image.MAX_IMAGE_PIXELS = None
src, out = Path(sys.argv[1]), Path(sys.argv[2])
H, W = 4096, 8192
MODE = ['nearest', 'wrap']


def load(name):
    return np.asarray(Image.open(src / name).convert('RGB'), np.float32) / 255


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


clear = Image.open(Path(__file__).parent.parent / 'public/textures/reach-earth-bmng-2k.jpg').convert('RGB')
clear = np.asarray(clear.resize((W, H), Image.BICUBIC), np.float32) / 255
ocean = gaussian_filter(((clear[..., 2] - clear[..., 0] > .03) & (clear.mean(-1) < .30)).astype(np.float32), 3, mode=MODE)
ground = clear.min(-1)
lat = np.abs(np.linspace(90, -90, H, dtype=np.float32))[:, None]


def satellite(name):
    """Whiteness (cloud reflectance), sun-glint veil and validity of one satellite's day."""
    rgb = load(name)
    valid = (rgb.max(-1) > 1 / 255).astype(np.float32)
    white = rgb.min(-1)
    # The veil is the smooth floor of the ocean brightness. Clouds are structured, so they survive a low percentile.
    step = 16
    floor = percentile_filter(white[::step, ::step], 12, size=(9, 5), mode='wrap')
    floor = zoom(gaussian_filter(floor, 1.2, mode=MODE), step, order=1)
    veil = floor * ocean * (1 - smooth(38, 50, lat))
    return white, veil, valid


wa, va, ka = satellite('n20.png')
wb, vb, kb = satellite('snpp.png')
# Each satellite's glint falls between the other's orbits: prefer the one with less veil, and fill missing swaths.
prefer = smooth(-.03, .03, gaussian_filter(vb - va, 40, mode=MODE))
hole_a, hole_b = (smooth(.0, .5, gaussian_filter(1 - k, 5, mode=MODE)) for k in (ka, kb))
prefer = np.where(hole_a + hole_b > 0, np.clip(prefer * (1 - hole_a) + hole_b * (1 - hole_a), 0, 1), prefer)
white = wa * prefer + wb * (1 - prefer)
veil = va * prefer + vb * (1 - prefer)
missing = np.minimum(hole_a, hole_b)

# Shores, shelves and bright ground beside water: take the brightest clear surface nearby, so coasts leave no outline.
shore = smooth(0, .12, gaussian_filter((ocean > .5).astype(np.float32), 7, mode=MODE)) * (ocean < .9) + 0
near_land = smooth(.02, .3, gaussian_filter((ocean < .5).astype(np.float32), 9, mode=MODE))
bright = gaussian_filter(maximum_filter(ground, size=17, mode='wrap'), 4, mode=MODE)
base = np.where(ocean > .5, .08 + near_land * np.clip(bright + .10, .08, .62), ground + .07)
base = np.maximum(base, np.maximum(shore * np.clip(bright + .10, 0, .62), veil * 1.3 + .02 * (veil > .03)))
cloud = np.clip((white - base) / np.maximum(.93 - base, .12), 0, 1)
# Snow and bright sand cannot be told from cloud: the day map already shows them.
cloud *= 1 - .75 * smooth(.42, .75, ground)
# Sea ice and the polar night edge: ease to a clear pole before the data ends.
cloud = cloud * (1 - smooth(66, 83, lat)) * (1 - missing)
# Close the antimeridian, where the day changes.
n = 96
ramp = np.linspace(.5, 0, n, dtype=np.float32)[None, :]
left, right = cloud[:, :n].copy(), cloud[:, -n:].copy()
cloud[:, :n] = left * (1 - ramp) + right[:, ::-1] * ramp
cloud[:, -n:] = right * (1 - ramp[:, ::-1]) + left[:, ::-1] * ramp[:, ::-1]
cloud = Image.fromarray((np.clip(cloud, 0, 1) * 255 + .5).astype(np.uint8)).resize((6144, 3072), Image.LANCZOS)
cloud.save(out / 'reach-earth-clouds-viirs.jpg', quality=84, optimize=True)

# City lights: the Black Marble backdrop is a blue-tinted land map. Lights are the warm excess over it.
night = load('night.png')
glow = np.clip(night[..., 0] - np.maximum(night[..., 2] * .62, .045), 0, 1)
glow = np.clip(glow * 1.35 - .02, 0, 1)
glow = glow.reshape(H // 2, 2, W // 2, 2)
glow = np.sqrt((glow ** 2).mean((1, 3)))
Image.fromarray((np.clip(glow, 0, 1) * 255 + .5).astype(np.uint8)).save(out / 'reach-earth-lights-viirs.jpg', quality=90, optimize=True)
