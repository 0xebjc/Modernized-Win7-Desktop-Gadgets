// Earth Phase - main gadget page. Windows 11 rebuild, 2026.
// Based on the original gadget.js by Mark Crossley; the logic is the same, but the
// Adobe Flash checks are gone and the globe is drawn by scripts/earth3d.js.

var observer;
var sunPosition;
var prefs;
var gUpdateProc = null;
var gUpdateInterval = 60;        // seconds between redraws
var gPopupVisible = null;
var gViewPoint = { latitude: 0, longitude: 0 };

var DOCKED_SIZE = 130;

// true = show the drawing times in a corner of the gadget (for testing)
var SHOW_TIMINGS = false;

// "Shadow density" setting (Off, 1..10) -> brightness of the night side.
// 999 means no day/night shading at all.
var AMBIENT_LEVELS = [999, 0.5, 0.4, 0.3, 0.2, 0.15, 0.1, 0.075, 0.05, 0.025, 0];

function el(id) {
	return document.getElementById(id);
}

// Shows a problem in the gadget itself, so it is visible without any tools.
function showMessage(text) {
	var box = el("message");
	if (!box) {
		box = document.createElement("div");
		box.id = "message";
		document.body.appendChild(box);
	}
	box.style.width = (DOCKED_SIZE - 8) + "px";
	box.innerHTML = text;
}

function showTimings(text) {
	var box = el("timings");
	if (!box) {
		box = document.createElement("div");
		box.id = "timings";
		box.style.cssText = "position:absolute;left:0px;bottom:0px;z-index:6;padding:2px;font:9px Arial;color:#FFFFFF;background-color:#000000;";
		document.body.appendChild(box);
	}
	box.innerHTML = text;
}

function EarthPhase_OnLoad() {
	try {
		System.Gadget.settingsUI = "setup.html";
		System.Gadget.onUndock = checkState;
		System.Gadget.onDock = checkState;

		try { el("hostBackground").src = "graphics/Background.png"; } catch (e2) { }

		// The globe pictures are written into the gadget's own folder.
		Earth3D.init(el("EarthLink"), el("EarthImage0"), el("EarthImage1"), System.Gadget.path, showMessage);

		// Set SHOW_TIMINGS to true (top of this file) to see drawing times on the gadget.
		if (SHOW_TIMINGS)
			Earth3D.setTimings(showTimings);

		prefs = new preferences();
		observer = new observatory(0, 0);
		observer.dateNow();
		sunPosition = new sun();

		updateBehavior();
	}
	catch (e) {
		showMessage("Earth Phase could not start:<br/>" + (e.message || e));
	}
}

// Recalculates the Sun and redraws. Runs once a minute.
function updateImage() {
	try {
		if (prefs.Realtime === 0)
			observer.dateNow();

		sunPosition.calcPosition(observer);
		Earth3D.setMonth(observer.month);
		Earth3D.setSunPosition(sunPosition.latitude, sunPosition.longitude);

		// The view point is stored with West as positive; the globe wants East positive.
		if (prefs.ViewFrom === 0)
			Earth3D.setLatLon(sunPosition.latitude + gViewPoint.latitude, sunPosition.longitude - gViewPoint.longitude);
		else
			Earth3D.setLatLon(gViewPoint.latitude, 0 - gViewPoint.longitude);

		var times = riseset(observer);
		el("popup_Data").innerHTML = times[0] + "<br/>" + times[1];
	}
	catch (e) {
		showMessage("Earth Phase update failed:<br/>" + (e.message || e));
	}
}

// Sizes the gadget: fixed when small, the chosen size when enlarged.
function checkState() {
	var size = System.Gadget.docked ? DOCKED_SIZE : prefs.Size;
	if (isNaN(size) || size < DOCKED_SIZE)
		size = DOCKED_SIZE;
	document.body.style.width = size + "px";
	document.body.style.height = size + "px";
	el("hostBackground").style.width = size + "px";
	el("hostBackground").style.height = size + "px";
	Earth3D.setSize(size);
}

// Called by the settings page when it closes.
function settingsClosed(saved) {
	if (saved)
		setTimeout(updateBehavior, 400);
	else
		startUpdates();
}

// Called by the settings page when it opens.
function stopUpdates() {
	if (gUpdateProc !== null) {
		clearInterval(gUpdateProc);
		gUpdateProc = null;
	}
}

function startUpdates() {
	stopUpdates();
	gUpdateProc = setInterval(updateImage, gUpdateInterval * 1000);
}

// Reads the settings and applies them.
function updateBehavior() {
	try {
		prefs.load();

		observer.latitude = prefs.LatDeg + prefs.LatMin / 60;
		if (prefs.NS === 1) observer.latitude = 0 - observer.latitude;
		observer.longitude = prefs.LonDeg + prefs.LonMin / 60;
		if (prefs.WE === 1) observer.longitude = 0 - observer.longitude;

		if (prefs.ViewFrom === 0) {
			// View from the Sun, with an optional offset
			gViewPoint.latitude = prefs.SunOffsetLat;
			if (prefs.SunOffsetNS === 1) gViewPoint.latitude = 0 - gViewPoint.latitude;
			gViewPoint.longitude = prefs.SunOffsetLon;
			if (prefs.SunOffsetWE === 1) gViewPoint.longitude = 0 - gViewPoint.longitude;
		}
		else if (prefs.ViewFrom === 1) {
			// View from above the home location
			gViewPoint.latitude = prefs.LatDeg + prefs.LatMin / 60;
			if (prefs.NS === 1) gViewPoint.latitude = 0 - gViewPoint.latitude;
			gViewPoint.longitude = prefs.LonDeg + prefs.LonMin / 60;
			if (prefs.WE === 1) gViewPoint.longitude = 0 - gViewPoint.longitude;
		}
		else {
			// View from a custom point
			gViewPoint.latitude = prefs.ViewLatDeg + prefs.ViewLatMin / 60;
			if (prefs.ViewNS === 1) gViewPoint.latitude = 0 - gViewPoint.latitude;
			gViewPoint.longitude = prefs.ViewLonDeg + prefs.ViewLonMin / 60;
			if (prefs.ViewWE === 1) gViewPoint.longitude = 0 - gViewPoint.longitude;
		}

		if (prefs.Realtime === 1) {
			// A fixed date and time chosen in the settings
			observer.year = prefs.Year;
			observer.month = prefs.Month;
			observer.day = prefs.Day;
			observer.hours = prefs.Hour;
			observer.minutes = prefs.Minute;
			observer.seconds = 0;
			observer.update();
		}

		var level = AMBIENT_LEVELS[prefs.Opacity];
		if (typeof level == "undefined") level = 0.05;
		Earth3D.setAmbientLightLevel(level);

		// Background behind the globe: "" means see-through. The gadget host
		// shows the desktop wherever the page draws nothing, as long as it has
		// been given a (see-through) background picture - see gadget.html.
		var colour = "";
		if (prefs.BackOption === 1)
			colour = readRegBackground();          // desktop colour
		else if (prefs.BackOption === 2)
			colour = ("" + prefs.BackColour).replace(/^(%23|#)/, "");   // colour chosen in the settings
		document.body.style.backgroundColor = (colour === "") ? "transparent" : "#" + colour;
		Earth3D.setBackground(colour);

		Earth3D.setSurface(prefs.Map, prefs.Clouds === 1, prefs.CloudsRealtime === 1, prefs.NightLights === 1);

		checkState();
		updateImage();
		startUpdates();
	}
	catch (e) {
		showMessage("Earth Phase settings failed:<br/>" + (e.message || e));
	}
}

// Sunrise / sunset pop-up when the mouse is over the gadget (if enabled)
function mouseOn() {
	if (prefs && prefs.Popup === 1) {
		el("popup_Image").style.visibility = "visible";
		if (gPopupVisible !== null) clearInterval(gPopupVisible);
		gPopupVisible = setInterval(mouseOff, 4000);
	}
}

function mouseOff() {
	if (prefs && prefs.Popup === 1) {
		el("popup_Image").style.visibility = "hidden";
		if (gPopupVisible !== null) {
			clearInterval(gPopupVisible);
			gPopupVisible = null;
		}
	}
}

// Desktop background colour from the registry, as "RRGGBB"
function readRegBackground() {
	try {
		var shell = new ActiveXObject("WScript.Shell");
		var parts = shell.RegRead("HKCU\\Control Panel\\Colors\\Background").split(" ");
		return pad((+parts[0]).toString(16), "0", 2)
			+ pad((+parts[1]).toString(16), "0", 2)
			+ pad((+parts[2]).toString(16), "0", 2);
	}
	catch (e) {
		return "000000";
	}
}

function pad(text, fill, length) {
	while (text.length < length)
		text = fill + text;
	return text;
}
