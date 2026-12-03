# Sources

Where the original gadgets and the pictures came from.

## Original gadgets and their authors

| Gadget | Author | Links |
|---|---|---|
| Earth Phase, Moon Phase II | Mark Crossley | Site: http://www.wilmslowastro.com/ <br> Contact: public@wilmslowastro.com (confirmed by the author, December 2026) <br> Also: http://www.markcrossley.co.uk/ (named in the gadgets; no longer online) |
| World Sunlight Map | g/christensen | Repository: https://github.com/GChristensen/sunligth-world-map-gadget <br> Author on GitHub: https://github.com/GChristensen |
| Digitalclock | schnawel007 | schnawel007.bplaced.net (named in the gadget; no longer online) |

Third-party parts inside the originals, as credited by their authors:

- Location database (Earth Phase, Moon Phase II): Chris Marriott, SkyMap Pro.
- Settings file manager (`SettingsManager.js`): Speednet, http://gadgets.speednet.biz/

## NASA pictures

All Earth pictures added in the rebuilds are from NASA and are free to reuse
with credit to NASA. The originals used are in `src/_build/nasa/`.

| Files in `src/_build/nasa/` | What | Source |
|---|---|---|
| `day_01.jpg` ... `day_12.jpg` | Blue Marble Next Generation, one map per month | https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/ <br> https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-topography-bathymetry/ |
| `night_2012.jpg`, `night_2012_13500.jpg` | Earth at Night 2012 (city lights) | https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps <br> https://svs.gsfc.nasa.gov/30876 |
| `clouds_2048.tif` | Blue Marble clouds | https://visibleearth.nasa.gov/collection/1484/blue-marble |

Credit line: NASA Earth Observatory / NASA Visible Earth.

Moon Phase II's moon pictures (from version 2.0.0): NASA LROC colour map,
https://svs.gsfc.nasa.gov/vis/a000000/a004700/a004720/lroc_color_poles_4k.tif
(kept as `src/_build/nasa_moon/lroc_color_poles_4k.tif`, 13 MB)

## Gadget hosts and collections

- Desktop Gadgets Revived: https://gadgetsrevived.com/
  - Winaero articles on the project:
    https://winaero.com/windows-7-desktop-gadgets-for-windows-11
    https://winaero.com/gadgets-revived-the-best-desktop-gadgets-package-gadgets-gallery
  - Installer mirror at MajorGeeks: https://www.majorgeeks.com/files/details/desktop_gadgets_revived.html
  - History (Neowin, Windows 8.1): https://www.neowin.net/news/desktop-gadgets-unofficially-comes-to-windows-81
- 8GadgetPack / GadgetPack: https://gadgetpack.net/ (change log: https://gadgetpack.net/changelog.html)
- Win7Gadgets: http://win7gadgets.com/
- Igor Bushyn's gadgets: https://windows10gadgets.pro/

## Live clouds (Earth Phase II, "Use real clouds")

- Live Cloud Maps by Matt Eason: https://github.com/matteason/live-cloud-maps
- Picture downloaded by the gadget: https://clouds.matteason.co.uk/images/1024x512/clouds.jpg
  (1024x512 and 2048x1024 exist; an address for a size the site does not have
  answers with a web page instead of a picture).
- `src/_build/nasa/clouds_real_2026-12-03.jpg` (the same picture) is what the stored cloud layer
  ("Use static clouds") is made from.
- `src/EarthPhase-Win11/clouds_live.jpg` is a complete download of 3 December 2026 (1024x512),
  shipped in the gadget so that "Use real clouds" shows real clouds on a machine that
  is never on-line. The gadget replaces it with each newer usable download.
- Licence terms still to be confirmed before a public release.
