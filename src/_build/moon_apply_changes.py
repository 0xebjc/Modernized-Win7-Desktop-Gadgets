#!/usr/bin/env python3
"""Applies the Windows 11 rebuild's code changes to a fresh copy of Moon Phase II.
Run by build_moon.py; expects ../MoonPhaseII-Win11-NASA to be an untouched copy
of the original gadget's files. Each change must match the original text exactly
once, otherwise the script stops (so nothing is half-applied silently)."""
import os

HERE = os.path.dirname(os.path.abspath(__file__))
G = os.path.join(HERE, "..", "MoonPhaseII-Win11-NASA")


def edit(path, enc, pairs):
    """Replaces text in a file, keeping its encoding and line endings."""
    full = os.path.join(G, path)
    text = open(full, "rb").read().decode(enc)
    crlf = "\r\n" in text
    text = text.replace("\r\n", "\n")
    for old, new in pairs:
        if text.count(old) != 1:
            raise SystemExit("%s: expected exactly one match for:\n%s" % (path, old))
        text = text.replace(old, new)
    if crlf:
        text = text.replace("\n", "\r\n")
    open(full, "wb").write(text.encode(enc))


# Own identity (the visible name stays "Moon Phase II", as in the original)
edit("gadget.xml", "utf-8", [
    ("<namespace>MarkCrossley.co.uk</namespace>", "<namespace>MarkCrossley.co.uk.win11.nasa</namespace>"),
])

# Main script: keep the moon, shadow and dimming layers at one place and size
edit("moon_phase_ii.js", "utf-8", [
    ("""	else
		//show as normal
		gExtinction.opacity = 0;
""", """	else
		//show as normal
		gExtinction.opacity = 0;

	//Win11 rebuild: changing a layer's picture can reset its size and position,
	//which left the dimming layer small and off-centre on an enlarged moon.
	fitLayers();
"""),
    ("""//If we resize the image, we now animate the rescaling
function resizeImages(newSize)""", """//Win11 rebuild: the gadget host misdraws a gadget smaller than about 96 pixels
//while the info panel opens (the moon was stretched for a moment at the 64
//size). So the gadget's own box never goes below this, and a smaller moon is
//drawn in the middle of it with nothing around it.
var MIN_GADGET_BOX = 96;

//Win11 rebuild: puts the moon, shadow and dimming layers at the same place and size.
function fitLayers()
{
	var size = g_intLastSize;
	if (!size) return;
	//the gadget itself is never smaller than MIN_GADGET_BOX; a smaller moon sits in its middle
	var margin = (size < MIN_GADGET_BOX) ? Math.floor((MIN_GADGET_BOX - size) / 2) : 0;
	var layers = [gMoon, gExtinction, gMask];
	for (var i = 0; i < layers.length; i++)
	{
		try
		{
			layers[i].left = margin;
			layers[i].top = margin;
			layers[i].width = size;
			layers[i].height = size;
		}
		catch (e) {}
	}
}

//If we resize the image, we now animate the rescaling
function resizeImages(newSize)"""),
    ("""	g_intLastSize = newSize;
}""", """	g_intLastSize = newSize;
	fitLayers();
}"""),
    ("""	mainBody.style.height = mainBody.style.width = newSize;

	popup_Image.style.top = newSize/2 - 27;
	popup_Image.style.left = newSize/2 - 35;
""", """	//Win11 rebuild: the gadget's box has a smallest size (see MIN_GADGET_BOX)
	var boxSize = (newSize < MIN_GADGET_BOX) ? MIN_GADGET_BOX : newSize;
	mainBody.style.height = mainBody.style.width = boxSize;

	popup_Image.style.top = boxSize/2 - 27;
	popup_Image.style.left = boxSize/2 - 35;
"""),
    # Brighter moon by default: no dimming near or below the horizon
    # (both are still in the settings)
    ('SettingsManager.getValue("View","extinction","1")', 'SettingsManager.getValue("View","extinction","0")'),
    ('SettingsManager.getValue("View","dimming","5")', 'SettingsManager.getValue("View","dimming","0")'),
])
edit("Settings.ini", "latin-1", [('extinction="1"', 'extinction="0"'), ('dimming="5"', 'dimming="0"')])

# Larger sizes in the settings
edit("setup.html", "utf-16", [
    ('<option value="300">300</option>',
     '<option value="300">300</option>\n\t\t\t\t<option value="450">450</option>\n\t\t\t\t<option value="600">600</option>'),
])

# Panels: each gets its own exact-size frame picture (the shared one was stretched unevenly)
edit("Calendar.html", "utf-16", [('src="graphics/BackgroundData.png"', 'src="graphics/PanelCalendar.png"')])
edit("MoonData.html", "utf-16", [('src="graphics/BackgroundData.png"', 'src="graphics/PanelData.png"')])

# Calendar
edit("calendar.js", "ascii", [
    ("""		//Work out what the start date is the first row/column.
		//Starting the week on a Monday means that we may have months with 6 rows if the first day is a Sunday...
		var	stepDate = new Date(dispYear, dispMonth, 1 - displayDate.getDay() + 1);

		//so horrible kludge to subtract a week if the calendar will start on the 2nd.
		if (stepDate.getDate() == 2) stepDate.setDate(stepDate.getDate()-7);
""", """		//Work out what the start date is the first row/column.
		//Win11 rebuild: the gadget's location, for eclipses (longitude: east is
		//positive, west negative - in the gadget and in the eclipse code alike).
		var placeLat = System.Gadget.document.parentWindow.observer.latitude;
		var placeLonEast = System.Gadget.document.parentWindow.observer.longitude;

		//Win11 rebuild: special days of this year (eclipses seen from here, blue moon,
		//honey moon), worked out from the exact new and full moon times and counted
		//in local days. See eclipse.js.
		var specialMarks = specialDayMarks(System.Gadget.document.parentWindow.moons(dispYear), placeLat, placeLonEast);

		//Win11 rebuild: the week starts on Sunday.
		var	stepDate = new Date(dispYear, dispMonth, 1 - displayDate.getDay());
"""),
    ("""			if (iColumn<5)
				var colour = "White";
			else
				var colour = "Cyan"
			var	iLeft = iColumn * this.CellWidth + 6;
			var	oText = this.Background.addTextObject(LANG.Weekdays[(iColumn+1)%7], "Arial", 10, colour, iLeft + 4, this.GridTop - 10);""",
     """			var colour = "White";
			var	iLeft = iColumn * this.CellWidth + 6;
			var	oText = this.Background.addTextObject(LANG.Weekdays[iColumn], "Arial", 10, colour, iLeft + 4, this.GridTop - 10);"""),
    ("""					//round image to nearest even number
					imgName = Math.round(imgName/6)*6;
					if (imgName > 180) imgName = 360-imgName;
					//For the Mask construct a 3 digit text number for filename
					imgName = "00" + imgName;
					imgName = "calendar/" + imgName.substring(imgName.length, imgName.length - 3) + ".png";

					var	oImage = this.Background.addImageObject(imgName, iLeft, vTop);
					if (arrMoonPos[5] > 180) oImage.rotation = 180;
""", """					//Win11 rebuild: a real moon picture for every 2 degrees of phase,
					//calendar/m000.png (full) ... m180.png (new) ... m358.png.
					//Waxing and waning have their own pictures, so nothing is turned upside down.
					imgName = (Math.round(imgName/2)*2) % 360;
					imgName = "00" + imgName;
					imgName = "calendar/m" + imgName.substring(imgName.length, imgName.length - 3) + ".png";

					var	oImage = this.Background.addImageObject(imgName, iLeft, vTop);

					//special day? lay its colour tint or eclipse picture over the moon
					var specialMark = specialMarks[dayKey(stepDate)];
					if (specialMark)
						var oSpecial = this.Background.addImageObject("calendar/" + specialMark + ".png", iLeft, vTop);
"""),
    ("""					var colour = "White";
					var oText = this.Background.addTextObject(stepDate.getDate(), "Arial", 9, colour, iLeft+14, vTop+8);
					//var oText = this.Background.addTextObject(Math.round(arrMoonPos[5]), "Arial", 9, colour, iLeft+14, vTop+8);
					oText.left = iLeft + 15 - Math.floor(oText.width/2);
					oText.addGlow("Black",1,70);
""", """					//Win11 rebuild: day number at the top left of the moon
					var colour = "White";
					var oText = this.Background.addTextObject(stepDate.getDate(), "Arial", 9, colour, iLeft, vTop - 2);
					oText.addGlow("Black",1,90);
"""),
    ('						oText.color = "Red";', '						oText.color = "Yellow";'),
])
# ---- Info pages: easier to read on black ----
# Colours are set once, in MoonData.html: labels light grey, values (bold) soft
# yellow, section headings (underlined) light blue, UTC times grey.
edit("MoonData.html", "utf-16", [
    ("""		<script language="javascript" src="dataflyout.js" type="text/javascript"></script>
""", """		<script language="javascript" src="dataflyout.js" type="text/javascript"></script>
		<style type="text/css">
			#textArea { color: #DCDCDC; }
			#textArea b { color: #FFE08A; }
			#textArea u { color: #8FC7FF; }
			#textArea .phaseName { color: #FFFFFF; font-size: x-small; font-weight: bold; }
			#textArea .utc { color: #A0A0A0; }
			#textArea img.phaseMoon { vertical-align: middle; margin-left: 3px; border: 0; }
		</style>
"""),
    # the panel is a little taller, to make room for the moon picture in the heading
    ("width: 180px; height: 230px; z-index: -999", "width: 180px; height: 250px; z-index: -999"),
])
edit("MoonPhaseII.css", "utf-8-sig", [
    ("""#dataBody
{
	margin: 0px;
	border: 0px;
 	width:180px; 
	height:230px;
}""", """#dataBody
{
	margin: 0px;
	border: 0px;
 	width:180px; 
	height:250px;
}"""),
])
edit("moon_phase_ii.js", "utf-8", [
    # Both pages start with the phase name and that day's moon from the calendar
    ("""	g_strTextPage1 = "<span style='font-size:x-small;'><b>" + strPhaseName + "</b></span><br>" +
""", """	var calMoon = "00" + ((Math.round(arrMoonPos[5]/2)*2) % 360);
	calMoon = calMoon.substring(calMoon.length, calMoon.length - 3);
	//on a special day (eclipse seen from here, blue moon, honey moon) the small moon
	//gets the same look as in the calendar; those pictures exist for phases within
	//14 degrees of full moon (tints) or of new moon (solar eclipses)
	var headMoon = "calendar/m" + calMoon + ".png";
	var headMark = specialDayMarks(mfn, observer.latitude, observer.longitude)[dayKey(locDate)];
	if (headMark)
	{
		var headPhase = +calMoon;
		var fromPeak = (headMark.substring(0, 4) == "sol_") ? Math.abs(headPhase - 180) : Math.min(headPhase, 360 - headPhase);
		if (fromPeak <= 14)
			headMoon = "calendar/c_" + headMark + "_" + calMoon + ".png";
	}
	var strHeader = "<span class='phaseName'>" + strPhaseName + "</span>" +
					"<img class='phaseMoon' src='" + headMoon + "' width='28' height='28' alt=''>";
	g_strTextPage1 = strHeader + "<br>" +
"""),
    ("""	g_strTextPage2 = "";
""", """	g_strTextPage2 = strHeader + "<br>";
"""),
    ("""		g_strTextPage2 += (i%2) ? "<b>" + LANG.FullMoon + "</b><br>": "<b>" + LANG.NewMoon + "</b><br>";
""", """		g_strTextPage2 += (i%2) ? "<b><u>" + LANG.FullMoon + "</u></b><br>": "<b><u>" + LANG.NewMoon + "</u></b><br>";
		g_strTextPage2 += "<span class='utc'>";
"""),
    ("""		g_strTextPage2 += ((nextm[5]<10) ? ":0" : ":") + nextm[5]+" UTC<br>";
""", """		g_strTextPage2 += ((nextm[5]<10) ? ":0" : ":") + nextm[5]+" UTC</span><br><b>";
"""),
    ("""		g_strTextPage2 += ((locDate.getMinutes()<10) ? ":0" : ":") + locDate.getMinutes()+ " " + LANG.Local + "<br>";
""", """		g_strTextPage2 += ((locDate.getMinutes()<10) ? ":0" : ":") + locDate.getMinutes()+ " " + LANG.Local + "</b><br>";
"""),
])
# ---- Info pages: the "back" arrow of page 2 sits where the "next" arrow of page 1 is
edit("MoonData.html", "utf-16", [
    ('id="PrevPageButton" onmouseover="this.src=\'graphics/ButtonLeftPressed.png\'" onmouseout="this.src=\'graphics/ButtonLeft.png\'" onmousedown="gMoonData.PreviousPage()" style="position: absolute; left: 130px; top: 7px;',
     'id="PrevPageButton" onmouseover="this.src=\'graphics/ButtonLeftPressed.png\'" onmouseout="this.src=\'graphics/ButtonLeft.png\'" onmousedown="gMoonData.PreviousPage()" style="position: absolute; left: 150px; top: 7px;'),
])

# ---- Calendar panel: tall enough for months that need six rows (one size for every month)
edit("Calendar.html", "utf-16", [
    ("width: 208px; height: 212px; z-index: -999", "width: 208px; height: 224px; z-index: -999"),
])
edit("MoonPhaseII.css", "utf-8-sig", [
    ("""	width:208px; 
	height:212px;""", """	width:208px; 
	height:224px;"""),
])
# ---- Special moons: eclipse shadow ("blood moon"), honey moon, blue moon ----
import shutil
shutil.copyfile(os.path.join(HERE, "moon_new_files", "eclipse.js"), os.path.join(G, "eclipse.js"))

edit("MoonPhase.html", "utf-16", [
    ("""		<script language="javascript" src="extinction.js"  type="text/javascript"></script>
""", """		<script language="javascript" src="extinction.js"  type="text/javascript"></script>
		<script language="javascript" src="eclipse.js"  type="text/javascript"></script>
"""),
])
edit("Calendar.html", "utf-16", [
    ("""		<script language="javascript" src="datetime.js" type="text/javascript"></script>
""", """		<script language="javascript" src="datetime.js" type="text/javascript"></script>
		<script language="javascript" src="eclipse.js" type="text/javascript"></script>
"""),
])

edit("moon_phase_ii.js", "utf-8", [
    ("var gMoon, gMask, gExtinction;", "var gMoon, gMask, gExtinction, gEclipse;\nvar gEclipseTurn = 0;\t\t\t//direction of the Earth's shadow during an eclipse"),
    ("""	gMask = background.addImageObject("", 0, 0);
""", """	gMask = background.addImageObject("", 0, 0);
	//Win11 rebuild: top layer for the eclipse shadow or a special full moon's colour
	gEclipse = background.addImageObject("", 0, 0);
	gEclipse.opacity = 0;
"""),
    ("	var layers = [gMoon, gExtinction, gMask];", "	var layers = [gMoon, gExtinction, gMask, gEclipse];"),
    ("""	//Win11 rebuild: changing a layer's picture can reset its size and position,
""", """	//Win11 rebuild: during a lunar eclipse the Earth's shadow is laid over the Moon
	//(red in totality - a "blood moon"); on the day of a honey moon (June's full
	//moon) or a blue moon (second full moon in a month) the Moon gets a light tint.
	var special = "";
	gEclipseTurn = 0;
	var shadow = eclipseShadowNow(jdNow);
	if (shadow)
	{
		if (shadow.total)
			special = "total";
		else
		{
			var bite = Math.round(shadow.covered * 25) * 4;
			if (bite < 4) bite = 4;
			if (bite > 100) bite = 100;
			special = "b" + (bite < 10 ? "00" : (bite < 100 ? "0" : "")) + bite;
			gEclipseTurn = shadow.angle;
		}
	}
	else
	{
		//a solar eclipse that can be seen from here, right now?
		//(longitude: east positive, as the gadget keeps it)
		var sol = solarEclipseMoment(solarEclipseNear(jdNow), jdNow, observer.latitude, observer.longitude);
		if (sol.type > 0)
			special = solarPictureName(sol.type, sol.magnitude);
		else
			special = specialFullMoonTint(mfn, locDate);
	}

	if (special != "")
	{
		gEclipse.src = "eclipse-" + imageSize + "/" + special + ".png";
		gEclipse.opacity = 100;
	}
	else
		gEclipse.opacity = 0;

	//a solar eclipse picture shows the Sun and replaces the (dark) Moon picture
	if (special.substring(0, 4) == "sol_")
	{
		gMoon.opacity = 0;
		gMask.opacity = 0;
		gExtinction.opacity = 0;
	}
	else
	{
		gMoon.opacity = 100;
		gMask.opacity = PREF.Opacity;
	}

	//Win11 rebuild: changing a layer's picture can reset its size and position,
"""),
    ("""	var arrAngles = longWayRound(gMoon.rotation, gIendAngle);
""", """	//Win11 rebuild: the eclipse shadow turns with the Moon's picture
	gEclipse.rotation = rev(gIendAngle + gEclipseTurn);

	var arrAngles = longWayRound(gMoon.rotation, gIendAngle);
"""),
    # second info page: traditional name and eclipse note under each full moon
    ("""		g_strTextPage2 += (i%2) ? "<b><u>" + LANG.FullMoon + "</u></b><br>": "<b><u>" + LANG.NewMoon + "</u></b><br>";
""", """		if (i%2)
		{
			g_strTextPage2 += "<b><u>" + LANG.FullMoon + "</u></b> <span class='moonName'>" + fullMoonName(locDate.getMonth()) + "</span><br>";
			var ecl = lunarEclipseNear(mfn[i]);
			var seen = lunarEclipseVisibleAt(ecl, observer.latitude, observer.longitude) ? "" : " (not visible here)";
			if (ecl.type == 2)
				g_strTextPage2 += "<span class='blood'>Blood Moon - total eclipse" + seen + "</span><br>";
			else if (ecl.type == 1)
				g_strTextPage2 += "<span class='blood'>Partial eclipse " + Math.round(ecl.magnitude * 100) + "%" + seen + "</span><br>";
		}
		else
		{
			g_strTextPage2 += "<b><u>" + LANG.NewMoon + "</u></b><br>";
			var sole = solarEclipseNear(mfn[i]);
			if (sole.type > 0)
			{
				var here = solarEclipseAt(sole, observer.latitude, observer.longitude);
				var kinds = ["", "partial", "annular (ring)", "total"];
				g_strTextPage2 += "<span class='solar'>Solar eclipse: " + kinds[sole.type] + "<br>";
				if (here.type == 0)
					g_strTextPage2 += "not visible here";
				else if (here.type == 1)
					g_strTextPage2 += "here: partial, " + Math.round(here.magnitude * 100) + "%";
				else
					g_strTextPage2 += "here: " + kinds[here.type];
				g_strTextPage2 += "</span><br>";
			}
		}
"""),
])
edit("MoonData.html", "utf-16", [
    ("""			#textArea .utc { color: #A0A0A0; }
""", """			#textArea .utc { color: #A0A0A0; }
			#textArea .moonName { color: #FFC56B; }
			#textArea .blood { color: #FF6A4A; font-weight: bold; }
			#textArea .solar { color: #FFB13B; font-weight: bold; }
"""),
])

# Calendar: no ring on the main phase days any more; special full moons get a colour tint
edit("calendar.js", "ascii", [
    ("""						if (qrtr > 0)
						{
							if (qrtr == 4 && blue == 1)
								var oQuarter = this.Background.addImageObject("calendar/blue.png", iLeft, vTop);
							else
								var oQuarter = this.Background.addImageObject("calendar/quarter.png", iLeft, vTop);

							if (qrtr == 4) blue++;
						}
""", """						//Win11 rebuild: the main phase days are no longer marked here;
						//special days are marked further down, from specialMarks.
"""),
])
# ---- Small size: 130 as before, or 96 (the size of the Full Moon gadget) ----
edit("moon_phase_ii.js", "utf-8", [
    ("""	PREF.Size  = SettingsManager.getValue("View","img_size","130");
""", """	PREF.Size  = SettingsManager.getValue("View","img_size","130");
	//Win11 rebuild: size of the small (not enlarged) moon
	PREF.SmallSize = +SettingsManager.getValue("View","small_size","130");
	if (PREF.SmallSize != 96 && PREF.SmallSize != 64) PREF.SmallSize = 130;
"""),
    # the gadget host shows pictures at their own size, so the small size needs its own picture set
    ("""    	if (System.Gadget.docked)
		var imageSize = "130";
""", """    	if (System.Gadget.docked)
		var imageSize = "" + (PREF.SmallSize ? PREF.SmallSize : 130);
"""),
    ("""function checkState()
{
    if (System.Gadget.docked)
    {
        resizeImages(130);
    }
    else
    {
        resizeImages(PREF.Size);
    }
}""", """//Win11 rebuild: the size the moon should have right now
function wantedSize()
{
    if (System.Gadget.docked)
        return PREF.SmallSize ? PREF.SmallSize : 130;
    return +PREF.Size;
}

function checkState()
{
    //Win11 rebuild: opening the info panel makes the gadget host report a change
    //of size that is not real, which made the moon jump to its large size and
    //back. While the panel is open such reports are ignored; when it closes,
    //the size is put right if it really did change.
    if (System.Gadget.Flyout.show)
        return;
    resizeImages(wantedSize());
}

function flyoutClosed()
{
    if (g_intLastSize != wantedSize())
        resizeImages(wantedSize());
}"""),
    ("""    	System.Gadget.onDock = checkState;
""", """    	System.Gadget.onDock = checkState;
	System.Gadget.Flyout.onHide = flyoutClosed;
"""),
])
edit("setup.html", "utf-16", [
    ("""				<option value="600">600</option>
			</select><br/>
""", """				<option value="600">600</option>
			</select><br/>
			<div id="settingSmallSize" style="display:inline">Small size (pixels)</div>&nbsp;
			<select id="small_size" tabindex="20" name="D3b">
				<option value="130">130 (normal)</option>
				<option value="96">96 (compact)</option>
				<option value="64">64 (mini)</option>
			</select><br/>
"""),
])
edit("setup.js", "utf-8-sig", [
    ("""	img_size.value = SettingsManager.getValue("View","img_size","130");
""", """	img_size.value = SettingsManager.getValue("View","img_size","130");
	small_size.value = SettingsManager.getValue("View","small_size","130");
"""),
    ("""		SettingsManager.setValue("View","img_size", img_size.value);
""", """		SettingsManager.setValue("View","img_size", img_size.value);
		SettingsManager.setValue("View","small_size", small_size.value);
"""),
])
# The settings page grows by one row for the new "Small size" line
edit("setup.html", "utf-16", [
    ('<fieldset name="view" style="height: 120px;', '<fieldset name="view" style="height: 144px;'),
    ('<div id="setupLocation" style="visibility:visible; left: 0px; top: 32px; height: 287px;">',
     '<div id="setupLocation" style="visibility:visible; left: 0px; top: 32px; height: 311px;">'),
    ('<div id="setupView" style="visibility:hidden; left: 0px; top: 32px; height: 287px;">',
     '<div id="setupView" style="visibility:hidden; left: 0px; top: 32px; height: 311px;">'),
    ('<div id="setupDateTime" style="visibility:hidden; left: 0px; top: 32px; height: 287px;">',
     '<div id="setupDateTime" style="visibility:hidden; left: 0px; top: 32px; height: 311px;">'),
    ('<div id="setupAbout" style="visibility:hidden; left: 0px; top: 32px; height: 287px;">',
     '<div id="setupAbout" style="visibility:hidden; left: 0px; top: 32px; height: 311px;">'),
])
edit("MoonPhaseII.css", "utf-8-sig", [
    ("""	width: 280px;
	height: 320px;""", """	width: 280px;
	height: 344px;"""),
])
# ---- Version shown on the About tab and in the gadget gallery ----
edit("gadget.xml", "utf-8", [
    ("<version>1.6.0</version>", "<version>2.0.0</version>"),
    ("<copyright>©2009 M Crossley</copyright>", "<copyright>©2009-2026 M Crossley</copyright>"),
])
edit("setup.html", "utf-16", [
    # "Version 1.6.0 - (c)2009" becomes "Version 2.0.0 - (c)2009-2026" (same wording as
    # Earth Phase); the author's name and link after it are left exactly as they were
    ('Version <div id="divVersion" style="display: inline"></div>&nbsp;- ©2009 <a href=',
     'Version <div id="divVersion" style="display: inline"></div>&nbsp;- ©2009-2026 <a href='),
])
# ---- Default small size: 64, for a compact first install ----
edit("Settings.ini", "latin-1", [
    ('img_size="200"\n', 'img_size="200"\nsmall_size="64"\n'),
])
# ---- Sizes are also kept in the gadget host's own settings file ----
# The gadget's Settings.ini lives in its installed folder and is replaced on
# every install. The host's settings.ini (the one copied to a new machine along
# with the gadget positions) now carries the two sizes too, and wins when present.
edit("moon_phase_ii.js", "utf-8", [
    ("""	if (PREF.SmallSize != 96 && PREF.SmallSize != 64) PREF.SmallSize = 130;
""", """	try
	{
		var hostSmall = "" + System.Gadget.Settings.read("small_size");
		if (hostSmall != "") PREF.SmallSize = +hostSmall;
		var hostLarge = "" + System.Gadget.Settings.read("img_size");
		if (hostLarge != "" && +hostLarge >= 10) PREF.Size = hostLarge;
	}
	catch (e) {}
	if (PREF.SmallSize != 96 && PREF.SmallSize != 64) PREF.SmallSize = 130;
"""),
])
edit("setup.js", "utf-8-sig", [
    ("""	small_size.value = SettingsManager.getValue("View","small_size","130");
""", """	small_size.value = SettingsManager.getValue("View","small_size","130");
	//Win11 rebuild: the gadget host's settings file wins when it has the sizes
	try
	{
		var hostSmall = "" + System.Gadget.Settings.read("small_size");
		if (hostSmall != "") small_size.value = hostSmall;
		var hostLarge = "" + System.Gadget.Settings.read("img_size");
		if (hostLarge != "") img_size.value = hostLarge;
	}
	catch (e) {}
"""),
    ("""		SettingsManager.setValue("View","small_size", small_size.value);
""", """		SettingsManager.setValue("View","small_size", small_size.value);
		//Win11 rebuild: also into the gadget host's settings file
		try
		{
			System.Gadget.Settings.write("small_size", small_size.value);
			System.Gadget.Settings.write("img_size", img_size.value);
		}
		catch (e) {}
"""),
])
# ---- Start-up size: the gadget must have its real size before the host places it ----
# The page used to start 130 pixels wide and shrink afterwards. A small moon
# parked at the screen edge was therefore pushed inwards on every start, because
# the 130 box did not fit there. The page now starts at the smallest box (96)
# and only ever grows from there when the gadget loads.
edit("MoonPhaseII.css", "utf-8-sig", [
    ("""#mainBody
{
	margin: 0px;
	border: 0px;
	height: 130px;
	width: 130px;
}""", """#mainBody
{
	margin: 0px;
	border: 0px;
	height: 96px;
	width: 96px;
}"""),
])
# (A trial that put a small moon in the screen-side corner of its box made it
# jump sideways between starts, because the gadget cannot reliably tell where
# it is on the screen while loading. The moon stays centred in its box.)
# ---- The small sizes are also offered as "Larger size" ----
# The gadget host seems to pull a gadget in its small state back onto the
# screen at every start, but leaves one in its enlarged state where it was put.
# With 64 and 96 in the "Larger size" list, a small moon can be kept in the
# enlarged state and stay parked partly off the screen edge.
edit("setup.html", "utf-16", [
    ("""				<option value="90">90</option>
""", """				<option value="64">64</option>
				<option value="90">90</option>
"""),
])
# (A trial with the box at the moon's own size, 64, brought the stretch back
# when the gadget is first drawn and when the info panel opens, so the box
# stays at 96 - see MIN_GADGET_BOX.)
# ---- Shipped defaults: as the original (personal sizes belong in the host's settings file) ----
edit("Settings.ini", "latin-1", [
    # the original gadget's defaults: 130 small (its fixed docked size), 200 enlarged
    ('img_size="200"\nsmall_size="64"\n', 'img_size="200"\nsmall_size="130"\n'),
])
# ---- Small moons: a 130 box with the moon in its top right corner ----
# Tests showed the gadget host slides a gadget sideways at start-up until a
# 130 pixel wide box fits on the screen (130 is the classic gadget width), and
# that the shift was exactly the difference between 130 and the gadget's box.
# So the box is never narrower than 130, and a smaller moon is drawn in its
# top right corner: the moon's edge and the box's edge are then the same, and
# a moon parked at the right-hand screen edge stays there.
edit("moon_phase_ii.js", "utf-8", [
    ("var MIN_GADGET_BOX = 96;\n", "var MIN_GADGET_BOX = 130;\n"),
    ("""	var margin = (size < MIN_GADGET_BOX) ? Math.floor((MIN_GADGET_BOX - size) / 2) : 0;
""", """	var marginLeft = (size < MIN_GADGET_BOX) ? (MIN_GADGET_BOX - size) : 0;
	var marginTop = 0;
"""),
    ("""			layers[i].left = margin;
			layers[i].top = margin;""", """			layers[i].left = marginLeft;
			layers[i].top = marginTop;"""),
])
edit("MoonPhaseII.css", "utf-8-sig", [
    ("""	height: 96px;
	width: 96px;""", """	height: 130px;
	width: 130px;"""),
])
# ---- No freeze when the box size does not change ----
# The original code notes a host bug: a gadget freezes if it is switched
# between small and enlarged while keeping the same size, and works round it by
# going one pixel smaller and back. That check looked at the moon's size; with
# the minimum box, two different moon sizes can share one box size (130 small
# and 64 enlarged are both a 130 box), so the same work-round is applied to the box.
edit("moon_phase_ii.js", "utf-8", [
    ("""	mainBody.style.height = mainBody.style.width = boxSize;
""", """	if (boxSize == gLastBoxSize)
		mainBody.style.height = mainBody.style.width = boxSize - 1;
	mainBody.style.height = mainBody.style.width = boxSize;
	gLastBoxSize = boxSize;
"""),
    ("var MIN_GADGET_BOX = 130;\n", "var MIN_GADGET_BOX = 130;\nvar gLastBoxSize = 0;\t\t//the box size set last time (see resizeImages)\n"),
])
# ---- v1.8.0: calendar info panel for special days ----
# While the mouse is over a special day (lunar or solar eclipse seen from here,
# blue moon, honey moon) the calendar's grid is covered by a panel that names
# the day and gives its times (computer's local time, gadget's location). The
# month name and the two arrows stay visible. The panel stays until the mouse
# leaves it. The text comes from eclipse.js
# (dayInfoHtml). The calendar is drawn by the gadget host as pictures, which
# cannot notice the mouse, so every special day gets an invisible picture
# element on top of it - the same kind of element as the two arrow buttons.
import base64
open(os.path.join(G, "graphics", "Clear.png"), "wb").write(base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAYAAACp8Z5+AAAADElEQVR4nGNgoBwAAABEAAHX40j9AAAAAElFTkSuQmCC"))
edit("calendar.js", "ascii", [
    ("""		this.Background.removeObjects();
""", """		this.Background.removeObjects();
		clearDayInfo();
"""),
    ("""		var specialMarks = specialDayMarks(System.Gadget.document.parentWindow.moons(dispYear), placeLat, placeLonEast);
""", """		var specialDetails = specialDayDetails(System.Gadget.document.parentWindow.moons(dispYear), placeLat, placeLonEast);
"""),
    ("""					var specialMark = specialMarks[dayKey(stepDate)];
					if (specialMark)
						var oSpecial = this.Background.addImageObject("calendar/" + specialMark + ".png", iLeft, vTop);
""", """					var specialDetail = specialDetails[dayKey(stepDate)];
					if (specialDetail)
					{
						var oSpecial = this.Background.addImageObject("calendar/" + specialDetail.picture + ".png", iLeft, vTop);
						//v1.8: info panel while the mouse is over this day
						//the day's moon with its tint for the panel's heading, as in the data
						//pages (those pictures exist near full and near new moon only)
						var phase3 = imgName.substring(10, 13);
						var fromPeak = (specialDetail.picture.substring(0, 4) == "sol_") ? Math.abs(phase3 - 180) : Math.min(+phase3, 360 - phase3);
						var headMoon = (fromPeak <= 14) ? "calendar/c_" + specialDetail.picture + "_" + phase3 + ".png" : imgName;
						addDayHover(iLeft, vTop, this.ImageWidth, this.ImageHeight, specialDetail, stepDate, placeLat, placeLonEast, headMoon);
					}
"""),
    ("""function calendar_Initialize()
""", """// ---- v1.8: info panel for special days ----
var gDayInfoPanel = null;       //the panel, made the first time it is needed
var gDayHoverAreas = [];        //the invisible mouse areas of the month on show
var gDayInfoCache = {};         //dayKey -> panel text, so a day is worked out once

//takes the mouse areas of the previous month away and hides the panel
function clearDayInfo()
{
	for (var i = 0; i < gDayHoverAreas.length; i++)
		document.body.removeChild(gDayHoverAreas[i]);
	gDayHoverAreas = [];
	gDayInfoCache = {};
	hideDayInfo();
}

//puts an invisible mouse area over one day of the calendar
function addDayHover(left, top, width, height, detail, day, lat, lonEast, headMoon)
{
	var theDay = new Date(day.getTime());
	var area = document.createElement("img");
	area.src = "graphics/Clear.png";
	area.style.position = "absolute";
	area.style.left = left + "px";
	area.style.top = top + "px";
	area.style.width = width + "px";
	area.style.height = height + "px";
	area.style.border = "0";
	area.style.zIndex = 20;
	area.onmouseover = function () { showDayInfo(detail, theDay, lat, lonEast, headMoon); };
	document.body.appendChild(area);
	gDayHoverAreas[gDayHoverAreas.length] = area;
}

function showDayInfo(detail, day, lat, lonEast, headMoon)
{
	if (!gDayInfoPanel)
	{
		//solid black over the day names and the grid, out to the frame; the month
		//name and the arrows above it stay visible
		var panel = document.createElement("div");
		panel.style.position = "absolute";
		panel.style.left = "5px";
		panel.style.top = "26px";
		panel.style.width = "198px";
		panel.style.height = "191px";
		panel.style.padding = "2px 8px";
		panel.style.overflow = "hidden";
		panel.style.backgroundColor = "#000000";
		panel.style.color = "#DCDCDC";
		panel.style.fontFamily = "Arial,Helvetica,sans-serif";
		panel.style.fontSize = "xx-small";
		panel.style.zIndex = 10;
		panel.style.display = "none";
		//once shown, the panel stays until the mouse leaves the panel itself
		panel.onmouseleave = hideDayInfo;
		document.body.appendChild(panel);
		gDayInfoPanel = panel;
	}
	var key = dayKey(day);
	if (!gDayInfoCache[key])
		gDayInfoCache[key] = dayInfoHtml(detail, day, lat, lonEast, LANG.Weekdays, LANG.Months, headMoon);
	gDayInfoPanel.innerHTML = gDayInfoCache[key];
	//the mouse areas are put away while the panel shows: the mouse is then over
	//the panel, wherever in the grid the day was, and other special days under
	//the panel cannot switch its text
	setDayHoverAreas("none");
	gDayInfoPanel.style.display = "block";
}

function hideDayInfo()
{
	if (gDayInfoPanel)
		gDayInfoPanel.style.display = "none";
	setDayHoverAreas("");
}

function setDayHoverAreas(display)
{
	for (var i = 0; i < gDayHoverAreas.length; i++)
		gDayHoverAreas[i].style.display = display;
}

function calendar_Initialize()
"""),
])
# ---- v1.8.0: "go to month" ----
# A calendar button left of the two arrows opens a small panel with a text
# box: type a month and year (1/2029, 01 2029, 2029-01, Jan 2029, or just 2029
# for the month on show in that year) and press Enter or Go. "Today" returns
# to the current month. The button is the gadget's own calendar button picture
# and changes under the mouse like the arrows. To make room for it the month
# name is drawn a little smaller (15 instead of 18), so the longest names
# ("September 2028") still end before the buttons.
edit("calendar.js", "ascii", [
    ("""		this.Background.addTextObject(LANG.Months[dispMonth] + " " + dispYear, "Arial", 18, "White", 5, 4);
""", """		this.Background.addTextObject(LANG.Months[dispMonth] + " " + dispYear, "Arial", 15, "White", 5, 7);
"""),
    ("""	this.NextMonth = function()
""", """	//v1.8: straight to a month (0-11) of a year
	this.GoTo = function(month, year)
	{
		this.Date = new Date(year, month, 1);
		this.MakeCalendar(month, year);
	}

	//v1.8: back to the month of today (or of the date set in the gadget's settings)
	this.Today = function()
	{
		this.Date = new Date(this.nowDate.getFullYear(), this.nowDate.getMonth(), 1);
		this.MakeCalendar(this.Date.getMonth(), this.Date.getFullYear());
	}

	this.NextMonth = function()
"""),
    ("""function clearDayInfo()
{
""", """function clearDayInfo()
{
	hideGoto();
"""),
    ("""function calendar_Initialize()
{
	gCalendar = new Calendar(CalendarBackground);
""", """// ---- v1.8: "go to month" ----
var gGotoPanel = null;          //the panel, made the first time it is needed
var YEAR_FIRST = 1583, YEAR_LAST = 2499;     //the range the gadget's own date setting accepts

//the calendar button, left of the two arrows; made once
function addGotoButton()
{
	var button = document.createElement("img");
	button.src = "graphics/ButtonCalendar.png";
	button.style.position = "absolute";
	button.style.left = "139px";
	button.style.top = "9px";
	button.style.width = "20px";         //the picture is 25 x 25; shown at the arrows' size
	button.style.height = "20px";
	button.style.border = "0";
	button.style.zIndex = 40;
	button.onmouseover = function () { this.src = "graphics/ButtonCalendarPressed.png"; };
	button.onmouseout = function () { this.src = "graphics/ButtonCalendar.png"; };
	button.onmousedown = function () { if (gotoShown()) hideGoto(); else showGoto(); };
	document.body.appendChild(button);
}

function gotoShown()
{
	return gGotoPanel !== null && gGotoPanel.style.display != "none";
}

function showGoto()
{
	hideDayInfo();
	if (!gGotoPanel)
	{
		var panel = document.createElement("div");
		panel.style.position = "absolute";
		panel.style.left = "5px";
		panel.style.top = "26px";
		panel.style.width = "198px";
		panel.style.height = "191px";
		panel.style.padding = "6px 8px";
		panel.style.overflow = "hidden";
		panel.style.backgroundColor = "#000000";
		panel.style.color = "#DCDCDC";
		panel.style.fontFamily = "Arial,Helvetica,sans-serif";
		panel.style.fontSize = "xx-small";
		panel.style.zIndex = 30;         //above the special days' mouse areas
		panel.style.display = "none";
		var gap = "<div style='height:5px;font-size:1px;overflow:hidden'></div>";
		var button = "font-family:Arial,Helvetica,sans-serif;font-size:11px;height:21px;";
		panel.innerHTML = "<span style='color:#FFFFFF;font-size:x-small;font-weight:bold'>Go to month</span><br>" + gap
			+ "Month and year<br>"
			+ "<input type='text' id='gotoText' maxlength='16' onkeydown='gotoKey()' style='width:104px;height:21px;font-family:Arial,Helvetica,sans-serif;font-size:11px'> "
			+ "<input type='button' value='Go' onclick='gotoGo()' style='" + button + "width:36px'><br>" + gap
			+ "<span style='color:#A0A0A0'>1/2029 &nbsp; Jan 2029 &nbsp; 2029-01 &nbsp; 2029</span><br>"
			+ "<div id='gotoError' style='color:#FF6A4A;height:26px'></div>"
			+ "<input type='button' value='Today' onclick='gotoToday()' style='" + button + "width:60px'> "
			+ "<input type='button' value='Cancel' onclick='hideGoto()' style='" + button + "width:60px'>";
		document.body.appendChild(panel);
		gGotoPanel = panel;
	}
	document.getElementById("gotoError").innerHTML = "";
	document.getElementById("gotoText").value = (gCalendar.Date.getMonth() + 1) + "/" + gCalendar.Date.getFullYear();
	gGotoPanel.style.display = "block";
	try
	{
		document.getElementById("gotoText").focus();
		document.getElementById("gotoText").select();
	}
	catch (e) { }
}

function hideGoto()
{
	if (gGotoPanel)
		gGotoPanel.style.display = "none";
}

//Enter = go, Esc = cancel
function gotoKey()
{
	if (event.keyCode == 13)
	{
		gotoGo();
		return false;
	}
	if (event.keyCode == 27)
		hideGoto();
}

function gotoToday()
{
	hideGoto();
	gCalendar.Today();
}

function gotoGo()
{
	var target = gotoParse(document.getElementById("gotoText").value, gCalendar.Date.getMonth());
	if (target === null)
	{
		document.getElementById("gotoError").innerHTML = "Not understood. Try 1/2029 or Jan 2029.";
		return;
	}
	if (target.year < YEAR_FIRST || target.year > YEAR_LAST)
	{
		document.getElementById("gotoError").innerHTML = "Year must be " + YEAR_FIRST + " to " + YEAR_LAST + ".";
		return;
	}
	hideGoto();
	gCalendar.GoTo(target.month, target.year);
}

//Reads "1/2029", "01 2029", "1-2029", "2029-01", "2029/1", "Jan 2029",
//"January, 2029", "2029 Jan" or "2029" (then: shownMonth of that year).
//Returns { month: 0-11, year } or null.
function gotoParse(text, shownMonth)
{
	var t = ("" + text).replace(/^\\s+|\\s+$/g, "");
	var m;
	if ((m = /^(\\d{4})$/.exec(t)) !== null)
		return { month: shownMonth, year: +m[1] };
	if ((m = /^(\\d{1,2})\\s*[\\/\\-\\.\\s]\\s*(\\d{4})$/.exec(t)) !== null)
		return (+m[1] >= 1 && +m[1] <= 12) ? { month: +m[1] - 1, year: +m[2] } : null;
	if ((m = /^(\\d{4})\\s*[\\/\\-\\.\\s]\\s*(\\d{1,2})$/.exec(t)) !== null)
		return (+m[2] >= 1 && +m[2] <= 12) ? { month: +m[2] - 1, year: +m[1] } : null;
	var name = null, year = 0;
	if ((m = /^([^\\d\\s\\.,]+)\\.?\\s*,?\\s*(\\d{4})$/.exec(t)) !== null)
	{
		name = m[1];
		year = +m[2];
	}
	else if ((m = /^(\\d{4})\\s*,?\\s*([^\\d\\s\\.,]+)\\.?$/.exec(t)) !== null)
	{
		name = m[2];
		year = +m[1];
	}
	if (name === null || name.length < 3)
		return null;
	//month names: the gadget's language first, then English
	var english = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
	var lists = [LANG.Months, english];
	name = name.toLowerCase();
	for (var l = 0; l < lists.length; l++)
		for (var i = 0; i < 12; i++)
			if (("" + lists[l][i]).toLowerCase().substring(0, name.length) == name)
				return { month: i, year: year };
	return null;
}

function calendar_Initialize()
{
	gCalendar = new Calendar(CalendarBackground);
	addGotoButton();
"""),
])

# ---- v2.0.0: About tab laid out like Earth Phase II ----
# Donate button and e-mail link (the author's own, as in Earth Phase), spelling
# of the book title, a credit line, and the red italic "Information" heading.
# The gadget program shows at most about 400 pixels of a settings page, so the
# tab is kept compact: no "Information" heading and no blank line above the box,
# 12 px text, 16 px gaps instead of blank lines, credits in 11 px. The tab
# pages start one pixel lower (33) so the line under the unselected tabs shows.
shutil.copyfile(os.path.join(HERE, "moon_new_files", "btn_donate_SM.gif"), os.path.join(G, "graphics", "btn_donate_SM.gif"))
GAP = '<div style="height: 16px; font-size: 1px; line-height: 1px; overflow: hidden;"></div>'
edit("setup.html", "utf-16", [
    ("""	<div id="setupAbout" style="visibility:hidden; left: 0px; top: 32px; height: 311px;">
		<br/>
		<fieldset name="Group1" style="width: 253px; margin: 3px;">
			<legend style="font-weight: bold">Information</legend>
			<div class="style1"><br />
""", """	<div id="setupAbout" style="visibility:hidden; left: 0px; top: 33px; height: 366px;">
		<fieldset name="Group1" style="width: 253px; margin: 3px; padding-top: 32px;">
			<div class="style1" style="font-size: 12px;">
"""),
    ("""<a href="http://www.skymap.com/">SkyMap Pro</a>.<br />
				Code borrowed from numerous sources""", """<a href="http://www.skymap.com/">SkyMap Pro</a>. Code borrowed<br />
				from numerous sources"""),
    ("""				<a href="" onclick="readMe()" >View Read Me file</a><br/>
				<br/>
				Designed and written by Mark Crossley, ported from a Yahoo! Widget of the same name.<br /><br />
				<button type="button" onclick="newVerCheck()">Check for updated version</button>
""", """				""" + GAP + """
				Designed and written by Mark Crossley, ported from Yahoo! widget. <a href="" onclick="readMe()" >Read Me</a><br />
				""" + GAP + """
				If you like this Gadget, why not make a small donation to encourage the author?<br/>
				<a href="https://www.paypal.com/cgi-bin/webscr?cmd=_s-xclick&hosted_button_id=KHNUWAD393HMG">
					<img src="graphics/btn_donate_SM.gif" style="border-width: 0" alt="" />
				</a><br />
				""" + GAP + """
				Say thanks or want help w/translations?<br />
				<a href="mailto:public@wilmslowastro.com">Drop me an email</a> and I'll let you know.<br />
				""" + GAP + """
				<button type="button" onclick="newVerCheck()">Check for updated version</button>
"""),
    ("""			<div id="aboutUpdate" class="style1"><br />
""", """			<div id="aboutUpdate" class="style1" style="font-size: 11px;">""" + GAP + """
"""),
    ("""<i>Astronomical Alogorithms</i> by Jean Meeus.
""", """<i>Astronomical Algorithms</i> by Jean Meeus.<br />
				High res images from <a href="https://svs.gsfc.nasa.gov/4720/">NASA</a> and thanks<br />
				to <a href="https://github.com/0xebjc">0xebjc</a> for Win10/11 updates.
"""),
    # the longer About tab needs a taller settings page (all four tabs share one size)
    ('<div id="setupLocation" style="visibility:visible; left: 0px; top: 32px; height: 311px;">',
     '<div id="setupLocation" style="visibility:visible; left: 0px; top: 33px; height: 366px;">'),
    ('<div id="setupView" style="visibility:hidden; left: 0px; top: 32px; height: 311px;">',
     '<div id="setupView" style="visibility:hidden; left: 0px; top: 33px; height: 366px;">'),
    ('<div id="setupDateTime" style="visibility:hidden; left: 0px; top: 32px; height: 311px;">',
     '<div id="setupDateTime" style="visibility:hidden; left: 0px; top: 33px; height: 366px;">'),
])
edit("MoonPhaseII.css", "utf-8-sig", [
    ("""	width: 280px;
	height: 344px;""", """	width: 280px;
	height: 400px;"""),
])

# ---- v2.0.0: spelling in the Read Me, change log and constellation list ----
# The Read Me is replaced: it describes the rebuilt gadget and keeps the author's
# change log (with its spelling corrected).
shutil.copyfile(os.path.join(HERE, "moon_new_files", "ReadMe.txt"), os.path.join(G, "ReadMe.txt"))
edit("ChangeLog.txt", "latin-1", [
    ("over come", "overcome"),
])
edit("constellation.js", "latin-1", [
    ('"Columbia"', '"Columba"'),      # the constellation of the Dove
])

# ---- v2.0.0: click the moon in the calendar's info panel to see that day on the main moon ----
# The main moon is drawn for the special day's moment (middle of the eclipse, or
# the time of the full moon). It stays until the month is changed, the "go to
# month" button is pressed or the calendar closes - not when the panel goes away.
edit("moon_phase_ii.js", "utf-8", [
    ("""	//set the current date/time, lat long etc
	setObserver(false);
""", """	//set the current date/time, lat long etc
	setObserver(false);
	//Win11 rebuild: a special day picked in the calendar is shown instead, for the moment
	if (g_previewDate !== null)
	{
		observer.year = g_previewDate.getFullYear();
		observer.month = g_previewDate.getMonth() + 1;
		observer.day = g_previewDate.getDate();
		observer.hours = g_previewDate.getHours();
		observer.minutes = g_previewDate.getMinutes();
		observer.seconds = 0;
		observer.tz = g_previewDate.getTimezoneOffset();
	}
"""),
    ("""function flyoutClosed()
{
""", """//Win11 rebuild: the calendar's info panel can show a special day on the main moon.
//previewMoonAt(time) draws the moon for that moment (milliseconds, as Date.getTime
//gives them); previewMoonEnd() goes back to the gadget's own date and time.
var g_previewDate = null;

function previewMoonAt(time)
{
	g_previewDate = new Date(+time);
	updateImage();
}

function previewMoonEnd()
{
	if (g_previewDate === null)
		return;
	g_previewDate = null;
	//a date set in the settings is kept in the observer itself: put it back
	if (PREF.Realtime == "1")
	{
		observer.year = +PREF.Year;
		observer.month = +PREF.Month;
		observer.day = +PREF.Day;
		observer.hours = +PREF.Hour;
		observer.minutes = +PREF.Minute;
		observer.seconds = 0;
	}
	updateImage();
}

function flyoutClosed()
{
    previewMoonEnd();
"""),
])
edit("calendar.js", "ascii", [
    ("""	gDayInfoPanel.innerHTML = gDayInfoCache[key];
""", """	gDayInfoPanel.innerHTML = gDayInfoCache[key];
	//v2.0: a click anywhere on the panel shows the day's moment (the middle of
	//the eclipse, or the time of the full moon) on the main moon
	gDayInfoPanel.onclick = function ()
	{
		try { System.Gadget.document.parentWindow.previewMoonAt(jdToDate(specialDayMoment(detail)).getTime()); }
		catch (e) { }
	};
"""),
    ("""function clearDayInfo()
{
	hideGoto();
""", """//v2.0: the main moon goes back to its own date and time
function endMoonPreview()
{
	try { System.Gadget.document.parentWindow.previewMoonEnd(); }
	catch (e) { }
}

function clearDayInfo()
{
	endMoonPreview();
	hideGoto();
"""),
    ("""function showGoto()
{
	hideDayInfo();
""", """function showGoto()
{
	endMoonPreview();
	hideDayInfo();
"""),
])

# ---- v2.0.0: click any day of the calendar to see that day's moon on the main moon ----
# Ordinary days get a click area (special days already have their info panel,
# which does the same for the event's moment when clicked). Changing the month,
# the "go to month" button or closing the calendar puts the main moon back
# (clearDayInfo / showGoto / flyoutClosed).
edit("calendar.js", "ascii", [
    ("""						addDayHover(iLeft, vTop, this.ImageWidth, this.ImageHeight, specialDetail, stepDate, placeLat, placeLonEast, headMoon);
					}
""", """						addDayHover(iLeft, vTop, this.ImageWidth, this.ImageHeight, specialDetail, stepDate, placeLat, placeLonEast, headMoon);
					}
					else
						addDayClick(iLeft, vTop, this.ImageWidth, this.ImageHeight, stepDate);
"""),
    ("""function showDayInfo(detail, day, lat, lonEast, headMoon)
{
""", """//v2.0: an invisible click area over an ordinary day. A click draws the main
//moon for that day at noon - the moment the calendar's own small moon is for.
function addDayClick(left, top, width, height, day)
{
	var noon = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 12, 0, 0).getTime();
	var area = document.createElement("img");
	area.src = "graphics/Clear.png";
	area.style.position = "absolute";
	area.style.left = left + "px";
	area.style.top = top + "px";
	area.style.width = width + "px";
	area.style.height = height + "px";
	area.style.border = "0";
	area.style.cursor = "hand";
	area.style.zIndex = 20;
	area.onclick = function ()
	{
		try { System.Gadget.document.parentWindow.previewMoonAt(noon); }
		catch (e) { }
	};
	document.body.appendChild(area);
	gDayHoverAreas[gDayHoverAreas.length] = area;
}

function showDayInfo(detail, day, lat, lonEast, headMoon)
{
"""),
])

# ---- v2.0.0: a freshly added gadget shows the moon now ----
# The original shipped with a fixed date (20 December 2009, 23:00) switched on.
edit("Settings.ini", "latin-1", [
    ('realtime="1"\n', 'realtime="0"\n'),
])
print("code changes applied")
