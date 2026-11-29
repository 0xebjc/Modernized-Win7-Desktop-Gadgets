#!/usr/bin/env python3
"""Converts the flat world pictures into the data files the Earth Phase (Win11)
gadget reads (EarthPhase-Win11/textures/*.js).

Each source picture must be a normal flat world map: the whole world, twice as
wide as it is high, 180 degrees West at the left edge, North at the top.
To use different pictures, replace the src_*.jpg files next to this script and
run it again:   python3 build_textures.py
"""
import base64, os, sys
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "EarthPhase-Win11", "textures")

# name used by the gadget, source file, colour (3) or grey (1)
SOURCES = [
    ("map0",   "src_map0_default.jpg",     3),
    ("map1",   "src_map1_topographic.jpg", 3),
    ("map2",   "src_map2_seafloor.jpg",    3),
    ("lights", "src_lights.jpg",           3),
    ("clouds", "src_clouds.jpg",           1),
]
WIDTHS = [512, 1024]   # small globes use 512, large ones 1024

def main():
    os.makedirs(OUT, exist_ok=True)
    total = 0
    for name, src, channels in SOURCES:
        im = Image.open(os.path.join(HERE, src)).convert("RGB" if channels == 3 else "L")
        for w in WIDTHS:
            h = w // 2
            small = im.resize((w, h), Image.LANCZOS)
            raw = small.tobytes()
            assert len(raw) == w * h * channels
            b64 = base64.b64encode(raw).decode("ascii")
            path = os.path.join(OUT, "%s_%d.js" % (name, w))
            with open(path, "w", newline="\r\n") as f:
                f.write("// Earth picture data for the Earth Phase gadget (made by build_textures.py from %s)\n" % src)
                f.write('Earth3D.registerTexture("%s", %d, %d, %d, "%s");\n' % (name, w, h, channels, b64))
            total += os.path.getsize(path)
            print("%-18s %4dx%-4d %d channel(s)  %6.0f KB" % (os.path.basename(path), w, h, channels, os.path.getsize(path) / 1024))
    print("total %.1f MB" % (total / 1048576))

if __name__ == "__main__":
    main()
