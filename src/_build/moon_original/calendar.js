// shamefully 'borrowed' from the Full Moon Gadget.
// Nice simple bit of code to display a calendar - couldn't find any better :)

function Calendar(pBackground)
{

	this.Background = pBackground;

	this.CellWidth = 28;
	this.CellHeight = 28;
	this.ImageWidth = 28;
	this.ImageHeight = 28;
	this.GridTop = 37;


	this.MakeCalendar = function(dispMonth, dispYear)
	{
		//clean up before we start
		this.Background.removeObjects();
		var blue = 0;	//used to track for 'blue' moons.

		//save the required month into a date object to work out the start DOW.
		var	displayDate = new Date(dispYear, dispMonth, 1);

		//Create an observer object to pass to the phase calculation
		//note the observer object uses months 1-12
		var cal_obs = new observatory(dispYear,dispMonth+1,1,12,0,0,0,0,0);

		//Add a header to the calendar
		this.Background.addTextObject(LANG.Months[dispMonth] + " " + dispYear, "Arial", 18, "White", 5, 4);

		//Work out what the start date is the first row/column.
		//Starting the week on a Monday means that we may have months with 6 rows if the first day is a Sunday...
		var	stepDate = new Date(dispYear, dispMonth, 1 - displayDate.getDay() + 1);

		//so horrible kludge to subtract a week if the calendar will start on the 2nd.
		if (stepDate.getDate() == 2) stepDate.setDate(stepDate.getDate()-7);

		//add day names to top of columns
		for (var iColumn = 0; iColumn < 7; ++iColumn)
		{
			if (iColumn<5)
				var colour = "White";
			else
				var colour = "Cyan"
			var	iLeft = iColumn * this.CellWidth + 6;
			var	oText = this.Background.addTextObject(LANG.Weekdays[(iColumn+1)%7], "Arial", 10, colour, iLeft + 4, this.GridTop - 10);
		}

		//Add the daily disks and their masks.
		for (var iRow = 0; iRow < 6; ++iRow)
		{
			var	vTop = iRow * this.CellHeight + 4 + this.GridTop;

			for (var iColumn = 0; iColumn < 7; ++iColumn)
			{
				if (stepDate.getMonth() == dispMonth)
				{
					var iLeft = iColumn * this.CellWidth + 6;

					//set the observer object to the current step date in month
					cal_obs.year = stepDate.getFullYear();
					cal_obs.month = stepDate.getMonth()+1;
					cal_obs.day = stepDate.getDate();

					//get the current phase
					var arrMoonPos = MoonPos(cal_obs);
					var imgName = arrMoonPos[5];

					//round image to nearest even number
					imgName = Math.round(imgName/6)*6;
					if (imgName > 180) imgName = 360-imgName;
					//For the Mask construct a 3 digit text number for filename
					imgName = "00" + imgName;
					imgName = "calendar/" + imgName.substring(imgName.length, imgName.length - 3) + ".png";

					var	oImage = this.Background.addImageObject(imgName, iLeft, vTop);
					if (arrMoonPos[5] > 180) oImage.rotation = 180;

					//check if a quarter phase is likely today
					if ((arrMoonPos[5] >= 350 || arrMoonPos[5] <= 10) ||
						(arrMoonPos[5] >= 260 && arrMoonPos[5] <= 280) ||
						(arrMoonPos[5] >= 170 && arrMoonPos[5] <= 190) ||
						(arrMoonPos[5] >= 80 && arrMoonPos[5] <= 100))
					{
						//we have a candidate day, test for Phase angle at anytime during the day.

						//get the phase angle at 00:00 and 00:00 the next day
						var tmp_obs = new Object;
						for (var i in cal_obs) tmp_obs[i] = cal_obs[i];
						tmp_obs.hours = 0;
						var arrMoonStart = MoonPos(tmp_obs);
						tmp_obs.day++;
						var arrMoonEnd = MoonPos(tmp_obs);

						//does a quarter fall today?
						var qrtr = this.checkPhase(arrMoonStart[5],arrMoonEnd[5]);

						if (qrtr > 0)
						{
							if (qrtr == 4 && blue == 1)
								var oQuarter = this.Background.addImageObject("calendar/blue.png", iLeft, vTop);
							else
								var oQuarter = this.Background.addImageObject("calendar/quarter.png", iLeft, vTop);

							if (qrtr == 4) blue++;
						}
					}

					var colour = "White";
					var oText = this.Background.addTextObject(stepDate.getDate(), "Arial", 9, colour, iLeft+14, vTop+8);
					//var oText = this.Background.addTextObject(Math.round(arrMoonPos[5]), "Arial", 9, colour, iLeft+14, vTop+8);
					oText.left = iLeft + 15 - Math.floor(oText.width/2);
					oText.addGlow("Black",1,70);

					//highlight todays date
					if (stepDate.getMonth() == this.nowDate.getMonth()
					    && stepDate.getDate() == this.nowDate.getDate()
					    && stepDate.getFullYear() == this.nowDate.getFullYear())
					{
						oText.color = "Red";
					}

				}

				//increment the date
				stepDate.setDate(stepDate.getDate()+1);

			}
		}
	};


	this.checkPhase = function(start, end)
	{
		if (start >= 90 && end <= 90 ) return 1;		//1st Q
		if (start >= 180 && end <= 180) return 2;	//new moon
		if (start >= 270 && end <=270) return 3;		//2nd Q
		if (start < 20 && end >= 340 ) return 4;		//full moon
		return 0;
	}

	this.NextMonth = function()
	{
		this.Date.setMonth(this.Date.getMonth()+1);
		this.MakeCalendar(this.Date.getMonth(), this.Date.getFullYear());
	}

	this.PreviousMonth = function()
	{
		this.Date.setMonth(this.Date.getMonth()-1);
		this.MakeCalendar(this.Date.getMonth(), this.Date.getFullYear());
	}

	// create a date object to keep track of calendar
	this.Date = new Date();
	// create another date object to keep current date (or user date) to highlight day in current month
	this.nowDate = new Date(this.Date);

	if (System.Gadget.document.parentWindow.PREF.Realtime == "1")
	{
		this.Date.setFullYear(System.Gadget.document.parentWindow.PREF.Year);
		this.Date.setMonth(System.Gadget.document.parentWindow.PREF.Month-1);
		this.Date.setDate(System.Gadget.document.parentWindow.PREF.Day);
		this.nowDate = new Date(this.Date);
	}

	this.MakeCalendar(this.Date.getMonth(), this.Date.getFullYear());


}

function calendar_Initialize()
{
	gCalendar = new Calendar(CalendarBackground);
}
