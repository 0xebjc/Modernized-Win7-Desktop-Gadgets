

function Data(pBackground)
{
	var gPageNo = 1; //keeps track of the current page
	
	this.Background = pBackground;

	this.NextPage = function()
	{
		switch (gPageNo)
		{
			case 1:
				textArea.innerHTML = System.Gadget.document.parentWindow.g_strTextPage2;
				PrevPageButton.style.display = "inline";
				NextPageButton.style.display = "none";
				//PrevPageButton.onmouseover = "this.src='graphics/ButtonLeftPressed.png'";
				//NextPageButton.onmouseover = "this.src='graphics/ButtonRightPressed.png'";
				gPageNo = 2;
				break;
//ready for page 3
/*			case 2:
				textArea.innerHTML = System.Gadget.document.parentWindow.g_strTextPage3;
				PrevPageButton.style.display = "inline";
				NextPageButton.style.display = "none";
				//PrevPageButton.onmouseover = "this.src='graphics/ButtonLeftPressed.png'";
				//NextPageButton.onmouseover = "";
				gPageNo = 3;
				break;
*/		}
	}

	this.PreviousPage = function()
	{
		switch (gPageNo)
		{
			case 2:
				textArea.innerHTML = System.Gadget.document.parentWindow.g_strTextPage1;
				PrevPageButton.style.display = "none";
				NextPageButton.style.display = "inline";
				//PrevPageButton.onmouseover = "";
				//NextPageButton.onmouseover = "this.src='graphics/ButtonRightPressed.png'";
				gPageNo = 1;
				break;
//ready for page 3
/*			case 3:
				textArea.innerHTML = System.Gadget.document.parentWindow.g_strTextPage2;
				PrevPageButton.style.display = "inline";
				NextPageButton.style.display = "inline";
				//PrevPageButton.onmouseover = "this.src='graphics/ButtonLeftPressed.png'";
				//NextPageButton.onmouseover = "this.src='graphics/ButtonRightPressed.png'";
				gPageNo = 2;
				break;
*/		}
	}

	this.ShowCalendar = function()
	{
		System.Gadget.Flyout.file = "Calendar.html";
	}

}

function MoonData_Init()
{
	gMoonData = new Data(MoonData);
	PrevPageButton.style.display = "none";
	//PrevPageButton.onmouseover = "";
	textArea.innerHTML = System.Gadget.document.parentWindow.g_strTextPage1;
}

