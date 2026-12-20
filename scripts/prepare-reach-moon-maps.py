"""Build the bundled Mimas, Phobos, Deimos and Triton maps from their original downloads.

Usage: python scripts/prepare-reach-moon-maps.py <folder with the originals> [width]

Every map is equirectangular and centred on longitude 0. Changes made to the originals, all in linear light:
- resized, and brightness scaled so that the moons keep a believable order of brightness next to their neighbours;
- Triton only: the printed 30 degree grid is removed, the exaggerated colour is reduced, and the area that
  Voyager 2 never saw is filled with one plain tone, the mean of the observed area, blended in over 14 degrees.
No surface detail is added to any map.
"""
import hashlib, sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt

Image.MAX_IMAGE_PIXELS = None
OUT = Path(__file__).resolve().parent.parent / 'public' / 'textures'
MAPS = {  # output: original, its SHA-256, brightness
    'reach-mimas-cassini.jpg': ('mimas-cassini-2017-global.jpg', '0e68f1e0da35d8541172c7f4fd232f7ddbb91b859352d0937377d9583cb8e398', 1.5),
    'reach-phobos-stooke.jpg': ('phobos-pds-stooke-viking-mro-cyl.jpg', 'd7f2d96f63076bc0150779e9dca7fdec2f1acff94d275602dbc3eaf75524b743', 0.5),
    'reach-deimos-stooke.jpg': ('deimos-pds-stooke-viking-mro-cyl.jpg', '90ff4ac7f23ece9255774cf72f9ed9ca5be861d9f2aa136977fc2d460141ad6d', 0.5),
    'reach-triton-voyager.jpg': ('triton-nasa-PIA18668.jpg', 'eabcd1c5e4170a271d09cd4a525e838063f470ec88844265f916f42b8dfbd2cc', 1.1),
}
LUMA = np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)
TRITON_COLOUR = 0.25      # share of the original colour difference that is kept
TRITON_TONE = np.array([1.05, 0.985, 0.94], dtype=np.float32)   # pale pinkish white balance
FEATHER_DEGREES = 14


def linear(image):
    a = np.asarray(image.convert('RGB'), dtype=np.float32) / 255
    return np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4).astype(np.float32)


def encoded(a):
    a = np.clip(a, 0, 1)
    return Image.fromarray(np.uint8(np.where(a <= 0.0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - 0.055) * 255 + 0.5))


def resize(a, size):
    return np.stack([np.asarray(Image.fromarray(a[..., c]).resize(size, Image.Resampling.LANCZOS))
                     for c in range(a.shape[2])], axis=-1)


def remove_grid(a):
    """The grid is one pixel wide. Replace each line, and a pixel on either side, from its neighbours."""
    grey = a.mean(axis=2)
    for axis in (1, 0):
        n = a.shape[axis]
        line = grey.mean(axis=1 - axis) if axis else grey.mean(axis=1)
        for k in range(1, 12 if axis else 6):
            guess = round(k * n / (12 if axis else 6))
            at = guess - 4 + int(np.argmin(line[guess - 4:guess + 5]))
            view = a if axis else a.swapaxes(0, 1)
            left, right = view[:, at - 2].copy(), view[:, at + 2].copy()
            for i, t in ((-1, 0.25), (0, 0.5), (1, 0.75)):
                view[:, at + i] = left * (1 - t) + right * t


def triton(a, size):
    remove_grid(a)
    seen = (a.max(axis=2) > 0.0015).astype(np.float32)
    # Only the area joined to the north edge was not observed; dark pixels elsewhere are real.
    seen = np.maximum.accumulate(seen, axis=0)
    weight = resize(seen[..., None], size)
    a = resize(a * seen[..., None], size) / np.maximum(weight, 0.05)
    h, w = a.shape[:2]
    known = weight[..., 0] > 0.98
    latitude = np.radians(90 - (np.arange(h) + 0.5) * 180 / h)
    area = np.cos(latitude)[:, None] * known
    a *= (a @ LUMA * area).sum() / (a * area[..., None]).sum(axis=(0, 1))    # remove the overall green cast
    luma = (a @ LUMA)[..., None]
    a = (luma + (a - luma) * TRITON_COLOUR) * TRITON_TONE
    wide = np.concatenate([known, known, known], axis=1)
    inside = distance_transform_edt(wide)[:, w:2 * w] * 180 / h
    tone = (a * area[..., None]).sum(axis=(0, 1)) / area.sum()
    k = np.clip((inside - 0.5) / FEATHER_DEGREES, 0, 1)
    k = (k * k * (3 - 2 * k))[..., None]
    print('  unobserved share of the surface', round(1 - float(area.sum() / (np.cos(latitude).sum() * w)), 3))
    return tone * (1 - k) + a * k


def main():
    sources, width = Path(sys.argv[1]), int(sys.argv[2]) if len(sys.argv) > 2 else 3072
    for name, (source, digest, gain) in MAPS.items():
        path = sources / source
        actual = hashlib.sha256(path.read_bytes()).hexdigest()
        if actual != digest:
            raise SystemExit(f'{source}: unexpected file, SHA-256 {actual}')
        size = (width, width // 2)
        a = linear(Image.open(path))
        a = triton(a, size) if 'triton' in name else resize(a, size)
        out = OUT / name
        encoded(a * gain).save(out, quality=90, subsampling=0, optimize=True, progressive=True)
        print(name, width, out.stat().st_size, hashlib.sha256(out.read_bytes()).hexdigest())


main()
