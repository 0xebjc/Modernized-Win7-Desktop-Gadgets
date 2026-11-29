// various bits of code required for Moon Phase II
// Mark Crossley 2007,2008,2009

// v1.2 - added rotation animation
// v1.3 - individual image sizes
// v1.4 - rotation takes shortest route
//      - added smaller size - centred in sidebar
// v1.5 - Added new Lunar North/South up orientations
//		- Fixes compatability issue with IE8
//		- Implements a workaround for Sidebar bug in Windows 7
//		- Changes the user entered date/time label from UTC to Local Time
//		- Fixes handling of time zone on user entered dates
//		- Improved location database, now organised by country/city (>4000 cities)
//		- Data flyout now via icon
//		- Docked size now always 130px, user size when undocked.
// v1.6 - Added simulated atmospheric extinction
//      - Added dimming below horizon
//      - Changed popup text to use a background image



// global variables

var debug = false;							//Enable debug output messages

var g_dblLatDeg;							//Users latitude in degrees (N +ve)
var g_dblLongDeg;							//Users longitude in degrees (E +ve)

var g_strTextPage1, g_strTextPage2, g_strTextPage3;			//hold the information panel pages
var g_intPage = 0;							//holds the current info page to display

var g_intLastSize = 0;							//Track the size, so we do not animate resizing every update

// create the image holders
var gMoon, gMask, gExtinction;

// image rotation variables
var gMdifAngle, gMendAngle, gMcurStep, gMsteps;
var gIdifAngle, gIendAngle, gIcurStep, gIsteps;

// Create object to hold preference settings
var PREF = {};

PREF.NS = PREF.LatDeg = PREF.LatMin = PREF.WestEast = PREF.LonDeg = PREF.LonMin = PREF.Coord = PREF.View = null;
PREF.Size = 130;
PREF.Popup = PREF.Opacity = PREF.Realtime = PREF.Year = PREF.Month = PREF.Day = PREF.Hour = PREF.Minute = null;
PREF.Extinction = PREF.Dimming = null;

//HTML spacer
var spacer = "&nbsp;&nbsp;&nbsp;&nbsp;";


function MoonPhase_OnLoad()
{

	// Enable the gadget settings functionality.
	System.Gadget.settingsUI = "setup.html";
    	System.Gadget.onUndock = checkState;
    	System.Gadget.onDock = checkState;

	//Create the Moon and shadow image objects
	//And simulated atmospheric dimming
	gMoon = background.addImageObject("", 0, 0);
	gExtinction = background.addImageObject("", 0, 0);
	gMask = background.addImageObject("", 0, 0);
	
	//initialise Observer object
	setObserver(true);

	//now we really start
	//main();
	settingsClosed();

	//Set the update interval to 1 minute
	setInterval("UpdateImage()", 1 * 60 * 1000);

}


function main()
{

	//update the preferences
	updateBehavior();

	//update the image
	updateImage();

}


function updateBehavior()
{

	//update all the preference global variables
	SettingsManager.loadFile();
	PREF.NS    = SettingsManager.getValue("Location","lat_ns","0");
	PREF.LatDeg  = SettingsManager.getValue("Location","lat_deg","53");
	PREF.LatMin  = SettingsManager.getValue("Location","lat_min","20");
	PREF.WestEast    = SettingsManager.getValue("Location","lon_we","0");
	PREF.LonDeg  = SettingsManager.getValue("Location","lon_deg","2");
	PREF.LonMin  = SettingsManager.getValue("Location","lon_min","30");
	PREF.Coord = SettingsManager.getValue("Data","coords","0");
	PREF.Popup = +SettingsManager.getValue("Data","popup",0);
	PREF.Tip = +SettingsManager.getValue("Data","tip",1);
	PREF.View  = SettingsManager.getValue("View","ans","0");
	PREF.Size  = SettingsManager.getValue("View","img_size","130");

	//Convert old saved settings to new
	if (PREF.Size < 10) PREF.Size = 130;

	PREF.Opacity = SettingsManager.getValue("View","opacity","4");
	//Convert saved index seting into a pixel size
	PREF.Opacity = 50 + PREF.Opacity * 5;
	PREF.Realtime = SettingsManager.getValue("Datetime","realtime","0");
	PREF.Year = SettingsManager.getValue("Datetime","year","2007");
	PREF.Month = SettingsManager.getValue("Datetime","month","3");
	PREF.Day = SettingsManager.getValue("Datetime","day","3");
	PREF.Hour = SettingsManager.getValue("Datetime","hour","21");
	PREF.Minute = SettingsManager.getValue("Datetime","minute","5");

	PREF.Extinction = SettingsManager.getValue("View","extinction","1");
	PREF.Dimming = SettingsManager.getValue("View","dimming","5");
	//Convert index setting into a percentage
	PREF.Dimming *= 10;
	
	//get and validate the users longitude
	var cur_setting = PREF.LonDeg + ":" + PREF.LonMin;
	if (PREF.WestEast == "0") cur_setting += "W"; else cur_setting += "E";

	g_dblLongDeg = validateLatLon(cur_setting)
	if (g_dblLongDeg == -999)
	{
		alert(strAlertMsgLong);
		return;
	}
	//get and validate the users latitude
	cur_setting = PREF.LatDeg + ":" + PREF.LatMin;
	if (PREF.NS == "0") cur_setting += "N"; else cur_setting += "S";

	g_dblLatDeg = validateLatLon(cur_setting)
	if (g_dblLatDeg == -999)
	{
		alert(strAlertMsgLat);
			return;
	}

	//show the tooltip?
	if (PREF.Tip)
		document.getElementById("mainBody").title = LANG.TipText;
	else
		document.getElementById("mainBody").title = "";
	
	//set shadow density
	gMask.opacity = PREF.Opacity;

	//set User date/time if required
	if (PREF.Realtime == "1")
	{
		observer.year = +PREF.Year;
		observer.month = +PREF.Month;
		observer.day = +PREF.Day;
		observer.hours = +PREF.Hour;
		observer.minutes = +PREF.Minute;
		observer.seconds = 0;
	}


/*	//show eclipses?
	if (preferences.showEclipsePref.value == "1")
	{
		//Need YWEv4 or later to do this
		var konVersion = konfabulatorVersion();
		konVersion = konVersion.split(".");
		if (konVersion[0] >= 4)
		{
			//OK enable eclipse display
			//Create canvas
		}
		else
		{
			//Not YWEv4 or later. Disable eclipse display
			preferences.showEclipsePref.value = "0";
		}
	}
	else
	{
		//do not show eclipses
		//destroy canvas (if it exists)
	}
*/

	//if (debug) System.Debug.outputString("resizing to " + PREF.Size);
	checkState();
	updateImage();


}


function updateImage()
{
	//set the current date/time, lat long etc
	setObserver(false);
	//find the Moons ra, dec, range, alt, az, pa
	var arrMoonPos = MoonPos(observer);
    	//get the current phase
	var phase = arrMoonPos[5];

	//convert to our image phase
	var imgNameMask = phase;

	//Get the dates of the next New and Full Moons
	var mfn = moons(observer.year);
	// Julian date now at at Greenwich
	var jdg = jd0(observer.year,observer.month,observer.day)+0.5;

	var iFirst = 0, iLast = 28, iNew = 0;
	// for the full year delete the next for loop.
	// List at least two full and new after the current date
	for (var i=0; i<=28; i++)
	{
		if (mfn[i] > jdg)
		{
			iFirst = i-i%2;
			if (iFirst == i)
				iLast = (iFirst > 25) ? 28 : iFirst+3;
			else
				iLast = (iFirst > 23) ? 28 : iFirst+5;
			break;
		}
	}


	//The date/times returned are in UTC, need a Date() object to convert to local time
	var locDate = new Date();
	locDate.setFullYear(observer.year,observer.month-1,observer.day);
	locDate.setHours(observer.hours,observer.minutes,0);
	var jdNow = jd0(locDate.getUTCFullYear(),locDate.getUTCMonth()+1,locDate.getUTCDate()) + locDate.getUTCHours()/24+locDate.getUTCMinutes()/1440;

	//find age of this lunation
	for (var i=0; i<28; i++)
	{
		if (mfn[i] > jdNow) break;
		if (mfn[i] <= jdNow && !(i%2))	//find last new Moon
				iNew = i;
	}

	var age = jdNow - mfn[iNew];
	var age2 = age.toFixed(2);
	//if (debug) System.Debug.outputString("age=" + age + " new=" + mfn[iNew]);
	age = Math.floor(age) +"d "+ hmstring((age-Math.floor(age))*24);

	//common name
	var strPhaseName = phaseName(Math.round(phase));

	//round image to nearest even number
	imgNameMask = Math.round(imgNameMask/2)*2;
	if (imgNameMask > 180) imgNameMask = 360-imgNameMask;

	//For the Mask construct a 3 digit text number for filename
	imgNameMask = "00" + imgNameMask;
	imgNameMask = imgNameMask.substring(imgNameMask.length, imgNameMask.length - 3) + ".png";

	//construct image name for disk
	var l = arrMoonPos[7]; var b = arrMoonPos[8];
	l = Math.round(l/2)*2; b = Math.round(b/2)*2
	var imgNameDisk = "" + l + b + ".png";

	//display the appropriate mask & disk images
    	if (System.Gadget.docked)
		var imageSize = "130";
	else
		var imageSize = PREF.Size;

	gMask.src = "masks-" +imageSize+ "/" + imgNameMask;
	gMoon.src = "disks-" +imageSize+ "/" + imgNameDisk;
	//gMask.src = "masks-200/" + imgNameMask;
	//gMoon.src = "disks-200/" + imgNameDisk;

	//atmospheric extinction & below horizon
	//if below horizon and horizon mask enabled...
	if (arrMoonPos[3] < -0.25  && PREF.Dimming > 0)
	{
		//darken the whole image
		gExtinction.src = "masks-" +imageSize+ "/180.png"
		gExtinction.opacity = PREF.Dimming;
	}
	else if (PREF.Extinction == "1")
	{ //show atmospheric extinction?
		var extinc = Extinction(arrMoonPos[3]);
		gExtinction.src = "masks-" +imageSize+ "/extinction.png";
		gExtinction.opacity = extinc[0];
	}
	else
		//show as normal
		gExtinction.opacity = 0;
	
	//rotate the image to correct orientation - if required
	var rotation = moonPA(observer,arrMoonPos[0],arrMoonPos[1],arrMoonPos[6]);
	//if (debug) System.Debug.outputString("PA AxZ="+rotation[0]+" PA BLZ="+rotation[1]+" PA AxN="+rotation[2]+ " PA BLN="+rotation[3]);

	//Stop any rotation in progress
	clearTimeout("rotateMask()");
	clearTimeout("rotateMoon()");

	if (PREF.View == "0")	// Apparant view
	{
		gIendAngle = rotation[0];
		gMendAngle = rotation[1];
	}
	if (PREF.View == "1")		// Sky North up
	{
		gIendAngle = rotation[2];
		gMendAngle = rotation[3];
	}
	if (PREF.View == "2")		// Lunar North up
	{
		gIendAngle = 0;
		gMendAngle = rev(0-rotation[2]+rotation[3]);
	}
	if (PREF.View == "3")		// Sky South up
	{
		gIendAngle = rev(rotation[2] + 180);
		gMendAngle = rev(rotation[3] + 180);
	}
	if (PREF.View == "4")		// Lunar South up
	{
		gIendAngle = 180;
		gMendAngle = rev(0-rotation[2]+rotation[3] + 180);
	}

	var arrAngles = longWayRound(gMoon.rotation, gIendAngle);
	gMoon.rotation = arrAngles[0];
	gIendAngle = arrAngles[1];

	gIcurStep = 1;
	gIsteps = countSteps(gMoon.rotation, gIendAngle);
	gIdifAngle = gIendAngle-gMoon.rotation;

	arrAngles = longWayRound(gMask.rotation, gMendAngle);
	gMask.rotation = arrAngles[0];
	gMendAngle = arrAngles[1];

	gMcurStep = 1;
	gMsteps = countSteps(gMask.rotation, gMendAngle);
	gMdifAngle = gMendAngle-gMask.rotation;

	rotateMask();
	rotateMoon();


	//illuminated fraction
	var illumFrac = 100.0*(1.0+cosd(phase))/2.0;
	illumFrac = illumFrac.toFixed(1);
	//if (debug) System.Debug.outputString("Illuminated fraction  = " + illumFrac + "%");

	//round off the phase to one decimal place
	phase = phase.toFixed(1);
	//if (debug) System.Debug.outputString("Phase angle = " + phase + "°");
	g_strTextPage1 = "<span style='font-size:x-small;'><b>" + strPhaseName + "</b></span><br>" +
					 LANG.CurrentPhase + "<b>" + phase + "°</b><br>" +
					 LANG.Age1 + "<b>" + age + " ("+ age2 + LANG.Age2L +")</b><br>" +
					 LANG.IllumFrac + "<b>" + illumFrac + "%</b><br><br>";

	//set the tooltips
	if (PREF.Realtime == "0")
	{
		g_popupData = LANG.RealTimeTooltip + "<br>";
	}
	else
	{
		g_popupData = observer.year + "/" + observer.month + "/" + observer.day + "<br>" +
						hmsstring(observer.hours + observer.minutes/60) + "<br>";
	}

	g_popupData += age2 + LANG.Age2L + "<br>" + illumFrac + "%";

	if (PREF.Popup)
		document.getElementById("popup_Data").innerHTML = g_popupData;
	else
		document.getElementById("popup_Data").innerHTML = "";

	//convert geocentric ra,dec,dist to topocentric if required
	if (PREF.Coord == "0")
		var arrTopo = geo_topo(arrMoonPos[0],arrMoonPos[1],observer,arrMoonPos[2]);
	else
		var arrTopo = new Array(arrMoonPos[0],arrMoonPos[1],arrMoonPos[2]);

	//if (debug) System.Debug.outputString("Geocentric  RA " + hmstring(arrMoonPos[0]) + " Dec " + anglestring(arrMoonPos[1]));
	//if (debug) System.Debug.outputString("Topocentric RA " + hmstring(arrTopo[0]) + " Dec " + anglestring(arrTopo[1]));

	g_strTextPage1 += "<b><u>" + LANG.MoonPos + "</u></b>";
	// Tell the user if we are displaying topo or geocentric
	if (PREF.Coord == "0")
		g_strTextPage1 += "(" + LANG.Topocentric + "):";
	else
		g_strTextPage1 += "(" + LANG.Geocentric + ")";

	g_strTextPage1 += "<br>" +spacer+  "RA <b>" + hmstring(arrTopo[0]) + "</b> Dec <b>" + anglestring(arrTopo[1]) + "</b><br>";
	//if (debug) System.Debug.outputString("  Alt:" + arrMoonPos[3] + " Az:" + arrMoonPos[4]);
	g_strTextPage1 += spacer + "Alt <b>" + Math.round(arrMoonPos[3]) + "°</b> Az <b>" + Math.round(arrMoonPos[4]) + "°</b>";
	// Check if Moon below the horizon - no allowance for refraction
	if (arrMoonPos[3] < -0.25 )
		g_strTextPage1 += " " + LANG.BelowHorizon +"<br>";
	else
		g_strTextPage1 += "<br>";
	//if (debug) System.Debug.outputString(LANG.MoonRange + "G:" + arrMoonPos[2] + " T:" + arrTopo[2] +"km");
	// We already put the relavant topo/geo distance value in the array
	g_strTextPage1 += spacer + LANG.MoonRange + "<b>" + arrTopo[2] + "km</b><br>";

	//add constellation
	g_strTextPage1 += spacer + LANG.Constellation + "<b>" + constellation(arrTopo[0],arrTopo[1],observer) + "</b><br>";

	//Add Libration info
	g_strTextPage1 += "<b><u>" + LANG.MoonLibration + "</u></b><br>";
	g_strTextPage1 += spacer + LANG.MoonLibLong + "<b>" + arrMoonPos[7].toFixed(1) + "°</b> " + LANG.MoonLibLat + "<b>" + arrMoonPos[8].toFixed(1) + "°</b><br>";

	//find the Moon rise and set times
	var arrMoonRiseSet = moonrise(observer);

    if ((arrMoonRiseSet[0]<0) && (arrMoonRiseSet[1]<0))
    {
		// The Moon doesn't rise or set today as it's...
		if (arrMoonRiseSet[0]==-1)
		{
			// below the horizon all day
			//if (debug) System.Debug.outputString(LANG.MoonDown);
			g_strTextPage1 += LANG.MoonDown + "<br>";
		}
		else
		{
			// above the horizon all day
			//if (debug) System.Debug.outputString(LANG.MoonUp);
			g_strTextPage1 += LANG.MoonUp + "<br>";
		}
    }
    else
    {
    	var temp1 = "";
    	var temp2 = "";
		// A 'normal' day, there is a rise and/or set
		if (arrMoonRiseSet[0]>=0)
		{
			//if (debug) System.Debug.outputString(LANG.MoonRise + hmstring(arrMoonRiseSet[0]));
			temp1 = LANG.MoonRise + "<b>" + hmstring(arrMoonRiseSet[0]) + "</b>";
			var a = arrMoonRiseSet[0] + observer.tz/60.0;
			//if (debug) System.Debug.outputString(LANG.MoonRise + hmstring(a) + "UTC");
			if (a >=0 && a <24) temp1 += " (" + hmstring(a) +" UTC)";
			temp1 += "<br>";
		}
		else
		{
			//no Moon rise today
			temp1 = LANG.MoonRise + "<b>--:--</b><br>";
		}

		if (arrMoonRiseSet[1]>=0)
		{
			//if (debug) System.Debug.outputString(LANG.MoonSet + hmstring(arrMoonRiseSet[1]));
			temp2 = LANG.MoonSet + "<b>" + hmstring(arrMoonRiseSet[1]) + "</b>";
			var a = arrMoonRiseSet[1] + observer.tz/60.0;
			//if (debug) System.Debug.outputString(LANG.MoonSet + hmstring(a) + "UTC");
			if (a >=0 && a <24) temp2 += " (" + hmstring(a) +" UTC)";
			temp2 += "<br>";
		}
		else
		{
			//no Moon set today
			temp2 = LANG.MoonSet + "<b>--:--</b><br>";
		}

		// Put the rise/set times in order
		if (arrMoonRiseSet[0] < arrMoonRiseSet[1])
			g_strTextPage1 += temp1 + temp2;
		else
			g_strTextPage1 += temp2 + temp1;
	}

    //find the Sun rise and set times
	var arrSunRiseSet = sunrise(observer, -0.833);
	//if (debug) System.Debug.outputString(LANG.SunRise + arrSunRiseSet[0]);
	if (arrSunRiseSet[0] == "++++")
		g_strTextPage1 += LANG.SunUp + "<br>";
	else if (arrSunRiseSet[0] == "----")
		g_strTextPage1 += LANG.SunDown + "<br>";
	else
	{
		g_strTextPage1 += LANG.SunRise + "<b>" + arrSunRiseSet[0] + "</b><br>";
		//if (debug) System.Debug.outputString(LANG.SunSets + arrSunRiseSet[1]);
		g_strTextPage1 += LANG.SunSets + "<b>" + arrSunRiseSet[1] + "</b>";

	}



	//blank the page
	g_strTextPage2 = "";

	if (iLast>iFirst+4) iLast=iFirst+4;
	for (var i=iFirst; i<=iLast; i++)
	{
		var nextm = jdtocd(mfn[i]);

		//Prime the date object with the UTC date/tme
		locDate.setUTCFullYear(nextm[0],nextm[1]-1,nextm[2]);
		locDate.setUTCHours(nextm[4]);
		locDate.setUTCMinutes(nextm[5]);

		//write the date/time in UTC
		g_strTextPage2 += (i%2) ? "<b>" + LANG.FullMoon + "</b><br>": "<b>" + LANG.NewMoon + "</b><br>";
		g_strTextPage2 += "   " + nextm[0];
		g_strTextPage2 += ((nextm[1]<10) ? "-0" : "-") + nextm[1];
		g_strTextPage2 += ((nextm[2]<10) ? "-0" : "-") + nextm[2] + " ";
		g_strTextPage2 += ((nextm[4]<10) ? "0" : "") + nextm[4];
		g_strTextPage2 += ((nextm[5]<10) ? ":0" : ":") + nextm[5]+" UTC<br>";

		//write the date/time in local time
		g_strTextPage2 += "   " + locDate.getFullYear();
		g_strTextPage2 += (((locDate.getMonth()+1)<10) ? "-0" : "-") + (locDate.getMonth()+1);
		g_strTextPage2 += ((locDate.getDate()<10) ? "-0" : "-") + locDate.getDate() + " ";
		g_strTextPage2 += ((locDate.getHours()<10) ? "0" : "") + locDate.getHours();
		g_strTextPage2 += ((locDate.getMinutes()<10) ? ":0" : ":") + locDate.getMinutes()+ " " + LANG.Local + "<br>";
	}

	// Add Astronomical constellation
	//g_strTextPage3 = LANG.Constellation + constellation(arrTopo[0],arrTopo[1],observer);
	// Add Astrological sign of the zodiac
	//g_srtTextPage3 += LANG.Zodiac + moonZodiac();


	//all done - go back to sleep.
}


function validateLatLon(latlon)
{
	//if (debug) System.Debug.outputString("validateLatLon("+latlon+")");
	latlon = latlon.replace(/[\s]*$/,'');           	// strip trailing whitespace
	var dir = latlon.slice(-1).toUpperCase();       	// compass dir'n
	latlon = latlon.toUpperCase();
	if (!/[NSEW]/.test(dir)) return -999;            	// check for correct compass direction
	latlon = latlon.slice(0,-1);                    	// and lose it off the end
														// check for valid sequence
	//if (!/^\d+[\s:D\.]+\d*[\s:M]?\d*[\s:S]?$/.test(latlon)) return -999;

	var dms = latlon.split(/[\s:DMS]/)        			// check for separator symbols indicating d/m/s

	switch (dms.length) 								// convert to decimal degrees...
	{
		case 3:                                     	// interpret 3-part result as d/m/s
			var deg = dms[0]/1 + dms[1]/60 + dms[2]/3600;
			break;
		case 2:                                     	// interpret 2-part result as d/m
			var deg = dms[0]/1 + dms[1]/60;
			break;
		case 1:                                     	// non-separated decimal format dd.ddd
			var deg = latlon;
			break;
		default:
			return -999;
	}
	if (/[WS]/.test(dir)) deg = -deg;               	// take west and south as -ve
	//if (debug) System.Debug.outputString("validateLatLon() return:"+deg);
	return deg
}



//If we resize the image, we now animate the rescaling
function resizeImages(newSize)
{
	//first check if the size has changed
	if (g_intLastSize == newSize)
	{
		//work around for Sidebar bug. If you undock/resize to the same size
		//then the Gadget freezes. So make it one pixel smaller, then resize
		//back to original
		resizeImages(newSize-1);
		resizeImages(newSize);
		return;
	}

	var offset = 0;

	mainBody.style.height = mainBody.style.width = newSize;

	popup_Image.style.top = newSize/2 - 27;
	popup_Image.style.left = newSize/2 - 35;
	
	gMask.width = gMask.height = newSize;
	gMoon.width = gMoon.height = newSize;
	gExtinction.width = gExtinction.height = newSize;

	if (!g_intLastSize == 0)
		updateImage();

	g_intLastSize = newSize;
}


function showInfo()
{
	if (System.Gadget.Flyout.show)
		System.Gadget.Flyout.show = false;
	else
	{
		System.Gadget.Flyout.file = "MoonData.html";
		System.Gadget.Flyout.show = true;
	}
}


function rotateMask()
{
	// calculate the easeIn/easeOut values
	gMask.rotation = gMendAngle - ((Math.cos(gMcurStep/gMsteps*Math.PI)/2)+0.5)*gMdifAngle;

	if (gMcurStep != Math.abs(gMsteps))
	{
		gMcurStep++;
		setTimeout("rotateMask()", 20);
	}
	else
	{
		//All done - reset the rotation within 0-360 range
		if (gMask.rotation > 360) gMask.rotation = gMask.rotation - 360;
	}
}


function rotateMoon()
{
	// calculate the easeIn/easeOut values
	gMoon.rotation = gIendAngle - ((Math.cos(gIcurStep/gIsteps*Math.PI)/2)+0.5)*gIdifAngle;

	if (gIcurStep != Math.abs(gIsteps))
	{
		gIcurStep++;
		setTimeout("rotateMoon()", 20);
	}
	else
	{
		//All done - reset the rotation within 0-360 range
		if (gMoon.rotation > 360) gMoon.rotation = gMoon.rotation - 360;
	}
}


function countSteps(start,end)
{
	var steps = Math.abs(end-start)/2; 	//180 steps would be too many for a full rotation
	steps = Math.round(steps)+1; 		//round towards zero, but always return a min of 1 step
	return steps;
}


function longWayRound(start, end)
{
	if (end-start > 180)
		start = start + 360;
	else if (start-end > 180)
		end = end + 360;

	return new Array(start,end);
}


function settingsClosed()
{
	//Allow time for the Gadget to resize back to normal before we do anything
	setTimeout("main()", 400);
}


function checkState()
{
    if (System.Gadget.docked)
    {
        resizeImages(130);
    }
    else
    {
        resizeImages(PREF.Size);
    }
}


function mouseOn()
{
	if (PREF.Popup == "1")
		popup_Image.style.visibility='visible';
}

function mouseOff()
{
	if (PREF.Popup == "1")
		popup_Image.style.visibility='hidden';
}
