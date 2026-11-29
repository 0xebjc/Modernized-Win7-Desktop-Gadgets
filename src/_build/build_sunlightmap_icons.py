#!/usr/bin/env python3
"""Makes the World Sunlight Map (Win11) gadget's two small pictures from its
"Realistic" map: icon.png (shown in the gadget gallery, 64 x 34) and drag.png
(shown while dragging it out of the gallery, 130 x 66). Each shows the map with
a sample day/night shadow inside the same rounded black frame as the gadget.
Run:   python3 build_sunlightmap_icons.py   (then pack_gadgets.py)
"""
import math, os
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
GADGET = os.path.join(HERE, "..", "WorldSunlightMap-Win11-NASA")
DAY = Image.open(os.path.join(GADGET, "images", "undocked", "realistic_day.png")).convert("RGB")
NIGHT = Image.open(os.path.join(GADGET, "images", "undocked", "realistic_night.png")).convert("RGB")

SUN_LAT, SUN_LON = 12.0, -75.0     # sample position of the Sun (daylight over the Americas)
LEFT_EDGE = -170.5                 # longitude at the map's left edge


def make(width, height, name):
    w, h = width - 2, height - 2                       # map area inside the 1 pixel frame
    day = DAY.resize((w, h), Image.LANCZOS)
    night = NIGHT.resize((w, h), Image.LANCZOS)
    out = Image.new("RGBA", (width, height), (0, 0, 0, 255))
    sd, cd = math.sin(math.radians(SUN_LAT)), math.cos(math.radians(SUN_LAT))
    for y in range(h):
        lat = math.radians(90 - (y + 0.5) * 180.0 / h)
        for x in range(w):
            lon = LEFT_EDGE + (x + 0.5) * 360.0 / w
            sun = math.sin(lat) * sd + math.cos(lat) * cd * math.cos(math.radians(lon - SUN_LON))
            out.putpixel((x + 1, y + 1), (day if sun >= 0 else night).getpixel((x, y)) + (255,))
    # Rounded corners, the same shape as the gadget's frame
    clear = (0, 0, 0, 0)
    for cx, cy in ((0, 0), (1, 0), (2, 0), (0, 1), (0, 2)):
        for x, y in ((cx, cy), (width - 1 - cx, cy), (cx, height - 1 - cy), (width - 1 - cx, height - 1 - cy)):
            out.putpixel((x, y), clear)
    for cx, cy in ((1, 1), (2, 1), (1, 2)):
        for x, y in ((cx, cy), (width - 1 - cx, cy), (cx, height - 1 - cy), (width - 1 - cx, height - 1 - cy)):
            out.putpixel((x, y), (0, 0, 0, 255))
    out.save(os.path.join(GADGET, name), optimize=True)
    print(name, out.size)


make(64, 34, "icon.png")
make(130, 66, "drag.png")
