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


# Name and identity, so it installs beside the original gadget
edit("gadget.xml", "utf-8", [
    ("<name>Moon Phase II</name>", "<name>Moon Phase II NASA (Win11)</name>"),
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
    ("<version>1.6.0</version>", "<version>1.7.0</version>"),
    ("<copyright>©2009 M Crossley</copyright>", "<copyright>©2009-2026 M Crossley</copyright>"),
])
edit("setup.html", "utf-16", [
    # "Version 1.6.0 - (c)2009" becomes "v1.7.0 - (c)2009-2026": the shorter "v" keeps the
    # line from wrapping; the author's name and link after it are left exactly as they were
    ('Version <div id="divVersion" style="display: inline"></div>&nbsp;- ©2009 <a href=',
     'v<div id="divVersion" style="display: inline"></div>&nbsp;- ©2009-2026 <a href='),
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
# ---- Shipped defaults: 130 for both sizes (personal sizes belong in the host's settings file) ----
edit("Settings.ini", "latin-1", [
    ('img_size="200"\nsmall_size="64"\n', 'img_size="130"\nsmall_size="130"\n'),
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
print("code changes applied")
