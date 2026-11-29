

var Countries = new Array();
var Cities = new Array();
var Latitude = new Array();
var Longitude = new  Array();
var gLocFileRead = false;
var gHomeSet;

function showTab1()
{
	setupLocation.style.visibility="visible";
	tabLocation.className = "selTab";

	setupView.style.visibility="hidden";
	tabView.className = "unSelTab";

	setupDateTime.style.visibility="hidden";
	tabDateTime.className = "unSelTab";

	setupAbout.style.visibility="hidden";
	tabAbout.className="unSelTab";
}


function showTab2()
{
	setupLocation.style.visibility="hidden";
	tabLocation.className = "unSelTab";

	setupView.style.visibility="visible";
	tabView.className = "selTab";

	setupDateTime.style.visibility="hidden";
	tabDateTime.className = "unSelTab";

	setupAbout.style.visibility="hidden";
	tabAbout.className="unSelTab";
}

function showTab3()
{
	setupLocation.style.visibility="hidden";
	tabLocation.className = "unSelTab";

	setupView.style.visibility="hidden";
	tabView.className = "unSelTab";

	setupDateTime.style.visibility="visible";
	tabDateTime.className = "selTab";

	setupAbout.style.visibility="hidden";
	tabAbout.className="unSelTab";
}

function showTab4()
{
	setupLocation.style.visibility="hidden";
	tabLocation.className = "unSelTab";

	setupView.style.visibility="hidden";
	tabView.className = "unSelTab";

	setupDateTime.style.visibility="hidden";
	tabDateTime.className = "unSelTab";

	setupAbout.style.visibility="visible";
	tabAbout.className = "selTab";
}


function realtime_clicked()
{
	if (realtime[0].checked)
	{
		u_year.disabled = true;
		u_month.disabled = true;
		u_day.disabled = true;
		u_hour.disabled = true;
		u_minute.disabled = true;
		btnToday.disabled = true;
	}
	else
	{
		u_year.disabled = false;
		u_month.disabled = false;
		u_day.disabled = false;
		u_hour.disabled = false;
		u_minute.disabled = false;
		btnToday.disabled = false;
	}
}


function setToday()
{
	var now = new Date();
	u_year.value = now.getFullYear();
	u_month.value = now.getMonth()+1;
	u_day.value = now.getDate();
	u_hour.value = now.getHours();
	u_minute.value = Math.round(now.getMinutes()/5)*5;
	checkMonth();
}


function Setup_Init()
{
	//set up localised HTML
	tabLocation.innerHTML = LANG.Location;
	tabView.innerHTML = LANG.ViewTab;
	tabDateTime.innerHTML = LANG.DateTime;
	settingLocation.innerHTML = LANG.Location;
	settingLatitude.innerHTML = LANG.MoonLibLat;
	settingLongitude.innerHTML = LANG.MoonLibLong;
	settingTDegree.innerHTML = LANG.DegreeSh;
	settingTMinute.innerHTML = LANG.MinuteSh;
	settingNDegree.innerHTML = LANG.DegreeSh;
	settingNMinute.innerHTML = LANG.MinuteSh;
	btnSetHome.value = LANG.SetHome;
	btnGetHome.value = LANG.GetHome;
	settingLocList.innerHTML = LANG.PresetLocations;
	setupSelLoc.innerHTML = LANG.SelectLocation;
	settingDisplay.innerHTML = LANG.DisplayData;
	settingTopo.innerHTML = LANG.Topocentric;
	settingGeo.innerHTML = LANG.Geocentric;
	settingPopup.innerHTML = LANG.Popup;
	settingTip.innerHTML = LANG.Tip;
	settingView.innerHTML = LANG.View;
	settingApparent.innerHTML = LANG.Apparent;
	settingNorth.innerHTML = LANG.NorthUp;
	settingSouth.innerHTML = LANG.SouthUp;
	settingLunarNorth.innerHTML = LANG.LunarNorthUp;
	settingLunarSouth.innerHTML = LANG.LunarSouthUp;
	settingExtincFS.innerHTML = LANG.Extinction;
	settingExtinc.innerHTML = LANG.ExtinctionLbl;
	settingDimming.innerHTML = LANG.Horizon;

	// determine Sidebar version
	var ver = System.Gadget.platformVersion;
	if (ver >= "1.0.7000.0")	// Windows 7
		settingSize.innerHTML = LANG.LargeSize;
	else						// Vista
		settingSize.innerHTML = LANG.UndockedSize;

	settingMask.innerHTML = LANG.ShadowDensity;
	settingDateTime.innerHTML = LANG.DateTime;
	settingRealTime.innerHTML = LANG.RealTime;
	settingUserTime.innerHTML = LANG.UserTime;
	settingUserDate.innerHTML = LANG.UserDateTime;
	settingYear.innerHTML = LANG.UserYear;
	settingMonth.innerHTML = LANG.UserMonth;
	settingDay.innerHTML = LANG.UserDay;
	settingHour.innerHTML = LANG.UserHour;
	settingMin.innerHTML = LANG.UserMinute;
	settingUTC.innerHTML = LANG.LocalTime;
	btnToday.value = LANG.Today;

	//set up localised controls
	for (i=0; i<2; i++) lat_ns.options[i] = new Option (LANG.NorthSouth[i],"");
	for (i=0; i<2; i++) lon_we.options[i] = new Option (LANG.WestEast[i],"");
	for (i=0; i<12; i++) u_month.options[i] = new Option (LANG.ShortMonth[i],i+1);


	SettingsManager.loadFile();

	gHomeSet = SettingsManager.getValue("Home","lat_ns","999");
	//if no home set then disable teh get home button
	if (gHomeSet == "999")
		btnGetHome.disabled = "disabled";

	lat_ns.selectedIndex = SettingsManager.getValue("Location","lat_ns","0");
	lat_deg.value = SettingsManager.getValue("Location","lat_deg","53");
	lat_min.value = SettingsManager.getValue("Location","lat_min","20");
	lon_we.selectedIndex = SettingsManager.getValue("Location","lon_we","0");
	lon_deg.value = SettingsManager.getValue("Location","lon_deg","2");
	lon_min.value = SettingsManager.getValue("Location","lon_min","30");

	coords[SettingsManager.getValue("Data","coords","0")].checked = true;
	popup.checked = +SettingsManager.getValue("Data","popup","0");
	tip.checked = +SettingsManager.getValue("Data","tip","1");
	ans[SettingsManager.getValue("View","ans","0")].checked = true;
	img_size.value = SettingsManager.getValue("View","img_size","130");
	opacity.selectedIndex = SettingsManager.getValue("View","opacity","5");
	realtime[SettingsManager.getValue("Datetime","realtime","0")].checked = true;
	u_year.value = SettingsManager.getValue("Datetime","year","2008");
	u_month.value = SettingsManager.getValue("Datetime","month","3");
	u_day.value = SettingsManager.getValue("Datetime","day","5");
	u_hour.value = SettingsManager.getValue("Datetime","hour","21");
	u_minute.value = SettingsManager.getValue("Datetime","minute","5");

	extinction.checked = +SettingsManager.getValue("View","extinction","1");
	dimming.selectedIndex = +SettingsManager.getValue("View","dimming","5");
	
	checkMonth();

	if (realtime[0].checked == true)
	{
		u_year.disabled = true;
		u_month.disabled = true;
		u_day.disabled = true;
		u_hour.disabled = true;
		u_minute.disabled = true;
		btnToday.disabled = true;
	}

	readLocations();
	selCountry.selectedIndex = SettingsManager.getValue("Location","country","170");
	setCity();
	selCity.selectedIndex = SettingsManager.getValue("Location","city","38");

	//set the version
	divVersion.innerHTML = System.Gadget.version;
}


function SettingsClosing(event)
{
 	if (event.closeAction == event.Action.commit)
 	{

		if (validateNumber(lat_deg.value, 0, 71, "Latitude degrees out of range") == false ||
		    validateNumber(lat_min.value, 0, 60, "Latitude minutes out of range") == false ||
		    validateNumber(lon_deg.value, 0, 180,"Longitude degrees out of range") == false ||
		    validateNumber(lon_min.value, 0, 71, "Longitude minutes out of range") == false ||
		    validateNumber(u_year.value, 1582, 2500, "Year out of range 1582-2500") == false)
		{
			event.cancel = true;
			return;
		}


		var cur_setting;

		SettingsManager.setValue("Location","lat_ns", lat_ns.selectedIndex);
		SettingsManager.setValue("Location","lat_deg", lat_deg.value);
		SettingsManager.setValue("Location","lat_min", lat_min.value);
		SettingsManager.setValue("Location","lon_we", lon_we.selectedIndex);
		SettingsManager.setValue("Location","lon_deg", lon_deg.value);
		SettingsManager.setValue("Location","lon_min", lon_min.value);

		SettingsManager.setValue("Location","country", selCountry.selectedIndex);
		SettingsManager.setValue("Location","city", selCity.selectedIndex);

		//if a home position isn't set, set home to the first selected coords
		if (gHomeSet == "999")
		{
			SettingsManager.setValue("Home","lat_ns", lat_ns.selectedIndex);
			SettingsManager.setValue("Home","lat_deg", lat_deg.value);
			SettingsManager.setValue("Home","lat_min", lat_min.value);
			SettingsManager.setValue("Home","lon_we", lon_we.selectedIndex);
			SettingsManager.setValue("Home","lon_deg", lon_deg.value);
			SettingsManager.setValue("Home","lon_min", lon_min.value);
		}

		if (coords[0].checked) cur_setting = "0"; else cur_setting = "1";
		SettingsManager.setValue("Data","coords", cur_setting);
		if (popup.checked) cur_setting = "1"; else cur_setting = "0";
		SettingsManager.setValue("Data","popup", cur_setting);
		if (tip.checked) cur_setting = "1"; else cur_setting = "0";
		SettingsManager.setValue("Data","tip", cur_setting);
		if (ans[0].checked) cur_setting = "0";	//apparent
		if (ans[1].checked) cur_setting = "1";	//sky north
		if (ans[2].checked) cur_setting = "2";	//lunar north
		if (ans[3].checked) cur_setting = "3";	//sky south
		if (ans[4].checked) cur_setting = "4";	//lunar south
		SettingsManager.setValue("View","ans", cur_setting);
		SettingsManager.setValue("View","img_size", img_size.value);
		SettingsManager.setValue("View","opacity", opacity.selectedIndex);
		if (realtime[0].checked) cur_setting = "0"; else cur_setting = "1";
		SettingsManager.setValue("Datetime","realtime",cur_setting);

		SettingsManager.setValue("Datetime","year",u_year.value);
		SettingsManager.setValue("Datetime","month",u_month.value);
		SettingsManager.setValue("Datetime","day",u_day.value);
		SettingsManager.setValue("Datetime","hour",u_hour.value);
		SettingsManager.setValue("Datetime","minute",u_minute.value);
		
		if (extinction.checked) cur_setting = "1"; else cur_setting = "0";
		SettingsManager.setValue("View","extinction",cur_setting);
		SettingsManager.setValue("View","dimming",dimming.selectedIndex);
	}

	SettingsManager.saveFile();
	event.cancel = false;
	System.Gadget.document.parentWindow.settingsClosed();
}




function validateNumber(value, min, max, msg)
{
	if ((parseInt(value) != value) || value < min || value > max) {
		System.Sound.beep();
		alert(msg);
		return false;
	}

	return true;
}


function readLocations()
{
	try
	{
		var fs = new ActiveXObject("Scripting.FileSystemObject");
		var d = new ActiveXObject("Scripting.Dictionary");
		try
		{
			var dat = new Array();
			//var f = fs.GetFile(System.Gadget.path + "\\Location.txt");
			var f = fs.GetFile(System.Gadget.path + "\\Locations.txt");
			var ts = f.OpenAsTextStream(1); // 1 = ForReading

			try
			{
				//dat = ts.ReadAll();
				var i = 0;
				while (!ts.AtEndOfStream)
				{
				     dat[i] = ts.ReadLine();
				     i++;
				}
			}
			finally
			{
				ts.Close();
			}


			if (dat.length > 0)
			{
				for (var i=0; i< dat.length; i++)
				{
					var lin = dat[i].split("\t");
					Cities[i] = lin[0] + "\t" + lin[1];
					Latitude[i] = lin[2];
					Longitude[i] = lin[3];
					//Check if we already have this country
					if (!d.Exists(lin[0]) && lin[0].length >0)
					{
						//No, add it to the dictionary object
						d.Add(lin[0],lin[0]);
					}

				}
			}
			Countries = (new VBArray(d.Items())).toArray();
			removeAllOptions(selCountry);
			for (i in Countries)
			{
				selCountry.options[i] = new Option(Countries[i],Countries[i]);
			}

			setCity();
		}
		finally
		{
			fs = null;
		}
	}
	catch (e)
	{
		// Do nothing
		System.Sound.beep();
		alert(e);
	}
}


function setCity()
{
	var x = 1;

	try
	{
		removeAllOptions(selCity);

		//add a dummy <Select city...> entry to force the user to change the field
		selCity.options[0] = new Option(LANG.SelectCity,0);

		for (i=1; i<Cities.length; i++)
		{
			var lin = Cities[i].split("\t");
			if (lin[0] == selCountry.value)
			{
				selCity.options[x] = new Option(lin[1],i);
				x++;
			}
		}
		//Sidebar crashes if the selection box only has one option!
		if (x==1) selCity.options[x] = new Option(selCity.options[x-1].text, selCity.options[x-1].value);
		//if (bUpdate) setLocation();
	}
	catch(e)
	{
		System.Sound.beep();
		alert(e);
	}
}


function removeAllOptions(selectbox)
{
	var i;
	for(i=selectbox.options.length-1; i>=0; i--)
	{
		selectbox.remove(i);
	}
}


function useLocText()
{
	if (!gLocFileRead)
	{
		//set wait cursor
		//System.Gadget.document.body.style.cursor = "wait";
		readLocations();
		//clear wait cursor
		gLocFileRead = true;
		selCountry.disabled = "";
		//System.Gadget.document.body.style.cursor = "default";
	}
}


function setLocation()
{
	var i = selCity.value;
	//if on index 0 - "select city" then exit without change
	if (i == 0)  return;

	var lat = Latitude[i].split(".");
	var lon = Longitude[i].split(".");

	if (lat[0]>=0)
		lat_ns.selectedIndex = 0;
	else
		lat_ns.selectedIndex = 1;

	lat_deg.value = Math.abs(lat[0]);
	lat_min.value = Math.round(60*lat[1]/1000);

	if (lon[0]>=0)
		lon_we.selectedIndex = 0;
	else
		lon_we.selectedIndex = 1;

	lon_deg.value = Math.abs(lon[0]);
	lon_min.value = Math.round(60*lon[1]/1000);
}



function setHome()
{
	//store the current coords as the default home position
	SettingsManager.setValue("Home","lat_ns", lat_ns.selectedIndex);
	SettingsManager.setValue("Home","lat_deg", lat_deg.value);
	SettingsManager.setValue("Home","lat_min", lat_min.value);
	SettingsManager.setValue("Home","lon_we", lon_we.selectedIndex);
	SettingsManager.setValue("Home","lon_deg", lon_deg.value);
	SettingsManager.setValue("Home","lon_min", lon_min.value);
	SettingsManager.setValue("Home","country", selCountry.selectedIndex);
	SettingsManager.setValue("Home","city", selCity.selectedIndex);
	SettingsManager.saveFile();
	//rest the global flag
	gHomeSet = 0;
	//enable the GetHome button
	btnGetHome.disabled = "";
}


function getHome()
{
	//load the default home coords as the current location
	SettingsManager.loadFile();
	lat_ns.selectedIndex = SettingsManager.getValue("Home","lat_ns",lat_ns.selectedIndex);
	lat_deg.value = SettingsManager.getValue("Home","lat_deg",lat_deg.value);
	lat_min.value = SettingsManager.getValue("Home","lat_min",lat_min.value);
	lon_we.selectedIndex = SettingsManager.getValue("Home","lon_we",lon_we.selectedIndex);
	lon_deg.value = SettingsManager.getValue("Home","lon_deg",lon_deg.value);
	lon_min.value = SettingsManager.getValue("Home","lon_min",lon_min.value);
	selCountry.selectedIndex = SettingsManager.getValue("Home","country","170");
	setCity();
	selCity.selectedIndex = SettingsManager.getValue("Home","city","38");
}


function checkYear()
{
	//the routines only work reliably in the date range 1582 - 2500
	validateNumber(u_year.value, 1582, 2500, "Year out of range 1582-2500");
	//check the month in case we go from leap to non-leap year and 29th is selected.
	checkMonth();
}


function checkMonth()
{
	//set the max day based on current month selection
	var days, i;
	//get day count
	switch (u_month.value)
	{
		case "4":
		case "6":
		case "9":
		case "11":
			days = 30;
			break;
		case "2":
			if (leapyear(u_year.value))
				days = 29;
			else
				days = 28;
			break;
		default:
			days = 31;
	}

	if (u_day.options.length > days)
	{
		//too many days in selection box, remove some
		//first if the selected day is going to be removed, set the dayto max permitted this month
		if (u_day.value > days) u_day.value = days;
		for (i=u_day.options.length-1; i>=days; i--)
		{
			u_day.remove(i);
		}
	}
	else if (u_day.options.length < days)
	{
		//not enough days, add some to the selection box.
		for (i=u_day.options.length; i<days ; i++)
		{
			u_day.options[i] = new Option(i+1,i+1);
		}
	}
}


// Display the ReadMe.txt file
function readMe()
{
	//Use IE, to prevent changes being saved via Notepad
	System.Shell.execute("iexplore.exe",System.Gadget.path + "\\ReadMe.txt");
}

System.Gadget.onSettingsClosing = SettingsClosing;
