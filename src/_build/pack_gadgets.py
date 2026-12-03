#!/usr/bin/env python3
"""Packs the two gadget folders into .gadget files (a .gadget is a zip file).
Run after changing anything in EarthPhase-Win11 or WorldSunlightMap-Win11-NASA:
    python3 pack_gadgets.py
"""
import os, zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, "..")

def pack(name, out_name=None):
    folder = os.path.join(ROOT, name)
    out_name = out_name or name
    out = os.path.join(ROOT, out_name + ".gadget")
    if os.path.exists(out):
        os.remove(out)
    count = 0
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for root, dirs, files in os.walk(folder):
            dirs.sort()
            for f in sorted(files):
                path = os.path.join(root, f)
                z.write(path, os.path.relpath(path, folder).replace(os.sep, "/"))
                count += 1
    print("%s.gadget: %d files, %.1f MB" % (out_name, count, os.path.getsize(out) / 1048576))

pack("EarthPhase-Win11")
pack("WorldSunlightMap-Win11-NASA", "WorldSunlightMap")
