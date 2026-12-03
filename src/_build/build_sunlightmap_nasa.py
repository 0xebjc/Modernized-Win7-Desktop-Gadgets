#!/usr/bin/env python3
"""Makes the "NASA w/Seasons" pictures for the World Sunlight Map (Win11) gadget
from the twelve NASA daytime maps in the "nasa" folder (day_01.jpg ... day_12.jpg,
5400 pixels wide) and the NASA night picture (night_2012_13500.jpg).

The maps get the same brightness, deep-ocean and colour treatment as the Earth
Phase NASA gadget: the settings are read from build_nasa_variant.py, so changing
them there and re-running both scripts keeps the two gadgets looking alike.

For each month it writes a day picture and a darkened night picture with city
lights, once for every size the gadget can show (WIDTHS below - they must match
SMALL_MAP_WIDTH / SIZE_CHOICES / NASA_WIDTHS in sunlightMap.js). Each picture is
made at exactly the size it is shown at, straight from the NASA original:
    images/undocked/nasa_MM_day.png, nasa_MM_night.png      (360 wide)
    images/w400 ... images/w2880/nasa_MM_day.jpg, _night.jpg

City lights: up to 1440 wide they are taken from the Earth Phase NASA gadget's
finished city-lights picture (textures/lights_2048.js), so run
build_nasa_variant.py first; both gadgets then show the same lights. Above
that, that picture would have to be stretched, so the lights are made afresh
from the NASA night picture with the same recipe and matched in overall
brightness to the 1440 picture.
Run:   python3 build_sunlightmap_nasa.py   (then pack_gadgets.py)
"""
import base64, importlib.util, os, re, sys
import numpy as np
from PIL import Image, ImageFilter

Image.MAX_IMAGE_PIXELS = None

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "WorldSunlightMap-Win11-NASA", "images")
WIDTHS = [360, 400, 720, 1012, 1440, 2160, 2880]     # world map widths; height is half
# To (re)make only some sizes, give them on the command line:  python3 build_sunlightmap_nasa.py 400 720
if len(sys.argv) > 1:
    WIDTHS = [int(a) for a in sys.argv[1:]]
JPEG_QUALITY = 93
LEFT_EDGE_SHIFT = 9.5          # the gadget's map starts at 170.5 West, not 180
# Night side: this share of the day picture's brightness, with the bluish cast
# of the Earth Phase II globe's night side (its NIGHT_TINT). Trials: the first builds' plain
# 50% looked washed out next to the globe, 20% too dark on a flat map, 35% better;
# 27.5% a
# little too dark; this is half way between the last two. NIGHT_DARKNESS in sunlightMap.js is 100 minus this, in percent.
NIGHT_LEVEL = 0.3125

# The Earth Phase build script holds the picture treatment (tune_day)
spec = importlib.util.spec_from_file_location("earth_build", os.path.join(HERE, "build_nasa_variant.py"))
earth_build = importlib.util.module_from_spec(spec)
spec.loader.exec_module(earth_build)
SHARPEN = earth_build.DAY_SHARPEN      # crispness added after shrinking
_tint = np.array(earth_build.NIGHT_TINT, dtype=np.float32)
NIGHT_RGB = NIGHT_LEVEL * _tint / _tint[1]          # green keeps NIGHT_LEVEL; red a little less, blue more

# City lights: brightness added to the night picture. Smaller pictures need
# more, because shrinking averages each light with the dark around it.
# (360 and 1440 are the values tuned by eye; 720 and 1012 lie in between.)
LIGHTS_GAIN = {360: 1.7, 400: 1.65, 720: 1.35, 1012: 1.17, 1440: 1.0}
# Every size's lights are multiplied by this on top of the values above. The
# night ground is darker than it used to be (NIGHT_LEVEL), which took brightness
# out of the lit areas as well; this puts it back and a little more.
LIGHTS_BOOST = 1.3
# Contrast of the lights: 0 = as made; higher = faint, spread-out lights are
# dimmed more than dense city areas, which keep their full brightness.
LIGHTS_CONTRAST = 0.35
LIGHTS_NATIVE_FROM = 2000      # wider pictures than this get lights made afresh from the NASA night picture


def shift_left_edge(image):
    """Moves the left edge of a flat world map from 180 West to 170.5 West."""
    cut = int(round(image.width * LEFT_EDGE_SHIFT / 360.0))
    out = Image.new(image.mode, image.size)
    out.paste(image.crop((cut, 0, image.width, image.height)), (0, 0))
    out.paste(image.crop((0, 0, cut, image.height)), (image.width - cut, 0))
    return out


def load_lights():
    """Reads the Earth Phase NASA gadget's city-lights picture and returns the
    light it adds on the globe (same rule as earth3d.js: values up to 10 are
    ignored, the rest is multiplied by 2.2)."""
    path = os.path.join(HERE, "..", "EarthPhase-Win11-NASA", "textures", "lights_2048.js")
    if not os.path.isfile(path):
        sys.exit("Missing %s - run build_nasa_variant.py first" % path)
    m = re.search(r'registerTexture\("lights", (\d+), (\d+), 3, "([^"]+)"\)', open(path).read())
    w, h = int(m.group(1)), int(m.group(2))
    raw = np.frombuffer(base64.b64decode(m.group(3)), dtype=np.uint8).reshape(h, w, 3).astype(np.float32)
    glow = np.clip((raw - 10) * 2.2, 0, 255)
    return shift_left_edge(Image.fromarray(glow.astype(np.uint8), "RGB"))


def lights_from_nasa(width):
    """City lights made straight from the NASA night picture at this width,
    with the Earth Phase recipe (see write_lights in build_nasa_variant.py)."""
    e = earth_build
    red, green, blue = Image.open(e.source(e.LIGHT_SOURCE)).convert("RGB").split()
    del green
    standout = np.asarray(red).astype(np.int16) * 20 - np.asarray(blue).astype(np.int16) * 11
    del red, blue
    standout -= int(e.LIGHT_LOW * 20)
    np.clip(standout, 0, int(e.LIGHT_RANGE * 20), out=standout)
    big = Image.fromarray((standout * (255.0 / (e.LIGHT_RANGE * 20))).astype(np.uint8), "L")
    del standout
    c0, c1, c2 = [np.array(c, dtype=np.float32) for c in e.LIGHT_COLOURS]
    w, h = width, width // 2
    block = max(1, int(round(big.width / float(w))))
    average = np.asarray(big.resize((w, h), Image.BOX)).astype(np.float32) / 255.0
    peak = np.asarray(big.filter(ImageFilter.MaxFilter(block | 1)).resize((w, h), Image.BOX)).astype(np.float32) / 255.0
    del big
    k = average * (1 - e.LIGHT_PEAK_SHARE) + peak * e.LIGHT_PEAK_SHARE
    k = k ** e.LIGHT_CONTRAST
    glow = np.asarray(Image.fromarray((k * 255).astype(np.uint8), "L").filter(
        ImageFilter.GaussianBlur(e.LIGHT_GLOW_RADIUS * w / 2048.0))).astype(np.float32) / 255.0
    k = np.clip((k + glow * e.LIGHT_GLOW) * e.LIGHT_BRIGHTNESS, 0, 1)[..., None]
    low = np.clip(k * 2, 0, 1)
    high = np.clip(k * 2 - 1, 0, 1)
    colour = c0 + (c1 - c0) * low + (c2 - c1) * high
    out = 10 + colour * k * 118                     # the stored value, as in the Earth gadget's picture
    out[k[..., 0] <= 0.004] = 0
    glow = np.clip((np.clip(out, 0, 255).astype(np.uint8).astype(np.float32) - 10) * 2.2, 0, 255)
    return shift_left_edge(Image.fromarray(glow.astype(np.uint8), "RGB"))


def lights_for(width):
    """The light to add to a night picture of this width (float array)."""
    if width in LIGHTS_CACHE:
        return LIGHTS_CACHE[width]
    if width <= LIGHTS_NATIVE_FROM:
        result = np.asarray(LIGHTS.resize((width, width // 2), Image.LANCZOS)).astype(np.float32) * LIGHTS_GAIN[width]
    else:
        result = np.asarray(lights_from_nasa(width)).astype(np.float32)
        # same overall brightness as the 1440 picture, so the sizes look alike
        result *= lights_for(1440).mean() / max(result.mean(), 1e-6)
        print("lights %d: made from the NASA night picture" % width)
    LIGHTS_CACHE[width] = result
    return result


def add_lights(night):
    """Night picture plus the city lights for its size."""
    lights = lights_for(night.width)
    strength = np.clip(lights.max(axis=2, keepdims=True) / 255.0, 0, 1) ** LIGHTS_CONTRAST
    return Image.fromarray(np.clip(np.asarray(night).astype(np.float32) + lights * strength * LIGHTS_BOOST, 0, 255).astype(np.uint8), "RGB")


LIGHTS_CACHE = {}
LIGHTS = load_lights()
total = 0
for m in range(1, 13):
    src = os.path.join(HERE, "nasa", "day_%02d.jpg" % m)
    if not os.path.isfile(src):
        sys.exit("Missing picture: " + src)
    im = earth_build.tune_day(Image.open(src).convert("RGB"))[0]
    shifted = shift_left_edge(im)
    for width in WIDTHS:
        folder = "undocked" if width == 360 else "w%d" % width
        os.makedirs(os.path.join(OUT, folder), exist_ok=True)
        day = shifted.resize((width, width // 2), Image.LANCZOS)
        if SHARPEN:
            day = day.filter(ImageFilter.UnsharpMask(radius=1.0, percent=SHARPEN, threshold=2))
        dark = Image.fromarray(np.clip(np.asarray(day).astype(np.float32) * NIGHT_RGB, 0, 255).astype(np.uint8), "RGB")
        night = add_lights(dark)
        for kind, picture in (("day", day), ("night", night)):
            if width == 360:
                path = os.path.join(OUT, folder, "nasa_%02d_%s.png" % (m, kind))
                picture.save(path, optimize=True)
            else:
                path = os.path.join(OUT, folder, "nasa_%02d_%s.jpg" % (m, kind))
                picture.save(path, quality=JPEG_QUALITY, optimize=True, subsampling=0)
            total += os.path.getsize(path)
    print("month %02d done" % m)
print("total %.1f MB" % (total / 1048576.0))
