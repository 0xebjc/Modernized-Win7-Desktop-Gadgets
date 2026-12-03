#!/usr/bin/env python3
"""Last step of the Moon Phase II build: the moon discs drawn from NASA's LROC
colour map.

Takes the gadget packed by build_moon.py (which still has the original gadget's
moon pictures), replaces every picture in its disks-<size> folders with one
drawn from the NASA map, and writes the gadget that is released:

    python3 build_moon_nasa.py
        in:   ../MoonPhaseII.gadget                (made by build_moon.py)
              nasa_moon/lroc_color_poles_4k.tif
        out:  ../../release/MoonPhaseII.gadget

NASA map (flat, 4096 x 2048, longitude 0 in the middle, north at the top):
    https://svs.gsfc.nasa.gov/vis/a000000/a004700/a004720/lroc_color_poles_4k.tif

A disc picture is named <l><b>.png: the libration in longitude (l, -8..8) and
latitude (b, -6..6) in steps of 2 degrees, i.e. the point of the Moon that
faces the viewer. The calendar moons, the special full moon tints and the
eclipse pictures are then made again from the NASA disc by build_moon.py's own
functions. The shadow masks are not changed.
"""
import io, os, shutil, sys, tempfile, zipfile
import numpy as np
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
HERE = os.path.dirname(os.path.abspath(__file__))
MAP = os.path.join(HERE, "nasa_moon", "lroc_color_poles_4k.tif")
SRC = os.path.join(HERE, "..", "MoonPhaseII.gadget")
OUT = os.path.join(HERE, "..", "..", "release", "MoonPhaseII.gadget")
SUPER = 3            # each pixel is the average of SUPER x SUPER samples (smooth edge)
COLOUR = True        # False = grey pictures like the original
# Radius of the disc as a share of the half picture width: 0.99, as in the
# original pictures. The shadow masks are a little larger (0.993), which shows
# as a dark line round the clean-edged NASA disc, so the masks are trimmed to
# the disc (plus MASK_MARGIN pixels, so no bright rim is left on the dark side).
DISC_RADIUS = 0.99
MASK_MARGIN = 0.5
# False = NASA's own brightness and contrast, untouched (darker and flatter than
# the original gadget's pictures). True = the original picture's average
# brightness, and its contrast times CONTRAST.
TONE_MATCH = True
CONTRAST = 1.10      # 1.0 = same contrast as the original; above 1 = a little stronger


def load_map():
    return np.asarray(Image.open(MAP).convert("RGB"), dtype=np.float32)


def render(world, size, lon0, lat0):
    """Moon disc, north up, with the point (lon0, lat0) facing the viewer.
    Returns float arrays: rgb (size, size, 3) 0-255 and alpha (size, size) 0-1."""
    n = size * SUPER
    c = ((np.arange(n, dtype=np.float32) + 0.5) / n * 2 - 1) / DISC_RADIUS
    x, y = np.meshgrid(c, -c)                      # x to the right, y up
    r2 = x * x + y * y
    inside = r2 <= 1.0
    z = np.sqrt(np.clip(1.0 - r2, 0, None))
    b = np.radians(lat0)
    y1 = y * np.cos(b) + z * np.sin(b)
    z1 = -y * np.sin(b) + z * np.cos(b)
    lat = np.degrees(np.arcsin(np.clip(y1, -1, 1)))
    lon = np.degrees(np.arctan2(x, z1)) + lon0
    h, w = world.shape[:2]
    u = ((lon + 180.0) / 360.0 * w - 0.5) % w
    v = np.clip((90.0 - lat) / 180.0 * h - 0.5, 0, h - 1)
    u0 = np.floor(u).astype(np.int32); v0 = np.floor(v).astype(np.int32)
    fu = (u - u0)[..., None]; fv = (v - v0)[..., None]
    u1 = (u0 + 1) % w; v1 = np.minimum(v0 + 1, h - 1)
    rgb = (world[v0, u0] * (1 - fu) * (1 - fv) + world[v0, u1] * fu * (1 - fv)
           + world[v1, u0] * (1 - fu) * fv + world[v1, u1] * fu * fv)
    rgb = rgb * inside[..., None]
    a = inside.astype(np.float32).reshape(size, SUPER, size, SUPER).mean(axis=(1, 3))
    rgb = rgb.reshape(size, SUPER, size, SUPER, 3).mean(axis=(1, 3))
    rgb = rgb / np.maximum(a, 1e-6)[..., None]     # edge pixels keep the full colour
    return rgb, a


def luminance(rgb):
    return rgb[..., 0] * 0.299 + rgb[..., 1] * 0.587 + rgb[..., 2] * 0.114


def tone(world, reference):
    """Gain and offset that give the NASA disc the same average brightness and
    contrast as the original gadget's picture (so the shadow masks still suit it)."""
    ref = np.asarray(reference.convert("LA"), dtype=np.float32)
    size = ref.shape[0]
    rgb, a = render(world, size, 0, 0)
    m = (a > 0.99) & (ref[..., 1] > 250)
    lum = luminance(rgb)
    gain = ref[..., 0][m].std() / lum[m].std() * CONTRAST
    offset = ref[..., 0][m].mean() - gain * lum[m].mean()
    return gain, offset


def picture(world, size, lon0, lat0, gain, offset):
    rgb, a = render(world, size, lon0, lat0)
    rgb = np.clip(rgb * gain + offset, 0, 255)
    alpha = (a * 255 + 0.5).astype(np.uint8)
    if COLOUR:
        im = Image.fromarray(np.dstack([rgb.astype(np.uint8), alpha]), "RGBA")
    else:
        im = Image.fromarray(np.dstack([luminance(rgb).astype(np.uint8), alpha]), "LA")
    buf = io.BytesIO()
    im.save(buf, "PNG", optimize=True)
    return buf.getvalue()


def trim_mask(data, size):
    """A shadow mask with everything outside the moon disc made see-through."""
    im = Image.open(io.BytesIO(data))
    mode = "LA" if im.mode in ("L", "LA") else "RGBA"
    px = np.asarray(im.convert(mode)).astype(np.float32)
    c = np.arange(size, dtype=np.float32) + 0.5 - size / 2.0
    x, y = np.meshgrid(c, c)
    cover = np.clip(DISC_RADIUS * size / 2.0 + MASK_MARGIN - np.sqrt(x * x + y * y) + 0.5, 0, 1)
    px[..., -1] *= cover
    buf = io.BytesIO()
    Image.fromarray(px.astype(np.uint8), mode).save(buf, "PNG", optimize=True)
    return buf.getvalue()


def main():
    world = load_map()
    zin = zipfile.ZipFile(SRC)
    gain, offset = 1.0, 0.0
    if TONE_MATCH:
        gain, offset = tone(world, Image.open(io.BytesIO(zin.read("disks-300/00.png"))))
    print("tone: gain %.3f offset %.1f" % (gain, offset))
    count = 0
    work = tempfile.mkdtemp(prefix="moon_nasa_")
    names = []
    if True:
        for item in zin.infolist():
            data = zin.read(item)
            name = item.filename
            names.append(name)
            if name.startswith("disks-") and name.endswith(".png"):
                size = int(name.split("/")[0][6:])
                stem = name.split("/")[1][:-4]
                # "<l><b>": both are one digit with an optional minus sign
                l, b = (stem[:2], stem[2:]) if stem[0] == "-" else (stem[:1], stem[1:])
                data = picture(world, size, int(l), int(b), gain, offset)
                count += 1
            elif name.startswith("masks-") and name.endswith(".png"):
                data = trim_mask(data, int(name.split("/")[0][6:]))
            path = os.path.join(work, name)
            os.makedirs(os.path.dirname(path), exist_ok=True)
            open(path, "wb").write(data)

    # Calendar moons, tints, heading moons and eclipse pictures from the NASA disc
    sys.path.insert(0, HERE)
    import build_moon
    build_moon.G = work
    build_moon.make_calendar_moons()
    build_moon.make_calendar_tints()
    build_moon.make_heading_moons()
    build_moon.make_eclipse_overlays()

    with zipfile.ZipFile(OUT, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as zout:
        for root, dirs, files in os.walk(work):
            dirs.sort()
            for f in sorted(files):
                full = os.path.join(root, f)
                zout.write(full, os.path.relpath(full, work).replace(os.sep, "/"))
    shutil.rmtree(work)
    print("release/MoonPhaseII.gadget: %d disc pictures redrawn, %.1f MB" % (count, os.path.getsize(OUT) / 1048576))


if __name__ == "__main__":
    main()
