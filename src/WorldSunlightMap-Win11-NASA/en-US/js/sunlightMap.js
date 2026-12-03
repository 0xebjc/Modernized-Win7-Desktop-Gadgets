// World Sunlight Map (Win11 rebuild)
// Original gadget (c) 2011 g/christensen. Astronomy code (calculations.js) is unchanged.
//
// What changed from the original, and why:
//   * v2.2: soft edge between day and night (see TWILIGHT_... below). The twilight
//     is the night picture shown part-transparent over the SOLID day picture -
//     not over the see-through gadget background, which is what turned pink.
//   * Nothing is drawn half-transparent on the gadget background any more. The original laid a 50% black
//     strip over a transparent gadget background; on Windows 11 that turned pink
//     when the gadget sat across two monitors. Here the map is an ordinary opaque
//     picture and the night side is a second, pre-darkened opaque picture that is
//     shown in clipped pieces. The result looks the same but has no half-transparency.
//     Only the few pixels outside the rounded corners are see-through (fully).
//   * New setting "Show": the whole world or only a range of longitudes, so the
//     gadget can show e.g. just the Americas without hanging off the screen.
//   * "Update every" now really is in minutes (the original used seconds).
//   * New map "NASA w/Seasons": twelve NASA Blue Marble maps, one per month;
//     the gadget shows the one for the computer's current month.
//
// Written for the old gadget script engine: no modern JavaScript features.

var MAP_STYLES = [
	["Simple", "simple"],
	["Realistic", "realistic"],
	["NASA w/Seasons", "nasa"]
];

var UPDATE_CHOICES = [
	["1 min.", "1"],
	["5 min.", "5"],
	["15 min.", "15"],
	["30 min.", "30"],
	["60 min.", "60"]
];

// Sizes. The number is the width of the whole-world map in pixels; its height
// is half of that, and a region (the Americas, ...) is a cut-out of it, so the
// gadget's height is the same for every region and its width depends on the
// region. Every width below has its own NASA pictures made at exactly that
// size (see NASA_WIDTHS), so nothing is stretched or squeezed on screen.
//
// SMALL_MAP_WIDTH is the small gadget: what "enlarged, Normal" was before v2.1
// (the Americas come out 146 x 180). The enlarged "Normal" is as much larger
// again as that step was (1012 = 360 x 360 / 128; the Americas 409 x 506).
// "Small" in the enlarged list lets the gadget be kept in the enlarged state
// at nearly the small size: an enlarged gadget may sit partly off the screen
// edge, a small one is pushed back on to the screen by the gadget program.
// It has to be clearly larger than the small gadget: tested 2026-11-28, an
// enlarged size equal to the small one, or 2 pixels larger, was still pushed
// back on screen at start-up; 200 high (against 180) was left alone.
var SMALL_MAP_WIDTH = 360;
// [label, width of the world map in pixels]
var SIZE_CHOICES = [
	["Small (200 high)", "400"],
	["Medium (360 high)", "720"],
	["Normal (506 high)", "1012"],
	["Large (720 high)", "1440"],
	["Very large (1080 high)", "2160"],
	["Huge (1440 high)", "2880"]
];
var DEFAULT_SIZE = "1012";

// [label, key, west edge, east edge]  (degrees, east positive, west negative)
var REGIONS = [
	["Whole world", "world", -180, 180],
	["Americas", "americas", -170.5, -25],
	["Europe and Africa", "europe_africa", -30, 65],
	["Asia and Australia", "asia", 55, 180],
	["Pacific", "pacific", 120, -100],
	["Custom (edges below)", "custom", -170.5, -25]
];

// The map picture's left edge is at 170.5 degrees West (180 - 9.5).
var MAP_LEFT_EDGE_LON = -170.5;

// Sun and Moon marker pictures are 13 x 13 with the centre at pixel 7.
// On larger maps they are drawn larger (set in checkState).
var MARKER_CENTRE = 7;
var MARKER_SIZE = 13;

// Widths the monthly NASA pictures exist in: images/undocked (360, as .png)
// and images/w400 ... images/w2880 (as .jpg).
var NASA_WIDTHS = [360, 400, 720, 1012, 1440, 2160, 2880];

var MIN_VIEW_WIDTH = 24;

var mapWidth = 360;
// The gadget program freezes a gadget that is switched between small and
// enlarged without its size changing (which "Same as small" would do). So when
// that switch happens and the size stays the same, the gadget is made one
// pixel smaller for a moment (see drawSunlightMap).
var lastDocked = null;       // small/enlarged state at the last checkState
var stateJustChanged = false;
var lastOuterW = 0, lastOuterH = 0;
var mapHeight = 180;
var theSettings = null;
var timer = null;

function byId(id)
{
	return document.getElementById(id);
}

// ---------------------------------------------------------------- settings

function readSetting(name, fallback)
{
	var value = System.Gadget.Settings.read(name);
	if (value === "" || value === null || typeof value == "undefined")
		return fallback;
	return "" + value;
}

function toNumber(text, fallback)
{
	var n = parseFloat(text);
	if (isNaN(n))
		return fallback;
	return n;
}

// Settings of a freshly added gadget (before anything is changed in its
// settings page): NASA map with seasons, the whole world (as the original), normal size,
// updated every minute, Sun and Moon shown.
function GetSunlightMapSettings()
{
	this.mapImage = readSetting("mapImage", "nasa");
	this.updateEvery = readSetting("updateEvery", "1");
	this.showLocations = readSetting("showLocations", "checked");
	this.showLights = readSetting("showLights", "checked");
	this.region = readSetting("region", "world");
	this.lonWest = toNumber(readSetting("lonWest", "-170.5"), -170.5);
	this.lonEast = toNumber(readSetting("lonEast", "-25"), -25);
	this.size = readSetting("size", DEFAULT_SIZE);
	// sizes offered by earlier v2.1 test builds
	if (this.size == "360" || this.size == "364" || this.size == "480" || this.size == "600")
		this.size = "400";

	var knownSize = false;
	for (var i = 0; i < SIZE_CHOICES.length; i++)
		if (SIZE_CHOICES[i][1] == this.size) knownSize = true;
	if (!knownSize)
		this.size = DEFAULT_SIZE;

	// Guard against values this version does not know
	if (this.mapImage != "simple" && this.mapImage != "realistic" && this.mapImage != "nasa")
		this.mapImage = "nasa";
	if (isNaN(parseInt(this.updateEvery, 10)) || parseInt(this.updateEvery, 10) < 1)
		this.updateEvery = "1";
	if (findRegion(this.region) < 0)
		this.region = "world";
}

function SetSunlightMapSettings(settings)
{
	System.Gadget.Settings.write("mapImage", settings.mapImage);
	System.Gadget.Settings.write("updateEvery", settings.updateEvery);
	System.Gadget.Settings.write("showLocations", settings.showLocations);
	System.Gadget.Settings.write("showLights", settings.showLights);
	System.Gadget.Settings.write("region", settings.region);
	System.Gadget.Settings.write("lonWest", "" + settings.lonWest);
	System.Gadget.Settings.write("lonEast", "" + settings.lonEast);
	System.Gadget.Settings.write("size", settings.size);
}

function findRegion(key)
{
	for (var i = 0; i < REGIONS.length; i++)
		if (REGIONS[i][1] == key)
			return i;
	return -1;
}

function clampLongitude(lon)
{
	if (lon < -180) lon = -180;
	if (lon > 180) lon = 180;
	return lon;
}

// ------------------------------------------------------------ map geometry

// Positive remainder
function mod(a, n)
{
	return a - n * Math.floor(a / n);
}

// Works out which part of the map picture is shown.
// Returns: x0 (first map pixel shown), width (pixels shown), tiles (1, or 2 when
// the range runs across the picture's left/right edge).
function getViewWindow()
{
	var W = mapWidth;
	var west, east;

	if (theSettings.region == "world")
		return { x0: 0, width: W, tiles: 1 };

	if (theSettings.region == "custom")
	{
		west = clampLongitude(theSettings.lonWest);
		east = clampLongitude(theSettings.lonEast);
	}
	else
	{
		var r = REGIONS[findRegion(theSettings.region)];
		west = r[2];
		east = r[3];
	}

	var spanDeg = mod(east - west, 360);
	if (spanDeg == 0)
		return { x0: 0, width: W, tiles: 1 };

	var x0 = Math.round(mod(west - MAP_LEFT_EDGE_LON, 360) / 360 * W);
	if (x0 >= W) x0 = 0;
	var width = Math.round(spanDeg / 360 * W);
	if (width < MIN_VIEW_WIDTH) width = MIN_VIEW_WIDTH;
	if (width > W) width = W;

	return { x0: x0, width: width, tiles: (x0 + width > W) ? 2 : 1 };
}

// Picture file for the map. name is "simple", "realistic" or "nasa_MM";
// kind is "day" or "night". The NASA map uses the picture made for the size
// in use; the two older maps only exist 360 wide and are scaled up.
function imagePath(name, kind)
{
	if (name.indexOf("nasa_") === 0 && mapWidth > 360)
	{
		// the first picture set that is at least as wide as the map
		var width = NASA_WIDTHS[NASA_WIDTHS.length - 1];
		for (var i = NASA_WIDTHS.length - 1; i >= 0; i--)
			if (NASA_WIDTHS[i] >= mapWidth && NASA_WIDTHS[i] > 360)
				width = NASA_WIDTHS[i];
		return "images/w" + width + "/" + name + "_" + kind + ".jpg";
	}
	return "images/undocked/" + name + "_" + kind + ".png";
}

// Map pixel column of a point given as Greenwich Hour Angle (degrees West, 0-360)
function pixelXofGHA(gha)
{
	return Math.round(mod(-gha - MAP_LEFT_EDGE_LON, 360) / 360 * mapWidth);
}

function pixelYofDec(dec)
{
	return Math.round((90 - dec) / 180 * mapHeight);
}

// ------------------------------------------------------------------ drawing

// Soft edge of the night (v2.2): the night fades in while the sun goes from
// this many degrees above the horizon to this many below it.
// (About the width of the band on the Earth Phase II globe.)
var TWILIGHT_TOP_DEG = 8;
var TWILIGHT_BOTTOM_DEG = 10;
// "Show city lights at night" switched off (NASA map): the night side is the
// day picture darkened by this much (percent), which is how the night
// pictures themselves are made before the lights are added (NIGHT_LEVEL 0.3125
// in build_sunlightmap_nasa.py; those also get a slight blue cast).
var NIGHT_DARKNESS = 69;

function nightPieceHtml(src, offsetX, xStart, xEnd, yTop, yBottom)
{
	return '<img src="' + src + '" width="' + mapWidth + '" height="' + mapHeight + '" '
		+ 'style="position:absolute;left:' + offsetX + 'px;top:0px;-ms-interpolation-mode:bicubic;'
		+ 'clip:rect(' + yTop + 'px ' + xEnd + 'px ' + yBottom + 'px ' + xStart + 'px);" />';
}

// One piece of the night side without city lights: a plain black rectangle. Its
// layer is part-transparent, so the day picture shows through darkened.
function darkPieceHtml(offsetX, xStart, xEnd, yTop, yBottom)
{
	return '<div style="position:absolute;overflow:hidden;font-size:0px;line-height:0px;background-color:#000000;'
		+ 'left:' + (offsetX + xStart) + 'px;top:' + yTop + 'px;width:' + (xEnd - xStart) + 'px;height:'
		+ (yBottom - yTop) + 'px;"></div>';
}

function markerHtml(name, x, y)
{
	return '<img src="images/' + name + '" width="' + MARKER_SIZE + '" height="' + MARKER_SIZE + '" '
		+ 'style="position:absolute;left:' + x + 'px;top:' + y + 'px;-ms-interpolation-mode:bicubic;" />';
}

// A marker close to the left or right edge of the map picture is drawn a second
// time one map-width away, so that both halves show.
function markersHtml(name, x, y, offsetX)
{
	var html = markerHtml(name, offsetX + x, y);
	if (x < 0)
		html += markerHtml(name, offsetX + x + mapWidth, y);
	else if (x > mapWidth - MARKER_SIZE)
		html += markerHtml(name, offsetX + x - mapWidth, y);
	return html;
}

// One solid black rectangle of the frame.
function blackBox(x, y, w, h)
{
	return '<div class="edge" style="left:' + x + 'px;top:' + y + 'px;width:' + w + 'px;height:' + h + 'px;"></div>';
}

// Draws the 1 pixel black frame with rounded corners, like the original gadget's.
// It is built from plain rectangles; the pixels outside the corners are simply
// not drawn, so the desktop shows there.
function drawFrame(w, h)
{
	var html = [];
	html.push(blackBox(3, 0, w - 6, 1));            // top edge
	html.push(blackBox(1, 1, w - 2, 2));
	html.push(blackBox(0, 3, w, h - 6));            // middle (the map lies on top)
	html.push(blackBox(1, h - 3, w - 2, 2));
	html.push(blackBox(3, h - 1, w - 6, 1));        // bottom edge
	byId("frame").innerHTML = html.join("");

	// Three pixels in each corner of the map belong to the round corner
	html = [];
	html.push(blackBox(1, 1, 2, 1));
	html.push(blackBox(1, 2, 1, 1));
	html.push(blackBox(w - 3, 1, 2, 1));
	html.push(blackBox(w - 2, 2, 1, 1));
	html.push(blackBox(1, h - 2, 2, 1));
	html.push(blackBox(1, h - 3, 1, 1));
	html.push(blackBox(w - 3, h - 2, 2, 1));
	html.push(blackBox(w - 2, h - 3, 1, 1));
	byId("corners").innerHTML = html.join("");
}

// Transparency of one night layer (class c of the twilight bands; bands + 1 is
// full night). With the night picture, full night is drawn solid. Without city
// lights every layer is black at a share of NIGHT_DARKNESS.
function layerFilter(c, bands, lightsOff)
{
	// a smooth S-shaped fade (slow, quicker, slow), as on the Earth Phase II globe
	var t = c / (bands + 1);
	var share = (c <= bands) ? t * t * (3 - 2 * t) : 1;
	if (lightsOff)
		return 'filter:alpha(opacity=' + Math.round(NIGHT_DARKNESS * share) + ');';
	return (c <= bands) ? 'filter:alpha(opacity=' + Math.round(100 * share) + ');' : '';
}

function drawSunlightMap()
{
	var W = mapWidth;
	var H = mapHeight;
	var view = getViewWindow();
	var dtr = Math.PI / 180;
	var x, y, t;

	performCalculations(new Date());

	// Size the gadget to the part of the map being shown (plus a 1 pixel frame)
	var outerW = view.width + 2, outerH = H + 2;
	if (stateJustChanged && outerW == lastOuterW && outerH == lastOuterH)
	{
		document.body.style.width = (outerW - 1) + "px";
		document.body.style.height = (outerH - 1) + "px";
	}
	stateJustChanged = false;
	lastOuterW = outerW;
	lastOuterH = outerH;
	document.body.style.width = outerW + "px";
	document.body.style.height = outerH + "px";
	byId("sunlightMapBg").style.width = outerW + "px";
	byId("sunlightMapBg").style.height = outerH + "px";
	drawFrame(outerW, outerH);

	byId("view").style.width = view.width + "px";
	byId("view").style.height = H + "px";
	byId("world").style.left = (-view.x0) + "px";
	byId("world").style.width = (view.tiles * W) + "px";
	byId("world").style.height = H + "px";

	// Night test for a point:  sin(lat)sin(dec) + cos(lat)cos(dec)cos(hourAngle) < 0
	var sinDec = Math.sin(DECsun * dtr);
	var cosDec = Math.cos(DECsun * dtr);
	// On the big maps the edge of the night is worked out in blocks of 2 or 3
	// pixels, which keeps the amount of work about the same as on a 1000 wide map.
	var step = Math.max(1, Math.round(W / 900));
	var rowA = new Array(H);   // sin(lat) * sin(dec)
	var rowB = new Array(H);   // cos(lat) * cos(dec)
	for (y = 0; y < H; y += step)
	{
		var lat = (90 - (y + step / 2) * 180 / H) * dtr;
		rowA[y] = Math.sin(lat) * sinDec;
		rowB[y] = Math.cos(lat) * cosDec;
	}

	// Twilight: between the sun standing TWILIGHT_TOP_DEG above the horizon and
	// TWILIGHT_BOTTOM_DEG below it the night picture is faded in over the day
	// picture in a few steps ("bands"), so the edge of the night is soft like on
	// the Earth Phase globe. Every block of the map gets a class:
	//   0 = day, 1 .. bands = twilight (1 is the lightest), bands + 1 = full night.
	var bands = (W <= 400) ? 10 : ((W <= 720) ? 14 : 18);
	var topV = Math.sin(TWILIGHT_TOP_DEG * dtr);
	var bottomV = Math.sin(-TWILIGHT_BOTTOM_DEG * dtr);
	var bandScale = bands / (topV - bottomV);

	// For every pixel column find the stretches of each class from top to bottom.
	// Neighbouring columns with the same stretch are merged into one wider piece.
	var pieces = [];           // [xStart, xEnd, yTop, yBottom, class]
	var open = [];             // pieces still growing to the right
	for (x = 0; x < W; x += step)
	{
		var lonEast = MAP_LEFT_EDGE_LON + (x + step / 2) * 360 / W;
		var cosHA = Math.cos((GHAsun + lonEast) * dtr);
		var runs = [];         // [yTop, yBottom, class]
		var runTop = 0;
		var runClass = 0;
		for (y = 0; y < H; y += step)
		{
			var v = rowA[y] + rowB[y] * cosHA;
			var cls;
			if (v >= topV)
				cls = 0;
			else if (v < bottomV)
				cls = bands + 1;
			else
			{
				cls = 1 + Math.floor((topV - v) * bandScale);
				if (cls > bands)
					cls = bands;
			}
			if (cls != runClass)
			{
				if (runClass > 0)
					runs[runs.length] = [runTop, y, runClass];
				runTop = y;
				runClass = cls;
			}
		}
		if (runClass > 0)
			runs[runs.length] = [runTop, H, runClass];

		var stillOpen = [];
		for (var r = 0; r < runs.length; r++)
		{
			var matched = false;
			for (var o = 0; o < open.length; o++)
			{
				if (open[o] !== null && open[o][2] == runs[r][0] && open[o][3] == runs[r][1]
					&& open[o][4] == runs[r][2])
				{
					open[o][1] = Math.min(x + step, W);
					stillOpen[stillOpen.length] = open[o];
					open[o] = null;
					matched = true;
					break;
				}
			}
			if (!matched)
			{
				var piece = [x, Math.min(x + step, W), runs[r][0], runs[r][1], runs[r][2]];
				pieces[pieces.length] = piece;
				stillOpen[stillOpen.length] = piece;
			}
		}
		open = stillOpen;
	}

	// The NASA map has one picture per month: nasa_01 (January) ... nasa_12
	var mapName = theSettings.mapImage;
	if (mapName == "nasa")
	{
		var monthNumber = new Date().getMonth() + 1;
		mapName = "nasa_" + (monthNumber < 10 ? "0" : "") + monthNumber;
	}
	var dayImage = imagePath(mapName, "day");
	var nightImage = imagePath(mapName, "night");
	var html = [];
	// Only the NASA night pictures carry city lights
	var lightsOff = (theSettings.mapImage == "nasa" && theSettings.showLights != "checked");

	for (t = 0; t < view.tiles; t++)
	{
		var offsetX = t * W;

		html[html.length] = '<img src="' + dayImage + '" width="' + W + '" height="' + H + '" '
			+ 'style="position:absolute;left:' + offsetX + 'px;top:0px;-ms-interpolation-mode:bicubic;" />';

	}

	// One layer per class, lightest twilight first, full night last. A twilight
	// layer is the night picture's pieces shown part-transparent over the (solid)
	// day picture; the layer covers only the visible part of the map.
	for (var c = 1; c <= bands + 1; c++)
	{
		html[html.length] = '<div style="position:absolute;left:' + view.x0 + 'px;top:0px;width:'
			+ view.width + 'px;height:' + H + 'px;overflow:hidden;'
			+ layerFilter(c, bands, lightsOff)
			+ '">';
		for (t = 0; t < view.tiles; t++)
			for (var p = 0; p < pieces.length; p++)
				if (pieces[p][4] == c)
					html[html.length] = lightsOff
						? darkPieceHtml(t * W - view.x0, pieces[p][0], pieces[p][1], pieces[p][2], pieces[p][3])
						: nightPieceHtml(nightImage, t * W - view.x0,
							pieces[p][0], pieces[p][1], pieces[p][2], pieces[p][3]);
		html[html.length] = '</div>';
	}

	if (theSettings.showLocations == "checked")
	{
		var sunX = pixelXofGHA(GHAsun) - MARKER_CENTRE;
		var sunY = pixelYofDec(DECsun) - MARKER_CENTRE;
		var moonX = pixelXofGHA(GHAmoon) - MARKER_CENTRE;
		var moonY = pixelYofDec(DECmoon) - MARKER_CENTRE;

		for (t = 0; t < view.tiles; t++)
		{
			html[html.length] = markersHtml("moon.png", moonX, moonY, t * W);
			html[html.length] = markersHtml("sun.png", sunX, sunY, t * W);
		}
	}

	byId("world").innerHTML = html.join("");
}

// --------------------------------------------------------------- main page

function loadMain()
{
	System.Gadget.settingsUI = "settings.html";
	System.Gadget.onSettingsClosed = settingsClosed;
	System.Gadget.onUndock = checkState;
	System.Gadget.onDock = checkState;

	// A fully see-through picture as the gadget's background, so that the
	// pixels outside the rounded corners show the desktop.
	try { byId("sunlightMapBg").src = "images/transparent.png"; } catch (e) { }

	theSettings = new GetSunlightMapSettings();
	checkState();
	startTimer();
}

function startTimer()
{
	var minutes = parseInt(theSettings.updateEvery, 10);
	if (isNaN(minutes) || minutes < 1)
		minutes = 5;
	if (timer !== null)
		clearInterval(timer);
	timer = setInterval(drawSunlightMap, minutes * 60 * 1000);
}

function checkState()
{
	if (lastDocked !== null && lastDocked != System.Gadget.docked)
		stateJustChanged = true;
	lastDocked = System.Gadget.docked;

	if (System.Gadget.docked)
		mapWidth = SMALL_MAP_WIDTH;
	else
	{
		mapWidth = parseInt(theSettings.size, 10);
		if (isNaN(mapWidth) || mapWidth < SMALL_MAP_WIDTH)
			mapWidth = parseInt(DEFAULT_SIZE, 10);
	}
	mapHeight = mapWidth / 2;

	// Sun and Moon markers grow a little with the map
	MARKER_SIZE = (mapWidth >= 2000) ? 26 : ((mapWidth >= 1000) ? 19 : 13);
	MARKER_CENTRE = Math.round(MARKER_SIZE * 7 / 13);
	drawSunlightMap();
}

function settingsClosed(event)
{
	if (event.closeAction == event.Action.commit)
	{
		theSettings = new GetSunlightMapSettings();
		checkState();
		startTimer();
	}
}

// ----------------------------------------------------------- settings page

function fillSelect(select, choices, selectedValue)
{
	for (var i = 0; i < choices.length; i++)
	{
		select.options[i] = new Option(choices[i][0], choices[i][1]);
		select.options[i].title = choices[i][0];
	}
	select.value = selectedValue;
}

function loadSettings()
{
	theSettings = new GetSunlightMapSettings();

	fillSelect(byId("mapImage"), MAP_STYLES, theSettings.mapImage);
	fillSelect(byId("updateEvery"), UPDATE_CHOICES, theSettings.updateEvery);
	fillSelect(byId("region"), REGIONS, theSettings.region);
	fillSelect(byId("size"), SIZE_CHOICES, theSettings.size);

	byId("lonWest").value = theSettings.lonWest;
	byId("lonEast").value = theSettings.lonEast;
	byId("showLocations").checked = (theSettings.showLocations == "checked");
	byId("showLights").checked = (theSettings.showLights == "checked");

	// Version shown on the About tab
	try { byId("aboutVersion").innerText = System.Gadget.version; } catch (e) { }

	regionChanged();
	System.Gadget.onSettingsClosing = settingsClosing;
}

// The two tabs of the settings page: 0 = Settings, 1 = About
function showSettingsTab(index)
{
	byId("pageSettings").style.display = (index == 0) ? "block" : "none";
	byId("pageAbout").style.display = (index == 1) ? "block" : "none";
	byId("tabSettings").className = (index == 0) ? "selTab" : "unSelTab";
	byId("tabAbout").className = (index == 1) ? "selTab" : "unSelTab";
}

// Shows the edges of the chosen region; the two boxes can only be typed in
// when "Custom" is selected.
function regionChanged()
{
	var key = byId("region").value;
	var custom = (key == "custom");
	var index = findRegion(key);

	if (!custom && index >= 0)
	{
		byId("lonWest").value = REGIONS[index][2];
		byId("lonEast").value = REGIONS[index][3];
	}
	else if (custom)
	{
		byId("lonWest").value = theSettings.lonWest;
		byId("lonEast").value = theSettings.lonEast;
	}

	byId("lonWest").disabled = !custom;
	byId("lonEast").disabled = !custom;
}

function settingsClosing(event)
{
	if (event.closeAction == event.Action.commit)
	{
		theSettings.mapImage = byId("mapImage").value;
		theSettings.updateEvery = byId("updateEvery").value;
		theSettings.showLocations = byId("showLocations").checked ? "checked" : "unchecked";
		theSettings.showLights = byId("showLights").checked ? "checked" : "unchecked";
		theSettings.region = byId("region").value;
		theSettings.size = byId("size").value;

		if (theSettings.region == "custom")
		{
			theSettings.lonWest = clampLongitude(toNumber(byId("lonWest").value, theSettings.lonWest));
			theSettings.lonEast = clampLongitude(toNumber(byId("lonEast").value, theSettings.lonEast));
		}

		SetSunlightMapSettings(theSettings);
	}
	event.cancel = false;
}
