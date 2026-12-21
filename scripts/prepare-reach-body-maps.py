"""Build the bundled body maps from their original downloads.

Usage: python scripts/prepare-reach-body-maps.py <folder with the originals> [more folders...]
Each original is taken from the first folder that holds it.

Every map is equirectangular and centred on longitude 0. Changes made to the originals, all in linear light:
- resized, and brightness scaled so that the moons keep a believable order of brightness next to their neighbours;
- Triton only: the printed 30 degree grid is removed, the exaggerated colour is reduced, and the area that
  Voyager 2 never saw is filled with one plain tone, the mean of the observed area, blended in over 14 degrees;
- Mercury, Callisto and Ganymede: small areas without data near the poles get the same kind of plain tone. On Mercury
  that includes a burnt-out strip at the south pole;
- Ganymede only: the colour is reduced to about a third and smoothed, because the source colours only some of its images, with hard edges;
- those three: the brightest spots are compressed instead of clipped;
- Miranda, Ariel, Umbriel, Titania, Oberon (Voyager 2, 1986) and Charon (New Horizons, 2015): the area never
  photographed in sunlight is one plain tone, the mean of the observed area, blended in over 14 degrees as on Triton.
  For the Uranian moons that is the northern half or more; for Charon the far south. Brightness is scaled so that the
  observed area keeps the order of the moons' albedos, and the brightest spots are compressed instead of clipped.
No surface detail is added to any map.
"""
import hashlib, sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter, label

Image.MAX_IMAGE_PIXELS = None
OUT = Path(__file__).resolve().parent.parent / 'public' / 'textures'
MAPS = {  # output: original, its SHA-256, brightness
    'reach-mimas-cassini.jpg': ('mimas-cassini-2017-global.jpg', '0e68f1e0da35d8541172c7f4fd232f7ddbb91b859352d0937377d9583cb8e398', 1.5),
    'reach-phobos-stooke.jpg': ('phobos-pds-stooke-viking-mro-cyl.jpg', 'd7f2d96f63076bc0150779e9dca7fdec2f1acff94d275602dbc3eaf75524b743', 0.5),
    'reach-deimos-stooke.jpg': ('deimos-pds-stooke-viking-mro-cyl.jpg', '90ff4ac7f23ece9255774cf72f9ed9ca5be861d9f2aa136977fc2d460141ad6d', 0.5),
    'reach-mercury-messenger.jpg': ('mercury-nasa-PIA15063.jpg', 'f633fe2fc51656a9c5198cd34eaaf1fa5e5ae77c05461e012e19f4e14faa9f1f', 4.0),
    'reach-callisto-usgs.jpg': ('callisto-usgs-voyager-galileo-1km.tif', 'e1f0bd2e0e05de605d067d6b5f5ededddaf31ca6c064562a1ca770f15a7dbaa3', 4.0),
    'reach-ganymede-usgs.jpg': ('ganymede-usgs-voyager-galileo-color-1435m.tif', 'da47087e75bc530456d8206d5100ad3c687706353700b0cb44a8400957005a33', 1.5),
    'reach-triton-voyager.jpg': ('triton-nasa-PIA18668.jpg', 'eabcd1c5e4170a271d09cd4a525e838063f470ec88844265f916f42b8dfbd2cc', 1.1),
    'reach-miranda-voyager.jpg': ('miranda-jpl-voyager.jpg', 'de6fab3acb9a68bcbe59b3ac0c5b985b63c5b5bf6b75b142f4749cb6eadfca36', 1.45),
    'reach-ariel-voyager.jpg': ('ariel-jpl-voyager.jpg', '88e21bc6094ddd3821a58dd9552d5d8496ca7b3e69925ad5085cd561e8500c16', 2.5),
    'reach-umbriel-voyager.jpg': ('umbriel-jpl-voyager.jpg', 'fbca608955c27872c6276aa17c35b9ac7c81040614b1849b864e9ffd08e943f1', 0.85),
    'reach-titania-voyager.jpg': ('titania-jpl-voyager.jpg', 'cde4432380f44d2cda56c0059ae8ad44b7029bc930aefadf2cbac91379dd41e7', 0.9),
    'reach-oberon-voyager.jpg': ('oberon-jpl-voyager.jpg', 'ed29842e1b1fb96ee9626a62d4ee7bbf53756997ef33b1edda2dbead43383460', 1.0),
    'reach-charon-new-horizons.jpg': ('charon-usgs-300m.tif', '4a874809e0a33a851cd026b8e4647f5875ed15807e677d413812367509564b00', 1.0),
}
# Partly mapped moons: maps whose unobserved area is filled with a plain tone, and the edge it grows from.
PARTIAL = {'reach-miranda-voyager.jpg': 'north', 'reach-ariel-voyager.jpg': 'north', 'reach-umbriel-voyager.jpg': 'north',
           'reach-titania-voyager.jpg': 'north', 'reach-oberon-voyager.jpg': 'north', 'reach-charon-new-horizons.jpg': 'south'}
LUMA = np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)
TRITON_COLOUR = 0.25      # share of the original colour difference that is kept
TRITON_TONE = np.array([1.05, 0.985, 0.94], dtype=np.float32)   # pale pinkish white balance
FEATHER_DEGREES = 14
CENTRED_ON_180 = ('reach-callisto-usgs.jpg', 'reach-ganymede-usgs.jpg')
POLAR_FEATHER_DEGREES = 4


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


def plain_unobserved(a, size, edge):
    """Fill the never-photographed area with the mean tone of the observed area, blended in over FEATHER_DEGREES.
    Unobserved: the black area joined to the given edge. Black areas elsewhere, such as dark crater floors, are real."""
    found, _ = label(a.max(axis=2) < 0.001)
    row = found[0] if edge == 'north' else found[-1]
    unseen = np.isin(found, np.unique(row[row > 0]))
    seen = (~unseen).astype(np.float32)
    weight = resize(seen[..., None], size)
    a = resize(a * seen[..., None], size) / np.maximum(weight, 0.05)
    h, w = a.shape[:2]
    known = weight[..., 0] > 0.98
    latitude = np.radians(90 - (np.arange(h) + 0.5) * 180 / h)
    area = np.cos(latitude)[:, None] * known
    tone = (a * area[..., None]).sum(axis=(0, 1)) / area.sum()
    inside = distance_transform_edt(np.concatenate([known] * 3, axis=1))[:, w:2 * w] * 180 / h
    k = np.clip((inside - 0.5) / FEATHER_DEGREES, 0, 1)
    k = (k * k * (3 - 2 * k))[..., None]
    print('  unobserved share of the surface', round(1 - float(area.sum() / (np.cos(latitude).sum() * w)), 3))
    return tone * (1 - k) + a * k


def fill_polar_gaps(a, size, burnt_latitude=None):
    seen = (a.max(axis=2) > 0.0012).astype(np.float32)
    weight = resize(seen[..., None], size)[..., 0]
    a = resize(a, size)
    h, w = a.shape[:2]
    latitude = 90 - (np.arange(h) + 0.5) * 180 / h
    # Only joined areas of some size near a pole lack data. Small black spots are shadows.
    found, count = label((weight < 0.5) & (np.abs(latitude) > 50)[:, None])
    sizes = np.bincount(found.ravel(), minlength=count + 1)
    gap = (sizes > h * w * 0.0002)[found] & (found > 0)
    if burnt_latitude is not None:
        gap |= (latitude < burnt_latitude)[:, None]
    area = np.cos(np.radians(latitude))[:, None] * ~gap
    print('  plain share of the surface', round(1 - float(area.sum() / (np.cos(np.radians(latitude)).sum() * w)), 3),
          'mean', np.round((a * area[..., None]).sum(axis=(0, 1)) / area.sum(), 3))
    tone = (a * area[..., None]).sum(axis=(0, 1)) / area.sum()
    inside = distance_transform_edt(np.concatenate([~gap] * 3, axis=1))[:, w:2 * w] * 180 / h
    k = np.clip((inside - 0.3) / POLAR_FEATHER_DEGREES, 0, 1)
    k = (k * k * (3 - 2 * k))[..., None]
    return tone * (1 - k) + a * k


def soften_colour(a):
    luma = (a @ LUMA)[..., None]
    ratio = a / np.maximum(luma, 0.02)
    sigma = a.shape[0] * 6 / 180
    ratio = np.stack([gaussian_filter(ratio[..., c], sigma, mode=('nearest', 'wrap')) for c in range(3)], axis=-1)
    ratio /= (ratio @ LUMA)[..., None]
    return luma * (1 + (ratio - 1) * 0.3)


def mend_edges(a):
    """Dark columns at the two image edges meet in the middle of the rolled map. Repeat their clean neighbours."""
    a[:, :3], a[:, -3:] = a[:, 3:4], a[:, -4:-3]
    return a


def soft_highlights(a):
    return np.where(a > 0.5, 1 - 0.5 * np.exp(-(a - 0.5) / 0.5), a)


def main():
    folders = [Path(p) for p in sys.argv[1:]]
    for name, (source, digest, gain) in MAPS.items():
        path = next((f / source for f in folders if (f / source).is_file()), None)
        if path is None:
            raise SystemExit(f'{source}: not found in {", ".join(map(str, folders))}')
        actual = hashlib.sha256(path.read_bytes()).hexdigest()
        if actual != digest:
            raise SystemExit(f'{source}: unexpected file, SHA-256 {actual}')
        # Mercury is held on screen for minutes, and larger than the moons are in their flybys.
        width = 4096 if 'mercury' in name else 2048 if name in PARTIAL and 'charon' not in name else 3072
        size = (width, width // 2)
        a = linear(Image.open(path))
        if 'triton' in name:
            a = triton(a, size)
        elif name in PARTIAL:
            a = plain_unobserved(a, size, PARTIAL[name])
        elif 'mercury' in name or name in CENTRED_ON_180:
            a = fill_polar_gaps(mend_edges(a) if name in CENTRED_ON_180 else a, size, -86 if 'mercury' in name else None)
            if 'ganymede' in name:
                a = soften_colour(a)
        else:
            a = resize(a, size)
        if name in CENTRED_ON_180:
            a = np.roll(a, width // 2, axis=1)
        out = OUT / name
        a = a * gain
        if 'mercury' in name or name in CENTRED_ON_180 or name in PARTIAL:
            a = soft_highlights(a)
        encoded(a).save(out, quality=90, subsampling=0, optimize=True, progressive=True)
        print(name, width, out.stat().st_size, hashlib.sha256(out.read_bytes()).hexdigest())


main()
