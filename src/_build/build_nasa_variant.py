#!/usr/bin/env python3
"""Builds the released copy of the Earth Phase II gadget, which uses NASA pictures:
one daytime map per month, NASA city lights and a reworked NASA cloud layer.
The normal gadget (EarthPhase-Win11) is not changed.

Source pictures, in the "nasa" folder next to this script (all are flat world
maps, twice as wide as high, 180 West at the left edge):
    day_01.jpg ... day_12.jpg   Blue Marble Next Generation, one per month
    night_2012.jpg              Earth at night (land, ocean, ice and lights)
    clouds_2048.tif             Blue Marble clouds-only picture
Run:   python3 build_nasa_variant.py

Result:  ../EarthPhase-Win11-NASA/         the gadget's files
         ../EarthPhaseII.gadget            the installable gadget
"""
import base64, os, shutil, sys, zipfile
import numpy as np
from PIL import Image

Image.MAX_IMAGE_PIXELS = None      # the NASA pictures are large; that is expected

HERE = os.path.dirname(os.path.abspath(__file__))
NASA = os.path.join(HERE, "nasa")
ROOT = os.path.join(HERE, "..")
BASE = os.path.join(ROOT, "EarthPhase-Win11")
OUT = os.path.join(ROOT, "EarthPhase-Win11-NASA")
ABOUT_CREDIT = (b'<br/>\r\n\t\t\t\tClouds from <a href="https://github.com/matteason/live-cloud-maps">Live Cloud Maps</a><br/>'
                b'\r\n\t\t\t\tHigh res images from <a href="https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/">NASA</a> and thanks to<br/>'
                b'\r\n\t\t\t\t<a href="https://github.com/0xebjc">0xebjc</a> for Win10/11 updates.')
WIDTHS = [512, 1024]               # small globes use 512, large ones 1024

# ---- cloud settings (change and re-run to taste) ----
CLOUD_LOW = 95       # grey level (0-255) below which there is no cloud at all (removes haze)
CLOUD_HIGH = 235     # grey level that counts as solid cloud
CLOUD_AMOUNT = 0.80  # overall strength, 1 = as solid as the source allows
# The cloud picture the gadget carries is a real one (see make_clouds); the
# NASA picture above is only used near the poles. Same values as LIVE_... in earth3d.js.
REAL_CLOUDS = "clouds_real_2026-12-03.jpg"   # 1024 x 512, from https://clouds.matteason.co.uk/images/1024x512/clouds.jpg
REAL_LOW = 200       # grey level below which there is no cloud at all
REAL_HIGH = 252      # grey level that counts as solid cloud
REAL_AMOUNT = 0.65   # overall strength
REAL_FADE_FROM = 48  # the real clouds fade out towards the poles from this latitude...
REAL_FADE_TO = 60    # ...and are gone by this one
POLE_FADE_FROM = 62  # clouds fade out towards the poles from this latitude...
POLE_FADE_TO = 78    # ...and are gone by this one (the source is solid white there)

# ---- daytime map settings ----
DAY_GAMMA = 0.72       # below 1 brightens the dark and middle tones (NASA's oceans are very dark)
DAY_CONTRAST = 0.25    # 0 = none; adds contrast around the middle tones
DAY_SATURATION = 1.15  # 1 = unchanged
DAY_SHARPEN = 70       # percent of extra crispness added after shrinking (0 = none)
MAP_WIDTHS = [512, 1024, 2048]   # 2048: extra detail for large globes
# Extra brightening of the deep ocean only: applies to pixels that are both
# dark and clearly blue, so dark land (forests, shadows) is left alone.
# The darkest blue is raised by OCEAN_LIFT (on a 0-1 brightness scale), less
# and less for lighter blue, and nothing from OCEAN_LIFT_UP_TO upwards. Deeper
# water always stays darker than shallower water.
OCEAN_LIFT = 0.11          # the darkest ocean is about 0.07, so 0.11 makes it ~2.5x brighter
OCEAN_LIFT_UP_TO = 0.36    # brightness of the ocean shelves: no change from here up
OCEAN_BLUE_MARGIN = 0.06   # how much blue must exceed red and green to count as ocean

# ---- night side colour: (red, green, blue) multipliers on top of the gadget's
# "shadow density" setting. 1,1,1 = plain darkening, as in the normal gadget;
# more blue = moonlit look ----
NIGHT_TINT = (1.07, 1.17, 1.47)

# ---- city light settings ----
# Aim: distinct points of light with real differences in brightness - faint
# towns dim, city centres bright with a small glow - not an even yellow sheet.
LIGHT_SOURCE = "night_2012_13500.jpg"   # high-detail version of the night picture
LIGHT_LOW = 40            # how far a pixel must stand out before it counts as a light
LIGHT_RANGE = 190.0       # stand-out value that counts as full brightness
LIGHT_PEAK_SHARE = 0.55   # when shrinking: 0 = average of each block (soft), 1 = its brightest pixel (crisp points)
LIGHT_CONTRAST = 1.9      # above 1 pushes faint lights down, so the bright ones stand out
LIGHT_GLOW = 0.22         # strength of the soft glow round bright lights (0 = none)
LIGHT_GLOW_RADIUS = 1.2   # size of that glow, in picture pixels
LIGHT_BRIGHTNESS = 1.6    # overall brightness
# Colour by brightness: faint -> medium -> city centre
LIGHT_COLOURS = [(1.00, 0.66, 0.22), (1.00, 0.88, 0.40), (1.00, 0.97, 0.78)]


def source(name):
    path = os.path.join(NASA, name)
    if not os.path.isfile(path):
        sys.exit("Missing picture: " + path)
    return path


def write_texture(name, image, made_from, widths=None, sharpen=0):
    """Writes one picture as textures/<name>_<width>.js for each width."""
    from PIL import ImageFilter
    channels = 3 if image.mode == "RGB" else 1
    for w in (widths or WIDTHS):
        small = image.resize((w, w // 2), Image.LANCZOS)
        if sharpen:
            small = small.filter(ImageFilter.UnsharpMask(radius=1.0, percent=sharpen, threshold=2))
        b64 = base64.b64encode(small.tobytes()).decode("ascii")
        path = os.path.join(OUT, "textures", "%s_%d.js" % (name, w))
        with open(path, "w", newline="\r\n") as f:
            f.write("// Earth picture data for the Earth Phase gadget (made by build_nasa_variant.py from %s)\n" % made_from)
            f.write('Earth3D.registerTexture("%s", %d, %d, %d, "%s");\n' % (name, w, w // 2, channels, b64))


def tune_day(image):
    """Brightens a NASA daytime map and adds contrast, then lifts only the
    darkest blue areas (deep ocean)."""
    a = np.asarray(image).astype(np.float32) / 255.0
    a = a ** DAY_GAMMA
    smooth = a * a * (3 - 2 * a)                       # S-curve
    a = a * (1 - DAY_CONTRAST) + smooth * DAY_CONTRAST
    grey = a.mean(axis=2, keepdims=True)
    a = np.clip(grey + (a - grey) * DAY_SATURATION, 0, 1)

    # Deep ocean: brightness g is raised to g + LIFT * (1 - g / UP_TO)^2,
    # only where the pixel is clearly blue; the colour itself is kept.
    grey = a.mean(axis=2)
    fade = np.clip(1 - grey / OCEAN_LIFT_UP_TO, 0, 1)
    target = grey + OCEAN_LIFT * fade * fade
    factor = target / np.maximum(grey, 0.01)
    blue = np.clip((a[..., 2] - np.maximum(a[..., 0], a[..., 1])) / OCEAN_BLUE_MARGIN, 0, 1)
    a = a * (1 + (factor - 1) * blue)[..., None]
    return Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8), "RGB"), (factor - 1) * blue


def write_lights():
    """Keeps only the city lights of the night picture (the warm, bright pixels)
    and drops the dark blue land, sea and ice."""
    from PIL import ImageFilter
    # Whole numbers are used here to keep memory use down (the picture is large).
    red, green, blue = Image.open(source(LIGHT_SOURCE)).convert("RGB").split()
    del green
    # Land/sea/ice are blue (blue well above red); lights are yellow-white.
    # standout = red - 0.55 * blue, calculated times 20 to stay in whole numbers
    standout = np.asarray(red).astype(np.int16) * 20 - np.asarray(blue).astype(np.int16) * 11
    del red, blue
    standout -= int(LIGHT_LOW * 20)
    np.clip(standout, 0, int(LIGHT_RANGE * 20), out=standout)
    big = Image.fromarray((standout * (255.0 / (LIGHT_RANGE * 20))).astype(np.uint8), "L")
    del standout
    c0, c1, c2 = [np.array(c, dtype=np.float32) for c in LIGHT_COLOURS]

    for w in WIDTHS + [2048]:          # 2048: extra detail for large globes
        h = w // 2
        block = max(1, int(round(big.width / float(w))))
        average = np.asarray(big.resize((w, h), Image.BOX)).astype(np.float32) / 255.0
        peak = np.asarray(big.filter(ImageFilter.MaxFilter(block | 1)).resize((w, h), Image.BOX)).astype(np.float32) / 255.0
        k = average * (1 - LIGHT_PEAK_SHARE) + peak * LIGHT_PEAK_SHARE
        k = k ** LIGHT_CONTRAST
        glow = np.asarray(Image.fromarray((k * 255).astype(np.uint8), "L").filter(
            ImageFilter.GaussianBlur(LIGHT_GLOW_RADIUS))).astype(np.float32) / 255.0
        k = np.clip((k + glow * LIGHT_GLOW) * LIGHT_BRIGHTNESS, 0, 1)[..., None]
        low = np.clip(k * 2, 0, 1)             # faint -> medium over the lower half
        high = np.clip(k * 2 - 1, 0, 1)        # medium -> centre over the upper half
        colour = c0 + (c1 - c0) * low + (c2 - c1) * high
        # The gadget ignores values up to 10 and multiplies the rest (see earth3d.js)
        out = 10 + colour * k * 118
        out[k[..., 0] <= 0.004] = 0
        small = Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), "RGB")
        b64 = base64.b64encode(small.tobytes()).decode("ascii")
        path = os.path.join(OUT, "textures", "lights_%d.js" % w)
        with open(path, "w", newline="\r\n") as f:
            f.write("// Earth picture data for the Earth Phase gadget (made by build_nasa_variant.py from %s)\n" % LIGHT_SOURCE)
            f.write('Earth3D.registerTexture("lights", %d, %d, 3, "%s");\n' % (w, h, b64))


def nasa_clouds():
    """Reworks the NASA cloud picture: thin haze removed, solid cloud kept,
    and the solid white polar caps faded out."""
    a = np.asarray(Image.open(source("clouds_2048.tif")).convert("L")).astype(np.float32)
    c = np.clip((a - CLOUD_LOW) / float(CLOUD_HIGH - CLOUD_LOW), 0, 1)
    c = c * c * (3 - 2 * c)                      # soft edges
    h = a.shape[0]
    lat = np.abs(90 - (np.arange(h) + 0.5) * 180.0 / h)
    fade = np.clip((POLE_FADE_TO - lat) / float(POLE_FADE_TO - POLE_FADE_FROM), 0, 1)
    c = c * fade[:, None] * CLOUD_AMOUNT
    return Image.fromarray((c * 255).astype(np.uint8), "L")


def make_clouds():
    """The cloud picture the gadget carries ("Use static clouds"): a real
    picture of the world's clouds on one day, REAL_CLOUDS, a complete download
    from Live Cloud Maps. It gets the treatment the gadget gives its live
    downloads (the LIVE_... settings in earth3d.js): thin cloud removed, soft
    edges, faded out towards the poles, where the service has no real data. The
    NASA cloud picture comes in there as the real one fades out."""
    a = np.asarray(Image.open(source(REAL_CLOUDS)).convert("L")).astype(np.float32)
    c = np.clip((a - REAL_LOW) / float(REAL_HIGH - REAL_LOW), 0, 1)
    c = c * c * (3 - 2 * c) * REAL_AMOUNT * 255
    h, w = a.shape
    lat = np.abs(90 - (np.arange(h) + 0.5) * 180.0 / h)
    fade = np.clip((REAL_FADE_TO - lat) / float(REAL_FADE_TO - REAL_FADE_FROM), 0, 1)[:, None]
    nasa = np.asarray(nasa_clouds().resize((w, h), Image.LANCZOS)).astype(np.float32)
    c = np.maximum(c * fade, nasa * (1 - fade))
    return Image.fromarray(np.clip(c + 0.5, 0, 255).astype(np.uint8), "L")


def build_all():
    for m in range(1, 13):
        source("day_%02d.jpg" % m)
    if os.path.isdir(OUT):
        shutil.rmtree(OUT)
    shutil.copytree(BASE, OUT)

    # Own identity
    xml = os.path.join(OUT, "gadget.xml")
    text = open(xml).read()
    assert "<name>Earth Phase II</name>" in text and "MarkCrossley.co.uk.win11" in text
    text = text.replace("MarkCrossley.co.uk.win11", "MarkCrossley.co.uk.win11.nasa")
    open(xml, "w").write(text)

    # The first map in the settings list is the NASA monthly set here, not the
    # original "Default" picture.
    lang = os.path.join(OUT, "scripts", "language.js")
    text = open(lang, "rb").read().decode("utf-8")
    assert text.count('Original:"Default"') == 1
    text = text.replace('Original:"Default"', 'Original:"NASA"')
    open(lang, "wb").write(text.encode("utf-8"))

    # Credit for the NASA pictures and the rebuild on the About tab, on the lines after the existing credit
    page = os.path.join(OUT, "setup.html")
    data = open(page, "rb").read()
    credit = b"'Natural' bitmap from <a href=\"http://www.shadedrelief.com/\">Tom Patterson</a>"
    assert data.count(credit) == 1
    data = data.replace(credit, credit + ABOUT_CREDIT)
    open(page, "wb").write(data)

    tex = os.path.join(OUT, "textures")
    for w in WIDTHS:                               # the single default map is not needed
        os.remove(os.path.join(tex, "map0_%d.js" % w))
    with open(os.path.join(tex, "config.js"), "w", newline="\r\n") as f:
        f.write("// Which Earth pictures this copy of the gadget carries.\n"
                "// true = one default map per month (map0m01_*.js ... map0m12_*.js)\n"
                "Earth3D.setMonthly(true);\n"
                "// There is a 2048 wide city lights picture for large globes.\n"
                "Earth3D.setLargeLights(true);\n"
                "// The monthly maps also come 2048 wide for large globes.\n"
                "Earth3D.setLargeMaps(true);\n"
                "// Colour of the night side (red, green, blue): a bluish, slightly brighter night.\n"
                "Earth3D.setNightTint(%g, %g, %g);\n" % NIGHT_TINT)

    for m in range(1, 13):
        name = "day_%02d.jpg" % m
        im = Image.open(source(name)).convert("RGB")
        if abs(im.width - 2 * im.height) > 2:
            sys.exit("%s is %dx%d; a flat world map must be twice as wide as it is high" % (name, im.width, im.height))
        write_texture("map0m%02d" % m, tune_day(im)[0], name, MAP_WIDTHS, DAY_SHARPEN)
        print("  month %02d done" % m)
    write_lights()
    write_texture("clouds", make_clouds(), REAL_CLOUDS + " and clouds_2048.tif")
    print("  lights and clouds done")


def main():
    # "python3 build_nasa_variant.py lights" redoes only the city lights (quick)
    only_lights = (len(sys.argv) > 1 and sys.argv[1] == "lights")
    if only_lights:
        write_lights()
        print("  lights done")
    else:
        build_all()

    out = os.path.join(ROOT, "EarthPhaseII.gadget")
    if os.path.exists(out):
        os.remove(out)
    count = 0
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED, compresslevel=6) as z:
        for root, dirs, files in os.walk(OUT):
            dirs.sort()
            for f in sorted(files):
                path = os.path.join(root, f)
                z.write(path, os.path.relpath(path, OUT).replace(os.sep, "/"))
                count += 1
    print("EarthPhaseII.gadget: %d files, %.1f MB" % (count, os.path.getsize(out) / 1048576))


if __name__ == "__main__":
    main()
