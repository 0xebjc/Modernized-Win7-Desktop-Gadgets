Moon Phase II ReadMe
--------------------

Written by Mark Crossley 2007,2008,2009
Version 2 rebuilt for Windows 10 and 11 in 2026 by github.com/0xebjc

Originally ported from my Yahoo Widget of the same name.

I recommend that you always uninstall previous versions of the gadget then install a
new version, this cleans things up somewhat. Version 2 uses the same file name as the
original, so it will replace it anyway.

From version 2.0.0 the gadget has been written with Windows 10 and 11 in mind (it is
tested with the Desktop Gadgets Revived program). The behaviour of the gadget has
changed slightly to accommodate this:
- The 'smaller' size can now be 64, 96 or 130. The 'larger' size is whatever you
  configure in the setup dialog, anything from 64 to 600 - which confusingly could
  still be smaller than the 'smaller' size!
- The gadget stays where you put it at the screen edge, and you can switch between the
  small and large sizes even when they happen to be the same.

Q. What can the calendar do?
A. Quite a lot! Every day shows a real Moon picture. Lunar and
solar eclipses visible from your location are marked, as are blue Moons, honey Moons
and the traditional monthly full Moon names. Hold the mouse over one of these days
to see the times, then click and the gadget shows you the Moon at the height of the
event. You can click any other day to see its Moon too. The gadget goes back to
today when you change the month or close the calendar. The calendar button to the
left of the arrows will jump to any month between 1583 and 2499.

Q. What about eclipses?
A. During a lunar eclipse the Earth's shadow is drawn on the main Moon image, and
eclipses are noted on the data pages (double click the Moon to see those).

Q. Why is the Gadget file size so big?
A. Because I have no way of generating 3D graphics on the fly I have to pre-render all
the disk images and shadow masks up front. All these image files (and a set is
required for each available gadget size) make up virtually all the file size.

Q. Does the gadget need an Internet connection?
A. No. The only thing that goes on-line is the 'Check for updated version' button,
and that only knows about the original version 1.6.0 on my website.

I hope you enjoy this Gadget, feedback is always appreciated :).

Mark


Change Log
----------

v2.0.0 (Windows 11 rebuild, 2026)
- Fixed start-up position and the freeze when switching between the small and
  enlarged sizes
- Added sizes: enlarged 450 and 600, small 64 and 96
- Calendar: real Moon picture for each day, eclipses, special full moons,
  information panel and "go to month"
- Earth's shadow on the Moon during lunar eclipses
- New look for the data pages
- About tab: Donate button, e-mail link and credits

v1.6.0
- Added atmospheric extinction option
- Added dimming of Moon image when it is below the horizon
- Changed popup text to display in box - for extra readability
- Fixed spelling of Australia in locations.txt file
- Fixed spelling of calendar on pop-out menu

v1.5.2
- Removed the Info icon and made data available via a double click.
- Added checking for Gadget updates to the Config|About tab.
- Fixed 'Home Location' to also save and restore Country/City information

v1.5.1
- Location file still had Yugoslavia - now split into Bosnia, Croatia, Kosovo,
  Macedonia, Montenegro, Serbia, and Slovenia.  
- Changed data flyout to work via an Info icon, this allows the gadget to be dragged
  with the mouse.
- Fixed the docked size to 130 pixels, undocked is variable, this also works with
  Windows 7 that no longer has 'docking'.
- Implemented workaround for Windows 7 alert() override not working from .vbs file.
- Implemented workaround for Sidebar Gadgets locking up when resized to the same size.

v1.5.0
- Fixes compatibility issue with IE8
- Implements a workaround for Sidebar bug in Windows 7
- Changes the user entered date/time label from UTC to Local Time
- Fixes handling of time zone on user entered dates
- Improved location database, now organised by country/city (>4000 cities)
- Added new Lunar North/South up orientations
- Added current constellation

v1.4.3
- Fixes the China entries in location file that had been malformed

v1.4.2
- Adds missing range checking days of month
- Adds many more locations in China
- Adds a 'Today' button to user date/time setup.

v1.4.1
- Fixed bug in calendar that did not handle dates outside 2000-2099 correctly
- Adds missing range checking on user year (1582-2500)

v1.4.0
- Improved calendar, now highlights quarters and 'blue' Moons.
- Added 90 pixel image size.
- Images now rotate the shortest distance, rather than taking the 'long way round' when rotating through the zero degree position.
- Reduced filesize of images.
- Improved data display.
- Changed setup dialogs.
- Added the concept of a 'home' location.
- Added a location database of over 1,500 worldwide cities (courtesy of Chris Marriott - SkyMap Pro)

v1.3.0
- Now only displays fixed image sizes (130, 200, 300 pixel) to avoid Sidebar graphics issues.
- Minor changes to look'n'feel.

v1.2.0
- Added animation to the image rotation.
- Reworked images (reduced contrast).
- Calendar now shows user dates (before it always showed the current date).

v1.1.0
- Fixes 0.5 day bug (again).
- Fixed manually entered minutes (they were always set to 5).
- Improved shadow masks.

v1.0.0
- Fixes the age of the Moon calculation which was 0.5 day out.
- Adds libration calculations, and shows the libration in the data, and moves the image (larger disk sizes are needed to show this properly)
- Adds the ability to display the Moon in real-time, or enter your own date/time.
- Adds the capability of displaying a monthly calendar (shamefully borrowed from the great "Full Moon" gadget).
- Improved shadow mask/disk positioning in the images used and the calculations to display them.
- Increases the minimum disk size to overcome 'issues' in Sidebar scaling and rotating images.
- Decreases the step sizes in selecting the display size, hopefully you can get it closer to the size you want now.
- Adds localization for French, German, and Spanish languages.
