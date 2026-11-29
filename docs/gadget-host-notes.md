# How the gadget host behaves on Windows 10 and 11

Found by testing with Desktop Gadgets Revived 2.0 (Microsoft's own `sidebar.exe`)
on Windows 11 23H2 and Windows 10 1809. Useful when repairing other gadgets.

## Installing and settings

- A gadget is installed into a folder named after its `.gadget` **file name**, and the host's `settings.ini` finds each gadget by that folder name. To update a gadget and keep its settings, install the new one from a file with the same name. A different file name gives a second gadget with default settings.
- Installing or reinstalling resets the gadget's own `Settings.ini` inside its folder. The host's `settings.ini` (`%LOCALAPPDATA%\Microsoft\Windows Sidebar\`) holds positions, sizes and each gadget's saved options. It is UTF-16 LE with a byte-order mark.
- A `.gadget` file is an ordinary zip file.

## Position and size

- A gadget in its small (docked) state is pulled back fully on screen at every start. A gadget in its enlarged (undocked) state stays where it was put, even partly off screen, but only if it is clearly larger than its small state. Tested with a small state 180 px high: enlarged at 180 or 182 was pulled back, 200 was left alone.
- A gadget box narrower than about 96 px is misdrawn. Narrower than 130 px it is shifted sideways at start by the difference.
- Switching between small and enlarged with no change in size freezes the gadget. A one-pixel size change and back at that moment avoids it.
- Stacking order: whenever a gadget changes its own size, the host moves it to the front, so after start-up the order is "whoever resized last".

## Drawing

- The host does not scale pictures well. Each gadget size needs pictures made at that size.
- Half-transparent pixels over the gadget's transparent background are drawn pink or magenta. Use fully solid or fully transparent pixels there. Half-transparency over solid content (an alpha filter over an opaque picture) works.
- Adobe Flash is gone from Windows, so any gadget built round a `.swf` shows nothing.
- A gadget page can use the modern page mode (canvas) or reach the host's `System.Gadget` object (settings, docking), not both. Gadgets that need settings therefore stay in the old mode and must be written in old-style JavaScript.
