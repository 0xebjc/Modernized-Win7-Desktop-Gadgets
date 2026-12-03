#!/usr/bin/env python3
"""Makes the new pictures for the Moon Phase II gadget and packs it.

Order of work for a fresh build:
  1. copy the original gadget's files to ../MoonPhaseII-Win11-NASA
  2. python3 moon_apply_changes.py     (code changes)
  3. python3 build_moon.py             (this script: pictures, then the .gadget file)

Pictures made here:
  calendar/m000.png ... m358.png   small real moon for every 2 degrees of phase
  calendar/tint_*.png              colour tints for special full moons in the calendar
  eclipse/*.png                    Earth's shadow and colour tints for the main moon
  graphics/PanelCalendar.png, PanelData.png   even rounded frames for the two panels
  disks-450, disks-600, masks-450, masks-600  pictures for the two larger sizes
  masks-*/extinction.png           was missing from the original gadget

The gadget's phase number runs backwards in time: 180 = new moon, 90 = first
quarter, 0 = full moon, 270 = last quarter.
"""
import math, os, shutil, zipfile
import numpy as np
from PIL import Image, ImageDraw, ImageEnhance

HERE = os.path.dirname(os.path.abspath(__file__))
G = os.path.join(HERE, "..", "MoonPhaseII-Win11-NASA")

CAL_CELL = 28          # calendar cell and picture size (set in calendar.js)
CAL_MOON = 24          # diameter of the small moon inside the cell
CAL_OFFSET = (4, 4)    # its top left corner: leaves room for the day number
NIGHT_SIDE = 0.20      # brightness of the unlit part of the small moons (0 = black)
NEW_SIZES = [64, 96, 450, 600]   # 64 and 96 = compact small sizes; 450 and 600 = larger enlarged sizes


def moon_face(diameter):
    """The full moon, north up, as an RGBA picture of the given diameter."""
    src = Image.open(os.path.join(G, "disks-300", "00.png")).convert("LA")
    grey = ImageEnhance.Contrast(src.getchannel(0)).enhance(1.25)
    face = Image.merge("RGBA", (grey, grey, grey, src.getchannel(1)))
    return face.resize((diameter, diameter), Image.LANCZOS)


def lit_fraction(phase_number, size):
    """For every pixel of a size x size disc: 1 where sunlit, 0 where dark."""
    waxing = phase_number <= 180
    elong = math.radians(180 - phase_number if waxing else phase_number - 180)   # 0 new ... 180 full
    r = size / 2.0
    ys, xs = np.mgrid[0:size, 0:size]
    x = (xs + 0.5 - r) / r
    y = (ys + 0.5 - r) / r
    if not waxing:
        x = -x                                   # waning: lit side on the left
    edge = math.cos(elong) * np.sqrt(np.clip(1 - y * y, 0, 1))
    soft = 1.5 / r                               # about one and a half pixels of blending
    return np.clip((x - edge) / soft + 0.5, 0, 1)


def make_calendar_moons():
    out_dir = os.path.join(G, "calendar")
    for name in os.listdir(out_dir):             # the flat white discs are no longer used
        if name[:1].isdigit():
            os.remove(os.path.join(out_dir, name))
    # Drawn 4x larger and shrunk, for smooth edges
    big = CAL_MOON * 4
    face = np.asarray(moon_face(big)).astype(np.float32)
    for number in range(0, 360, 2):
        lit = lit_fraction(number, big)[..., None]
        rgb = face[..., :3] * (NIGHT_SIDE + (1 - NIGHT_SIDE) * lit)
        moon = Image.fromarray(np.dstack([rgb, face[..., 3:]]).astype(np.uint8), "RGBA")
        moon = moon.resize((CAL_MOON, CAL_MOON), Image.LANCZOS)
        cell = Image.new("RGBA", (CAL_CELL, CAL_CELL), (0, 0, 0, 0))
        cell.paste(moon, CAL_OFFSET)
        cell.save(os.path.join(out_dir, "m%03d.png" % number), optimize=True)


# Colours of special full moons. The moon's own picture is re-coloured (its
# light and dark features are kept and given extra contrast), instead of
# laying a flat see-through colour over it, which washed the features out.
#   name: (red, green, blue multipliers, brightness, contrast)
TINTS = {
    "blood":   ((0.96, 0.46, 0.20), 0.80, 1.42),   # total lunar eclipse: dark orange-red (copper)
    "partial": ((0.96, 0.64, 0.44), 0.90, 1.30),   # partial lunar eclipse: dull orange-red
    "honey":   ((1.00, 0.84, 0.52), 1.03, 1.42),   # June's full moon: amber
    "blue":    ((0.66, 0.80, 1.00), 1.05, 1.42),   # second full moon in a month: blue
}
# A honey moon and a blue moon are ordinary full moons with a name, so they
# only get a hint of colour: this share of the colour above, the rest stays
# the moon's normal grey-white. The small calendar and heading moons need a
# little more to be told apart at that size.
HINT_ONLY = ("honey", "blue")
HINT_LARGE = 0.55        # desktop moon
HINT_SMALL = 0.75        # calendar and info page heading


def tinted_face(diameter, name, small=False):
    """The full moon re-coloured for a special day, as an RGBA picture.
    small=True is for the little calendar and heading moons."""
    colour, brightness, contrast = TINTS[name]
    if name in HINT_ONLY:
        share = HINT_SMALL if small else HINT_LARGE
        colour = tuple(1 - (1 - c) * share for c in colour)
        brightness = 1 + (brightness - 1) * share
    face = np.asarray(moon_face(diameter)).astype(np.float32)
    grey = face[..., 0] / 255.0
    middle = 0.62                                            # typical brightness of the moon picture
    grey = np.clip((grey - middle) * contrast + middle, 0, 1) * brightness
    rgb = np.clip(grey[..., None] * np.array(colour, dtype=np.float32) * 255, 0, 255)
    return Image.fromarray(np.dstack([rgb, face[..., 3:]]).astype(np.uint8), "RGBA")
# The gadget host shows pictures at their own size (it does not scale them), so
# the main moon's overlays are made once for every size the moon can have.
SHADOW_RADIUS = 2.7                   # Earth's dark shadow, in Moon radii
SHADOW_COLOUR = (40, 10, 6)           # the part of the Moon inside the shadow during the partial stages
SHADOW_STRENGTH = 225


MOON_RADIUS = 0.99      # the moon disc's radius as a share of half the picture (as in the original pictures)


def big_tint(n, name):
    """The main moon re-coloured for a special day: the disc picture of that size
    itself, multiplied by the tint colour. Nothing is sharpened or clipped, so it
    keeps the disc's own detail (the small calendar moons use tinted_face, which
    adds contrast to stay readable at 24 pixels)."""
    colour, brightness, contrast = TINTS[name]
    if name in HINT_ONLY:
        colour = tuple(1 - (1 - c) * HINT_LARGE for c in colour)
        brightness = 1 + (brightness - 1) * HINT_LARGE
    face = np.asarray(Image.open(os.path.join(G, "disks-%d" % n, "00.png")).convert("RGBA")).astype(np.float32)
    rgb = np.clip(face[..., :3] * np.array(colour, dtype=np.float32) * brightness, 0, 255)
    return Image.fromarray(np.dstack([rgb, face[..., 3:]]).astype(np.uint8), "RGBA")


def disc(size, colour):
    """A smooth-edged disc of one colour filling a size x size picture."""
    scale = 4
    big = Image.new("RGBA", (size * scale, size * scale), (0, 0, 0, 0))
    ImageDraw.Draw(big).ellipse((0, 0, size * scale - 1, size * scale - 1), fill=colour)
    return big.resize((size, size), Image.LANCZOS)


SOLAR_MOON_DARK = 0.24     # brightness of the Moon's face where it covers the Sun (0 = flat black)
SOLAR_SUN_TEXTURE = 0.22   # how much of the moon picture's light and dark shows through the Sun's yellow
SOLAR_FADE = 0.55          # partial eclipses: width of the soft fade from the dark Moon into the yellow
                           # (in disc radii; 0 = hard edge)


def solar_picture(size, kind, step=0):
    """The eclipsed Sun as seen from the ground, size x size, clear outside.
    In keeping with the rest of the gadget it is built on the moon picture: the
    Moon in front of the Sun is that picture heavily shadowed (not flat black),
    and the Sun's bright part is yellow with a little of the same texture.
       kind "total"   dark Moon with the Sun's pale outer glow around it
            "ring"    dark Moon with a bright ring of Sun
            "partial" the Sun's disc with the Moon biting in; step 1..5 = about 20% ... 95% covered"""
    big = size * 4
    r = big / 2.0
    ys, xs = np.mgrid[0:big, 0:big]
    x = (xs + 0.5 - r) / r
    y = (ys + 0.5 - r) / r
    d = np.sqrt(x * x + y * y)
    rgba = np.zeros((big, big, 4), dtype=np.float32)
    edge = 2.0 / r                                          # smooth edges, about 2 big pixels

    def face_at(cx, cy, radius):
        """Brightness (0..1) of the moon picture drawn as a disc at (cx, cy)."""
        dia = max(2, int(round(2 * radius * r)))
        face = np.asarray(moon_face(dia).convert("RGBA")).astype(np.float32)[..., 0] / 255.0
        canvas = np.full((big, big), 0.6, dtype=np.float32)
        left = int(round((cx - radius + 1) * r)); top = int(round((cy - radius + 1) * r))
        x0, y0 = max(0, left), max(0, top)
        x1, y1 = min(big, left + dia), min(big, top + dia)
        if x1 > x0 and y1 > y0:
            canvas[y0:y1, x0:x1] = face[y0 - top:y1 - top, x0 - left:x1 - left]
        return canvas

    def put(mask, colour, texture=None, amount=1.0):
        m = np.clip(mask, 0, 1)[..., None]
        col = np.zeros((big, big, 3), dtype=np.float32)
        col[...] = colour
        if texture is not None:
            col = col * ((1 - amount) + amount * texture[..., None])
        rgba[..., :3] = rgba[..., :3] * (1 - m) + col * m
        rgba[..., 3:] = np.maximum(rgba[..., 3:], m * 255)

    def dark_moon(mask, cx, cy, radius):
        # the Moon's own face, heavily shadowed, slightly warm
        put(mask, (255 * SOLAR_MOON_DARK, 245 * SOLAR_MOON_DARK, 225 * SOLAR_MOON_DARK), face_at(cx, cy, radius), 1.0)

    if kind == "total":
        moon = 0.56
        glow = np.clip(1 - (d - moon) / (1.0 - moon), 0, 1) ** 2.2        # fades out to the picture's edge
        rgba[..., :3] = (235, 240, 255)
        rgba[..., 3] = glow * 235
        dark_moon((moon - d) / edge + 0.5, 0, 0, moon)
    elif kind == "ring":
        moon, sun = 0.80, 0.93
        glow = np.clip(1 - (d - sun) / (1.0 - sun), 0, 1) ** 2
        rgba[..., :3] = (255, 150, 40)
        rgba[..., 3] = glow * 200
        put((sun - d) / edge + 0.5, (255, 230, 130))
        dark_moon((moon - d) / edge + 0.5, 0, 0, moon)
    else:
        sun = 0.93
        covered = [0.20, 0.40, 0.60, 0.80, 0.95][step - 1]
        glow = np.clip(1 - (d - sun) / (1.0 - sun), 0, 1) ** 2
        rgba[..., :3] = (255, 170, 50)
        rgba[..., 3] = glow * 150
        # One disc, built on the moon picture: shadowed where the Moon covers the
        # Sun, yellow and lightened where the Sun still shows, with the yellow
        # fading in gradually from the edge of the dark part (no hard line).
        face = face_at(0, 0, sun)
        dark = np.stack([face * 255 * SOLAR_MOON_DARK, face * 245 * SOLAR_MOON_DARK, face * 225 * SOLAR_MOON_DARK], axis=-1)
        texture = (1 - SOLAR_SUN_TEXTURE) + SOLAR_SUN_TEXTURE * np.clip(face / 0.75, 0, 1.25)
        yellow = np.stack([255 * texture, 228 * texture, 120 * texture], axis=-1)
        # the Moon comes in from the upper right
        offset = sun * 2 * (1 - covered)
        mx, my = offset * 0.77, -offset * 0.64
        dm = np.sqrt((x - mx) ** 2 + (y - my) ** 2)
        # a thin crescent gets a narrower fade, so its outer edge still reaches full yellow
        fade = min(SOLAR_FADE, offset * 0.85)
        t = np.clip((dm - sun) / fade + 0.04, 0, 1) if fade > 0 else (dm > sun).astype(np.float32)
        t = (t * t * (3 - 2 * t)) ** 0.75                     # smooth fade, a little quicker to reach full yellow
        blend = dark * (1 - t[..., None]) + yellow * t[..., None]
        on_disc = np.clip((sun - d) / edge + 0.5, 0, 1)[..., None]
        rgba[..., :3] = rgba[..., :3] * (1 - on_disc) + blend * on_disc
        rgba[..., 3:] = np.maximum(rgba[..., 3:], on_disc * 255)
    out = Image.fromarray(np.clip(rgba, 0, 255).astype(np.uint8), "RGBA")
    return out.resize((size, size), Image.LANCZOS)


SOLAR_PICTURES = [("sol_total", "total", 0), ("sol_ring", "ring", 0)] + [("sol_p%d" % i, "partial", i) for i in range(1, 6)]


def make_calendar_tints():
    out_dir = os.path.join(G, "calendar")
    for old in ("quarter.png", "blue.png"):          # the old markers are no longer used
        if os.path.exists(os.path.join(out_dir, old)):
            os.remove(os.path.join(out_dir, old))
    for name in TINTS:
        cell = Image.new("RGBA", (CAL_CELL, CAL_CELL), (0, 0, 0, 0))
        cell.paste(tinted_face(CAL_MOON * 4, name, small=True).resize((CAL_MOON, CAL_MOON), Image.LANCZOS), CAL_OFFSET)
        cell.save(os.path.join(out_dir, "tint_%s.png" % name), optimize=True)
    # solar eclipses seen from here: a small picture of the Sun over the day's (dark) moon
    for name, kind, step in SOLAR_PICTURES:
        cell = Image.new("RGBA", (CAL_CELL, CAL_CELL), (0, 0, 0, 0))
        # same size and place as the moon under it, so nothing is cut off at the cell's edge
        # (until v1.8 it was 4 pixels larger and lost 2 pixels on the right and at the bottom)
        cell.paste(solar_picture(CAL_MOON, kind, step), CAL_OFFSET)
        cell.save(os.path.join(out_dir, name + ".png"), optimize=True)


def make_heading_moons():
    """Ready-made small moons for the info pages' heading on a special day: the
    day's moon with its tint or solar eclipse picture already laid over it
    (calendar/c_<mark>_<phase>.png). Only the phases that can occur on such a
    day are made: within 14 degrees of full moon for the tints, of new moon for
    the solar eclipses."""
    cal = os.path.join(G, "calendar")
    marks = ["tint_" + name for name in TINTS] + [name for name, kind, step in SOLAR_PICTURES]
    for mark in marks:
        over = Image.open(os.path.join(cal, mark + ".png")).convert("RGBA")
        middle = 180 if mark.startswith("sol_") else 0
        for offset in range(-14, 15, 2):
            phase = (middle + offset) % 360
            moon = Image.open(os.path.join(cal, "m%03d.png" % phase)).convert("RGBA")
            Image.alpha_composite(moon, over).save(os.path.join(cal, "c_%s_%03d.png" % (mark, phase)), optimize=True)


def all_sizes():
    """Every size the main moon can have (one disks-<size> folder each)."""
    return sorted(int(name[6:]) for name in os.listdir(G) if name.startswith("disks-"))


def make_eclipse_overlays():
    """Overlays for the main moon, in a folder eclipse-<size> for every size:
    colour tints, the red disc of totality, the Earth's shadow biting in from the
    left in 25 steps (b004 ... b100 = share of the Moon's diameter covered, in
    percent; the gadget turns the picture to the direction the shadow really
    comes from) and the solar eclipse pictures."""
    for n in all_sizes():
        out_dir = os.path.join(G, "eclipse-%d" % n)
        os.makedirs(out_dir, exist_ok=True)
        big_tint(n, "honey").save(os.path.join(out_dir, "honey.png"), optimize=True)
        big_tint(n, "blue").save(os.path.join(out_dir, "blue.png"), optimize=True)
        big_tint(n, "blood").save(os.path.join(out_dir, "total.png"), optimize=True)
        for name, kind, step in SOLAR_PICTURES:
            solar_picture(n, kind, step).save(os.path.join(out_dir, name + ".png"), optimize=True)

        r = n / 2.0
        ys, xs = np.mgrid[0:n, 0:n]
        x = (xs + 0.5 - r) / r
        y = (ys + 0.5 - r) / r
        # smooth edge, at the disc's own radius: a shadow reaching the picture's
        # edge shows as a dark ring round the moon
        on_moon = np.clip((MOON_RADIUS - np.sqrt(x * x + y * y)) * r + 0.5, 0, 1)
        for percent in range(4, 101, 4):
            covered = percent / 100.0
            centre = -(SHADOW_RADIUS + 1 - 2 * covered)                        # shadow centre, left of the Moon
            dist = np.sqrt((x - centre) ** 2 + y * y)
            inside = np.clip((SHADOW_RADIUS - dist) / 0.10 + 0.5, 0, 1)         # soft shadow edge
            alpha = (inside * on_moon * SHADOW_STRENGTH).astype(np.uint8)
            rgb = np.zeros((n, n, 3), dtype=np.uint8)
            rgb[...] = SHADOW_COLOUR
            Image.fromarray(np.dstack([rgb, alpha]), "RGBA").save(os.path.join(out_dir, "b%03d.png" % percent), optimize=True)


def make_panel(name, width, height):
    """A black panel in an even, rounded, brushed-metal style frame."""
    scale = 4
    W, H = width * scale, height * scale
    radius, border = 9 * scale, 4 * scale
    # frame: light at the top, darker at the bottom, with a bright inner line
    shade = np.linspace(225, 120, H).astype(np.uint8)[:, None].repeat(W, axis=1)
    frame = Image.merge("RGB", [Image.fromarray(shade, "L")] * 3)
    mask = Image.new("L", (W, H), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, W - 1, H - 1), radius, fill=255)
    panel = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    panel.paste(frame, (0, 0), mask)
    draw = ImageDraw.Draw(panel)
    draw.rounded_rectangle((0, 0, W - 1, H - 1), radius, outline=(40, 40, 40, 255), width=scale)                    # dark outer edge
    draw.rounded_rectangle((border, border, W - 1 - border, H - 1 - border), radius - border, fill=(0, 0, 0, 255),
                           outline=(60, 60, 60, 255), width=scale)                                               # black inside
    panel.resize((width, height), Image.LANCZOS).save(os.path.join(G, "graphics", name), optimize=True)


def make_larger_sizes():
    """Extra sizes, made from the 300 pictures (until the NASA moon map is in,
    the two larger ones are simply those scaled up)."""
    for size in NEW_SIZES:
        for kind in ("disks", "masks"):
            src_dir = os.path.join(G, "%s-300" % kind)
            out_dir = os.path.join(G, "%s-%d" % (kind, size))
            os.makedirs(out_dir, exist_ok=True)
            for name in os.listdir(src_dir):
                Image.open(os.path.join(src_dir, name)).resize((size, size), Image.LANCZOS).save(
                    os.path.join(out_dir, name), optimize=True)


def add_missing_extinction():
    for name in os.listdir(G):
        if name.startswith("masks-"):
            shutil.copyfile(os.path.join(G, name, "180.png"), os.path.join(G, name, "extinction.png"))


def pack():
    out = os.path.join(HERE, "..", "MoonPhaseII.gadget")     # the original's file name
    if os.path.exists(out):
        os.remove(out)
    count = 0
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for root, dirs, files in os.walk(G):
            dirs.sort()
            for f in sorted(files):
                path = os.path.join(root, f)
                z.write(path, os.path.relpath(path, G).replace(os.sep, "/"))
                count += 1
    print("MoonPhaseII.gadget: %d files, %.1f MB" % (count, os.path.getsize(out) / 1048576))


if __name__ == "__main__":
    make_calendar_moons()
    make_calendar_tints()
    make_heading_moons()
    make_panel("PanelCalendar.png", 208, 224)
    make_panel("PanelData.png", 180, 250)
    make_larger_sizes()
    make_eclipse_overlays()          # after the sizes exist: one overlay set per size
    add_missing_extinction()
    pack()
