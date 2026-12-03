// Lunar eclipses and traditional full-moon names. Added in the Windows 11 rebuild, 2026.
//
// Everything here is calculated from the date alone (no internet): the method
// is the standard one from Jean Meeus, "Astronomical Algorithms", chapter 54.
// Times are good to a minute or two.
//
// Written in old-style JavaScript on purpose (gadget script engine).

// Traditional name of the full moon of each month (January first).
var FULL_MOON_NAMES = ["Wolf Moon", "Snow Moon", "Worm Moon", "Pink Moon", "Flower Moon", "Honey Moon",
	"Buck Moon", "Sturgeon Moon", "Harvest Moon", "Hunter's Moon", "Beaver Moon", "Cold Moon"];

function fullMoonName(monthIndex)
{
	return FULL_MOON_NAMES[monthIndex];
}

// Shared part of the eclipse calculation, for lunation number k:
// whole numbers are new moons (solar eclipses), whole numbers plus one half are
// full moons (lunar eclipses). Returns null when the Moon is too far from the
// Earth's orbital plane for any eclipse, otherwise:
//   jd      Julian date (UT) of the middle of the eclipse
//   gamma   least distance of the shadow's centre line from the centre of the
//           Earth (solar) or of the Moon from the centre of the shadow (lunar),
//           in Earth radii; positive = north
//   u       radius of the Moon's dark shadow where it reaches the Earth (solar);
//           also sets the size of the Earth's shadow (lunar)
//   speed   Earth radii per hour
//   rising  true when the Moon is moving northwards
function eclipseElements(k, solar)
{
	var rad = Math.PI / 180;
	var T = k / 1236.85;
	var T2 = T * T, T3 = T2 * T, T4 = T3 * T;

	var jde = 2451550.09766 + 29.530588861 * k + 0.00015437 * T2 - 0.000000150 * T3 + 0.00000000073 * T4;
	var M  = (2.5534 + 29.10535670 * k - 0.0000014 * T2 - 0.00000011 * T3) * rad;                     // Sun's anomaly
	var Mm = (201.5643 + 385.81693528 * k + 0.0107582 * T2 + 0.00001238 * T3 - 0.000000058 * T4) * rad; // Moon's anomaly
	var F  = (160.7108 + 390.67050284 * k - 0.0016118 * T2 - 0.00000227 * T3 + 0.000000011 * T4) * rad; // Moon's argument of latitude
	var Om = (124.7746 - 1.56375588 * k + 0.0020672 * T2 + 0.00000215 * T3) * rad;                      // node
	var E  = 1 - 0.002516 * T - 0.0000074 * T2;

	if (Math.abs(Math.sin(F)) > 0.36)
		return null;

	var F1 = F - 0.02665 * rad * Math.sin(Om);
	var A1 = (299.77 + 0.107408 * k - 0.009173 * T2) * rad;

	// middle of the eclipse (the first two terms differ slightly for Sun and Moon)
	jde += (solar ? -0.4075 : -0.4065) * Math.sin(Mm)
		+ (solar ? 0.1721 : 0.1727) * E * Math.sin(M)
		+ 0.0161 * Math.sin(2 * Mm)
		- 0.0097 * Math.sin(2 * F1)
		+ 0.0073 * E * Math.sin(Mm - M)
		- 0.0050 * E * Math.sin(Mm + M)
		- 0.0023 * Math.sin(Mm - 2 * F1)
		+ 0.0021 * E * Math.sin(2 * M)
		+ 0.0012 * Math.sin(Mm + 2 * F1)
		+ 0.0006 * E * Math.sin(2 * Mm + M)
		- 0.0004 * Math.sin(3 * Mm)
		- 0.0003 * E * Math.sin(M + 2 * F1)
		+ 0.0003 * Math.sin(A1)
		- 0.0002 * E * Math.sin(M - 2 * F1)
		- 0.0002 * E * Math.sin(2 * Mm - M)
		- 0.0002 * Math.sin(Om);

	var P = 0.2070 * E * Math.sin(M) + 0.0024 * E * Math.sin(2 * M) - 0.0392 * Math.sin(Mm) + 0.0116 * Math.sin(2 * Mm)
		- 0.0073 * E * Math.sin(Mm + M) + 0.0067 * E * Math.sin(Mm - M) + 0.0118 * Math.sin(2 * F1);
	var Q = 5.2207 - 0.0048 * E * Math.cos(M) + 0.0020 * E * Math.cos(2 * M) - 0.3299 * Math.cos(Mm)
		- 0.0060 * E * Math.cos(Mm + M) + 0.0041 * E * Math.cos(Mm - M);
	var W = Math.abs(Math.cos(F1));
	var gamma = (P * Math.cos(F1) + Q * Math.sin(F1)) * (1 - 0.0048 * W);
	var u = 0.0059 + 0.0046 * E * Math.cos(M) - 0.0182 * Math.cos(Mm) + 0.0004 * Math.cos(2 * Mm) - 0.0005 * Math.cos(M + Mm);

	// from the uniform time scale of the formulae to clock time (UT); about 70 s in this century
	var year = 2000 + (jde - 2451545) / 365.25;
	var deltaT = 69 + 0.4 * (year - 2020);
	if (deltaT < 60) deltaT = 60;

	return {
		jd: jde - deltaT / 86400,
		gamma: gamma,
		u: u,
		speed: 0.5458 + 0.0400 * Math.cos(Mm),
		rising: (Math.cos(F1) > 0)
	};
}

// Details of the lunar eclipse (if any) at the full moon nearest to the given
// Julian date (UT). Returns an object:
//   type        0 none (or only the faint outer shadow), 1 partial, 2 total ("blood moon")
//   jdMax       Julian date (UT) of the middle of the eclipse
//   magnitude   share of the Moon's diameter inside the Earth's dark shadow at the middle
//   semiPartial minutes from first/last contact with the dark shadow to the middle
//   semiTotal   minutes from start/end of totality to the middle (0 unless total)
//   gamma, speed, shadowRadius   geometry used to place the shadow (see eclipseShadowNow)
function lunarEclipseNear(jd)
{
	// number of the lunation; full moons are at whole numbers plus one half
	var k = Math.round((jd - 2451550.09766) / 29.530588861 - 0.5) + 0.5;
	var none = { type: 0, jdMax: jd, magnitude: 0, semiPartial: 0, semiTotal: 0, gamma: 9, speed: 0.55, shadowRadius: 0.74 };
	var el = eclipseElements(k, false);
	if (el === null)
		return none;

	var gamma = el.gamma, u = el.u;
	var magnitude = (1.0128 - u - Math.abs(gamma)) / 0.5450;
	if (magnitude <= 0)
	{
		none.jdMax = el.jd;
		return none;
	}

	var pp = 1.0128 - u, tt = 0.4678 - u;
	var semiPartial = 60 / el.speed * Math.sqrt(pp * pp - gamma * gamma);
	var semiTotal = (tt > Math.abs(gamma)) ? 60 / el.speed * Math.sqrt(tt * tt - gamma * gamma) : 0;

	return {
		type: (magnitude >= 1) ? 2 : 1,
		jdMax: el.jd,
		magnitude: magnitude,
		semiPartial: semiPartial,
		semiTotal: semiTotal,
		gamma: gamma,
		speed: el.speed,
		shadowRadius: 0.7403 - u
	};
}

// Details of the solar eclipse (if any) at the new moon nearest to the given
// Julian date (UT), for the Earth as a whole. Returns an object:
//   type      0 none, 1 partial only, 2 annular (ring) somewhere, 3 total somewhere
//   jdMax     Julian date (UT) of the middle of the eclipse
//   plus the geometry used by solarEclipseAt
function solarEclipseNear(jd)
{
	var k = Math.round((jd - 2451550.09766) / 29.530588861);
	var el = eclipseElements(k, true);
	if (el === null)
		return { type: 0, jdMax: jd };

	var g = Math.abs(el.gamma), u = el.u;
	var type;
	if (g > 1.5433 + u)
		type = 0;
	else if (g < 0.9972 + Math.abs(u))
	{
		// the centre line (or at least the dark shadow) reaches the Earth
		if (u < 0)
			type = 3;
		else if (u > 0.0047 || g >= 0.9972)
			type = 2;
		else
			type = (u < 0.00464 * Math.sqrt(1 - g * g)) ? 3 : 2;    // ring at the ends, total in the middle
	}
	else
		type = 1;

	return { type: type, jdMax: el.jd, gamma: el.gamma, u: u, speed: el.speed, rising: el.rising };
}

// Where the Sun is at a given Julian date (UT): direction numbers used below.
function sunDirection(jd)
{
	var rad = Math.PI / 180;
	var n = jd - 2451545.0;
	var L = 280.460 + 0.9856474 * n;
	var g = (357.528 + 0.9856003 * n) * rad;
	var lambda = (L + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * rad;
	var eps = (23.439 - 0.0000004 * n) * rad;
	var ra = Math.atan2(Math.cos(eps) * Math.sin(lambda), Math.cos(lambda));
	var dec = Math.asin(Math.sin(eps) * Math.sin(lambda));
	var gmst = (280.46061837 + 360.98564736629 * n) * rad;
	return { ra: ra, dec: dec, gha: gmst - ra, eps: eps };
}

// Sine of the Sun's height above the horizon (negative = below) for a place.
// lat and lonEast in degrees.
function sunHeightSine(jd, lat, lonEast)
{
	var rad = Math.PI / 180;
	var s = sunDirection(jd);
	var H = s.gha + lonEast * rad;
	return Math.sin(lat * rad) * Math.sin(s.dec) + Math.cos(lat * rad) * Math.cos(s.dec) * Math.cos(H);
}

// Share of the Sun's diameter covered at one moment, seen from one place.
// e is the result of solarEclipseNear; lat and lonEast in degrees.
// Returns { type, magnitude }: type 0 nothing to see (or the Sun is down),
// 1 partial, 2 annular (ring), 3 total.
// This is a simplified geometry: good for "is it visible here and roughly how
// much", about +-0.05 in magnitude; it cannot place the narrow strip of
// totality to better than a couple of hundred kilometres.
function solarEclipseMoment(e, jd, lat, lonEast)
{
	var nothing = { type: 0, magnitude: 0 };
	if (!e || !e.type)
		return nothing;
	var rad = Math.PI / 180;

	// Direction in which the shadow crosses the Earth, on a plane through the
	// Earth's centre facing the Sun (x = east, y = north): the tilt of the
	// Sun's yearly path against the equator, plus the Moon's own north/south drift.
	var s0 = sunDirection(e.jdMax);
	var tilt = Math.atan(Math.tan(s0.eps) * Math.cos(s0.ra)) + Math.atan(0.0971 * (e.rising ? 1 : -1));
	var mx = Math.cos(tilt), my = Math.sin(tilt);
	var x0 = -e.gamma * my, y0 = e.gamma * mx;              // shadow centre at the middle of the eclipse

	// the place, allowing for the Earth being slightly flattened
	var uu = Math.atan(0.99664719 * Math.tan(lat * rad));
	var rhoSin = 0.99664719 * Math.sin(uu), rhoCos = Math.cos(uu);

	var s = sunDirection(jd);
	var H = s.gha + lonEast * rad;
	var xi = rhoCos * Math.sin(H);
	var eta = rhoSin * Math.cos(s.dec) - rhoCos * Math.cos(H) * Math.sin(s.dec);
	var zeta = rhoSin * Math.sin(s.dec) + rhoCos * Math.cos(H) * Math.cos(s.dec);
	if (zeta <= 0)
		return nothing;                                      // the Sun is below the horizon

	var t = (jd - e.jdMax) * 24;
	var dx = x0 + e.speed * t * mx - xi;
	var dy = y0 + e.speed * t * my - eta;
	var dist = Math.sqrt(dx * dx + dy * dy);
	var L1 = 0.5461 + e.u - zeta * 0.0047;                   // outer shadow at this place
	var L2 = e.u - zeta * 0.0046;                            // dark shadow (negative = total possible)
	var mag = (L1 - dist) / (L1 + L2);
	if (mag <= 0.01)
		return nothing;
	// inside the dark shadow (total), or under the centre of a ring eclipse
	if (dist < Math.abs(L2) || mag >= 0.99)
		return { type: (L2 < 0) ? 3 : 2, magnitude: 1 };
	return { type: 1, magnitude: mag };
}

// The most that a solar eclipse shows from one place: as solarEclipseMoment,
// plus jdMax, the Julian date (UT) of that moment.
function solarEclipseAt(e, lat, lonEast)
{
	var best = { type: 0, magnitude: 0, jdMax: e ? e.jdMax : 0 };
	if (!e || !e.type)
		return best;
	for (var minutes = -210; minutes <= 210; minutes += 2)
	{
		var jd = e.jdMax + minutes / 1440;
		var m = solarEclipseMoment(e, jd, lat, lonEast);
		if (m.magnitude > best.magnitude)
			best = { type: m.type, magnitude: m.magnitude, jdMax: jd };
	}
	return best;
}

// Name of the picture that shows a solar eclipse of the given kind:
// "sol_total", "sol_ring", or "sol_p1" ... "sol_p5" (about 20% ... 95% covered).
function solarPictureName(type, magnitude)
{
	if (type == 3) return "sol_total";
	if (type == 2) return "sol_ring";
	// nearest of the five pictures (20, 40, 60, 80, 95 percent covered)
	var step = Math.round(magnitude * 5);
	if (step < 1) step = 1;
	if (step > 5) step = 5;
	return "sol_p" + step;
}

// Is any part of a lunar eclipse (result of lunarEclipseNear) visible from a
// place, i.e. is the Moon above the horizon while it is in the dark shadow?
// (At full moon the Moon is up when the Sun is down.)
function lunarEclipseVisibleAt(e, lat, lonEast)
{
	if (!e || e.type === 0)
		return false;
	for (var minutes = -e.semiPartial; minutes <= e.semiPartial; minutes += 5)
		if (sunHeightSine(e.jdMax + minutes / 1440, lat, lonEast) < 0)
			return true;
	return false;
}

// How the Earth's shadow lies on the Moon at the given moment.
// Returns null when no eclipse is in progress, otherwise:
//   total     true during totality
//   covered   share of the Moon's diameter inside the shadow, 0..1
//   angle     direction from the Moon's centre to the shadow's centre, in degrees
//             clockwise from "left" as seen with lunar north up (the shadow comes
//             in from the left, i.e. the Moon's eastern edge, for a northern observer)
function eclipseShadowNow(jdNow)
{
	var e = lunarEclipseNear(jdNow);
	if (e.type === 0)
		return null;
	var minutes = (jdNow - e.jdMax) * 1440;
	if (Math.abs(minutes) >= e.semiPartial)
		return null;

	var along = e.speed * minutes / 60;                               // Moon's travel since the middle, Earth radii
	var distance = Math.sqrt(e.gamma * e.gamma + along * along);      // Moon centre to shadow centre
	var covered = (e.shadowRadius + 0.2725 - distance) / 0.5450;
	if (covered > 1) covered = 1;
	if (covered < 0) covered = 0;

	// Shadow centre as seen from the Moon: the Moon moves towards the right (west
	// on the sky is right with north up), so before the middle the shadow is to the left.
	var right = along;
	var up = -e.gamma;
	var angleFromRight = Math.atan2(up, right) * 180 / Math.PI;       // counter-clockwise from "right"
	var angle = 180 - angleFromRight;                                 // clockwise from "left"
	while (angle < 0) angle += 360;
	while (angle >= 360) angle -= 360;

	return { total: (Math.abs(minutes) < e.semiTotal), covered: covered, angle: angle, eclipse: e };
}

// Julian date (UT) -> JavaScript Date (which then gives the local date and time)
function jdToDate(jd)
{
	return new Date((jd - 2440587.5) * 86400000);
}

function sameLocalDay(a, b)
{
	return a.getFullYear() == b.getFullYear() && a.getMonth() == b.getMonth() && a.getDate() == b.getDate();
}

// Colour tint for a special full moon on the given local day:
//   "blue"  the second full moon within one calendar month
//   "honey" the full moon of June
//   ""      nothing special (or no full moon that day)
// mfn is the gadget's list of new and full moons of the year (Julian dates; the
// odd entries are the full moons).
function specialFullMoonTint(mfn, day)
{
	for (var i = 1; i < mfn.length; i += 2)
	{
		var full = jdToDate(mfn[i]);
		if (!sameLocalDay(full, day))
			continue;
		for (var j = 1; j < i; j += 2)
		{
			var earlier = jdToDate(mfn[j]);
			if (earlier.getFullYear() == full.getFullYear() && earlier.getMonth() == full.getMonth())
				return "blue";
		}
		return (full.getMonth() == 5) ? "honey" : "";
	}
	return "";
}

// Key for a local calendar day, e.g. "2026-5-31"
function dayKey(d)
{
	return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate();
}

// Works out which days of a year get a special picture in the calendar, as
// seen from one place. mfn is the gadget's list of new and full moons of the
// year (Julian dates, UT; even entries are new moons, odd entries full moons).
// Returns an object: dayKey -> picture name (a file in the calendar folder):
//   tint_blood    total lunar eclipse visible from here
//   tint_partial  partial lunar eclipse visible from here
//   tint_blue     second full moon within one calendar month
//   tint_honey    June's full moon
//   sol_...       solar eclipse visible from here, as it looks at its best moment
// All days are local days of the computer's time zone.
function specialDayMarks(mfn, lat, lonEast)
{
	var details = specialDayDetails(mfn, lat, lonEast);
	var marks = {};
	for (var key in details)
		marks[key] = details[key].picture;
	return marks;
}

// The same days with what is needed to describe them (v1.8: calendar day info).
// Returns an object: dayKey -> { picture, kind, ... }
//   kind "lunar"   ecl = result of lunarEclipseNear
//   kind "solar"   sole = result of solarEclipseNear, here = result of solarEclipseAt
//   kind "blue" / "honey"   jdFull = Julian date (UT) of the full moon
function specialDayDetails(mfn, lat, lonEast)
{
	var details = {};
	var i, j;
	for (i = 1; i < mfn.length; i += 2)
	{
		var full = jdToDate(mfn[i]);
		var ecl = lunarEclipseNear(mfn[i]);
		if (ecl.type > 0 && lunarEclipseVisibleAt(ecl, lat, lonEast))
		{
			details[dayKey(jdToDate(ecl.jdMax))] = { picture: (ecl.type == 2) ? "tint_blood" : "tint_partial",
				kind: "lunar", ecl: ecl, monthIndex: full.getMonth() };
			continue;
		}
		var second = false;
		for (j = 1; j < i; j += 2)
		{
			var earlier = jdToDate(mfn[j]);
			if (earlier.getFullYear() == full.getFullYear() && earlier.getMonth() == full.getMonth())
				second = true;
		}
		if (second)
			details[dayKey(full)] = { picture: "tint_blue", kind: "blue", jdFull: mfn[i], monthIndex: full.getMonth() };
		else if (full.getMonth() == 5)
			details[dayKey(full)] = { picture: "tint_honey", kind: "honey", jdFull: mfn[i], monthIndex: 5 };
	}
	for (i = 0; i < mfn.length; i += 2)
	{
		var sole = solarEclipseNear(mfn[i]);
		if (sole.type > 0)
		{
			var here = solarEclipseAt(sole, lat, lonEast);
			if (here.type > 0)
				details[dayKey(jdToDate(here.jdMax))] = { picture: solarPictureName(here.type, here.magnitude),
					kind: "solar", sole: sole, here: here };
		}
	}
	return details;
}

// ---------------------------------------------------------------- day info
// v1.8: text for the calendar's info panel, shown while the mouse is over a
// special day. Times are the computer's local time, for the gadget's location.

// Julian date (UT) of a JavaScript Date
function dateToJd(d)
{
	return d.getTime() / 86400000 + 2440587.5;
}

// Height of the Moon above the horizon in degrees at a Julian date (UT), from
// the gadget's own Moon calculation (needs observer.js, moon.js, datetime.js).
function moonHeightAt(jd, lat, lonEast)
{
	var d = jdToDate(jd);
	var obs = new observatory(d.getFullYear(), d.getMonth() + 1, d.getDate(), d.getHours(), d.getMinutes(),
		d.getSeconds(), d.getTimezoneOffset(), lat, lonEast);
	return MoonPos(obs)[3];
}

// The stretch of time the Moon is above the horizon around a moment: the
// stretch that contains the moment, otherwise the nearest one within 20 hours.
// Returns { rise, set } as Julian dates (UT); either is null when it lies
// outside the 20 hours searched (far north or south the Moon can stay up or
// down for days). Returns null when the Moon is not up at all in that time.
function moonUpAround(jdCentre, lat, lonEast)
{
	var STEP = 5 / 1440, SPAN = 20 / 24;
	var best = null, bestGap = 99;
	var prevJd = jdCentre - SPAN, prevH = moonHeightAt(prevJd, lat, lonEast);
	var rise = (prevH > 0) ? null : undefined;       // undefined = not in an "up" stretch
	var cross;
	for (var jd = prevJd + STEP; jd <= jdCentre + SPAN + STEP / 2; jd += STEP)
	{
		var h = moonHeightAt(jd, lat, lonEast);
		var ended = false, set = null;
		if (prevH <= 0 && h > 0)
			rise = prevJd + STEP * (0 - prevH) / (h - prevH);
		else if (prevH > 0 && h <= 0)
		{
			set = prevJd + STEP * prevH / (prevH - h);
			ended = true;
		}
		if (!ended && jd + STEP > jdCentre + SPAN + STEP / 2 && h > 0)
			ended = true;                            // still up at the end of the search
		if (ended && rise !== undefined)
		{
			var from = (rise === null) ? jdCentre - SPAN : rise;
			var to = (set === null) ? jdCentre + SPAN : set;
			var gap = (jdCentre < from) ? from - jdCentre : ((jdCentre > to) ? jdCentre - to : 0);
			if (gap < bestGap)
			{
				bestGap = gap;
				best = { rise: rise, set: set };
			}
			rise = undefined;
		}
		prevJd = jd;
		prevH = h;
	}
	return best;
}

// First and last moment a solar eclipse shows from one place (the Sun being up).
// Returns { begin, end } as Julian dates (UT), to the nearest minute.
function solarEclipseSpanAt(e, lat, lonEast)
{
	var begin = null, end = null;
	for (var minutes = -240; minutes <= 240; minutes++)
	{
		var jd = e.jdMax + minutes / 1440;
		if (solarEclipseMoment(e, jd, lat, lonEast).type > 0)
		{
			if (begin === null) begin = jd;
			end = jd;
		}
	}
	return { begin: begin, end: end };
}

function twoDigits(n)
{
	return ((n < 10) ? "0" : "") + n;
}

// "17:26", or "Wed 17:26" when the moment is not on the given local day.
// weekdays: the gadget's list of short day names, Sunday first.
function dayInfoTime(jd, day, weekdays)
{
	var d = new Date(Math.round((jd - 2440587.5) * 1440) * 60000);     // to the nearest minute
	var text = twoDigits(d.getHours()) + ":" + twoDigits(d.getMinutes());
	if (!sameLocalDay(d, day))
		text = weekdays[d.getDay()] + " " + text;
	return text;
}

// The info panel's text (HTML) for one special day.
//   detail    an entry of specialDayDetails
//   day       the local calendar day (a Date)
//   weekdays, months   the gadget's language lists
//   headMoon  picture of that day's moon for the heading
// Laid out like the gadget's data pages: a white heading with the day's moon,
// labels light grey, values soft yellow, section headings light blue and
// underlined, eclipse names red / orange, moon names amber.
var DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

// v2.0: the moment (Julian date, UT) at which a special day is shown on the main
// moon when its picture in the info panel is clicked: the middle of an eclipse,
// or the time of the full moon.
function specialDayMoment(detail)
{
	if (detail.kind == "lunar")
		return detail.ecl.jdMax;
	if (detail.kind == "solar")
		return detail.here.jdMax;
	return detail.jdFull;
}

function dayInfoHtml(detail, day, lat, lonEast, weekdays, months, headMoon)
{
	function value(t)   { return "<b style='color:#FFE08A'>" + t + "</b>"; }
	function heading(t) { return "<b><u style='color:#8FC7FF'>" + t + "</u></b><br>"; }
	function named(t, colour) { return "<b style='color:" + colour + "'>" + t + "</b><br>"; }
	// indented grey line; a line that wraps keeps the indent
	function note(t)    { return "<div style='margin-left:10px;color:#A0A0A0'>" + t + "</div>"; }
	function when(jd)   { return dayInfoTime(jd, day, weekdays); }
	var GAP = "<div style='height:5px;font-size:1px;overflow:hidden'></div>";
	// a time during which the Moon is below the horizon is shown greyed
	function moonTime(jd)
	{
		if (moonHeightAt(jd, lat, lonEast) > 0)
			return value(when(jd));
		return "<span style='color:#A0A0A0'>" + when(jd) + " (Moon down)</span>";
	}
	function moonUpLine(jd)
	{
		var up = moonUpAround(jd, lat, lonEast);
		if (up === null)
			return "Moon stays below the horizon<br>";
		if (up.rise === null && up.set === null)
			return "Moon stays above the horizon<br>";
		return "Moon rise " + value(up.rise === null ? "--:--" : when(up.rise)) + "<br>"
			+ "Moon set " + value(up.set === null ? "--:--" : when(up.set)) + "<br>";
	}

	var title, body;
	var m = 1 / 1440;

	if (detail.kind == "lunar")
	{
		var e = detail.ecl;
		if (e.type == 2)
		{
			title = "Blood Moon";
			body = heading("Total lunar eclipse") + named("Blood Moon", "#FF6A4A") + note("The Moon turns red in Earth's shadow");
		}
		else
		{
			title = "Partial Eclipse";
			body = heading("Partial lunar eclipse") + named(Math.round(e.magnitude * 100) + "% in shadow", "#FF6A4A");
		}
		body += GAP + "Shadow begins " + moonTime(e.jdMax - e.semiPartial * m) + "<br>";
		if (e.type == 2)
		{
			body += "Totality begins " + moonTime(e.jdMax - e.semiTotal * m) + "<br>";
			body += "Totality ends " + moonTime(e.jdMax + e.semiTotal * m) + "<br>";
		}
		else
			body += "Greatest " + moonTime(e.jdMax) + "<br>";
		body += "Shadow ends " + moonTime(e.jdMax + e.semiPartial * m) + "<br>";
		body += moonUpLine(e.jdMax);
	}
	else if (detail.kind == "solar")
	{
		var here = detail.here;
		var kinds = ["", "Partial, " + Math.round(here.magnitude * 100) + "% of the Sun's width", "Annular (ring)", "Total"];
		title = "Solar Eclipse";
		body = heading("Solar eclipse") + named(kinds[here.type], "#FFB13B") + GAP;
		var span = solarEclipseSpanAt(detail.sole, lat, lonEast);
		if (span.begin !== null)
		{
			body += "Begins " + value(when(span.begin)) + "<br>";
			body += "Greatest " + value(when(here.jdMax)) + "<br>";
			body += "Ends " + value(when(span.end)) + "<br>";
		}
		body += GAP + note("Times within a few minutes.") + note("Never look at the Sun unprotected.");
	}
	else
	{
		body = heading("Full Moon");
		if (detail.kind == "blue")
		{
			title = "Blue Moon";
			body += named("Blue Moon", "#8FB8FF") + note("The second full moon of " + months[detail.monthIndex]);
		}
		else
		{
			title = "Honey Moon";
			body += named("Honey Moon", "#FFC56B") + note("The full moon of June");
		}
		body += GAP + "Full at " + value(when(detail.jdFull)) + "<br>";
		body += moonUpLine(detail.jdFull);
	}

	return "<span style='color:#FFFFFF;font-size:x-small;font-weight:bold'>" + title + "</span>"
		+ "<img id='dayInfoMoon' src='" + headMoon + "' width='28' height='28' alt='' style='vertical-align:middle;margin-left:3px;border:0'><br>"
		+ "Day " + value(day.getDate() + " " + months[day.getMonth()] + " (" + DAY_NAMES[day.getDay()] + ")") + "<br>"
		+ GAP + body;
}
