# Modernized Win7 Desktop Gadgets

Windows 7 desktop gadgets repaired and improved so they work properly on
Windows 10 and Windows 11.

Many of the old gadgets still run, but a good number are broken in small or
large ways: they depended on Adobe Flash, draw pink edges, freeze when
resized, jump around at start-up, or only come in sizes meant for 2009
screens. This repository collects fixed copies, with the source and the
scripts used to build them.

These are unofficial copies of other people's gadgets, and all credit for
them belongs to their original authors. See [NOTICE.md](NOTICE.md) and
[docs/sources.md](docs/sources.md).

## Goals

- Make gadgets work on Windows 11 with the classic gadget host, without extra helper software.
- Remove dead dependencies (Adobe Flash, online services that no longer exist).
- Fix drawing and positioning faults on current Windows.
- Add larger sizes and sharper pictures for current screens.
- Keep each gadget's original look, behaviour and astronomy code. Change as little as needed.
- Record every change, and what was learned about the host, so others can repair more gadgets.

## Gadgets

Download the `.gadget` files from the [Releases](../../releases) page.

| Gadget | File | Version | Based on | Main changes |
|---|---|---|---|---|
| Earth Phase II | `EarthPhaseII.gadget` | 2.1.0 | Earth Phase 1.1.4, Mark Crossley | Flash removed, globe drawn in script; NASA monthly maps, city lights, clouds |
| Moon Phase II | `MoonPhaseII.gadget` | 2.0.0 | Moon Phase II 1.6.0, Mark Crossley | Start-up position and freeze fixes; more sizes; moon pictures in the calendar; eclipses; special full moons; info panel for special days |
| World Sunlight Map | `WorldSunlightMap.gadget` | 2.3.0 | World Sunlight Map 1.0.0.0, g/christensen | Pink drawing fixed; show a region; NASA monthly maps and city lights; sizes up to 2880 wide; soft day/night edge |
| Digitalclock | `Digital.gadget` | 2.3.2 | Digitalclock 2.3, schnawel007 | 12-hour mode fix for time zones behind local time; first-start fix (no minutes/date on a new clock); info pages and tooltips follow the chosen language; English texts corrected |

Full lists of changes are in [changelogs](changelogs/).

## Installing

1. Install a gadget host (see below). These gadgets were tested with Desktop Gadgets Revived 2.0.
2. Double-click the `.gadget` file.

To update a gadget and keep its settings, install the new file under the
**same file name** as the one you installed before. The host keys settings on
the file name. More in [docs/gadget-host-notes.md](docs/gadget-host-notes.md).

Tested on Windows 11 23H2 and Windows 10 1809.

## Tools

- `tools/Set-Active-CPUCores-Colors-SystemMonitorII.ps1`: for Igor Bushyn's System Monitor II. In one run it (1) switches on the per-core bars for every CPU core your computer really has, and (2) colours those bars as one smooth gradient spread over your core count. It only edits the gadget's settings file; `-Preview` shows the result first.

## Building

Needs Python 3 with Pillow and numpy. Scripts use paths relative to their own folder.

```
cd src/_build
python3 build_textures.py            # Earth Phase: base pictures
python3 build_nasa_variant.py        # Earth Phase II: monthly maps, lights, clouds; packs EarthPhaseII.gadget
python3 build_sunlightmap_nasa.py    # Sunlight Map: NASA pictures for every size
python3 pack_gadgets.py              # packs WorldSunlightMap.gadget
```

Moon Phase II is built from the untouched original plus a list of changes:

```
cp -r src/_build/moon_original src/MoonPhaseII-Win11-NASA
cd src/_build
python3 moon_apply_changes.py        # code changes
python3 build_moon.py                # pictures, then src/MoonPhaseII.gadget
python3 build_moon_nasa.py           # NASA moon discs; writes release/MoonPhaseII.gadget
```

The Sunlight Map's large pictures (`images/w*/`) are not stored in the
repository; `build_sunlightmap_nasa.py` makes them from the NASA originals in
`src/_build/nasa/`.

## Where to get gadgets and gadget hosts

Windows 10 and 11 no longer include the gadget program.

### Gadget hosts

| Host | What it is | Links |
|---|---|---|
| Desktop Gadgets Revived | Microsoft's original gadget program, repackaged. Used for testing here. | [Site](https://gadgetsrevived.com/) · [MajorGeeks mirror](https://www.majorgeeks.com/files/details/desktop_gadgets_revived.html) |
| 8GadgetPack / GadgetPack | The same program plus a helper and about 40 bundled gadgets | [Site](https://gadgetpack.net/) · [Change log](https://gadgetpack.net/changelog.html) |

Background from Winaero, the site that presents Desktop Gadgets Revived:
[Desktop Gadgets for Windows 11](https://winaero.com/windows-7-desktop-gadgets-for-windows-11) ·
[Installer and gadget gallery](https://winaero.com/gadgets-revived-the-best-desktop-gadgets-package-gadgets-gallery)

### Gadget collections and authors

| Source | What you find there |
|---|---|
| [Gadgets Revived gallery](https://gadgetsrevived.com/) | Over 900 gadgets, per Winaero |
| [Win7Gadgets](http://win7gadgets.com/) | General gadget collection |
| [Igor Bushyn](https://windows10gadgets.pro/) | System Monitor II, Network Monitor II, Drives Monitor, GPU Monitor, Top Process Monitor |
| [Mark Crossley](http://www.wilmslowastro.com/) | Earth Phase, Moon Phase II (originals) |
| [g/christensen](https://github.com/GChristensen/sunligth-world-map-gadget) | World Sunlight Map (original) |

### NASA pictures used here

| Pictures | Source |
|---|---|
| Monthly daytime maps | [Blue Marble Next Generation](https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/) |
| Clouds | [Blue Marble collection](https://visibleearth.nasa.gov/collection/1484/blue-marble) |
| City lights | [Earth at Night](https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps) |

Full list with file names: [docs/sources.md](docs/sources.md).

> Gadgets run with full user rights, and many old download sites are unmaintained.
> Install gadgets only from sources you trust.

## Licence

The modifications, build scripts, tools and documentation are MIT licensed
([LICENSE](LICENSE)). The original gadgets remain their authors' property
([NOTICE.md](NOTICE.md)). NASA pictures are credited in [docs/sources.md](docs/sources.md).

## Maintainer

[0xEBJC](https://github.com/0xEBJC)
