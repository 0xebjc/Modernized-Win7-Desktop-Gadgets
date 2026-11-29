

var xmlDoc = new ActiveXObject("Microsoft.XMLDOM");


function newVerCheck()
{
	var vString = '';
	var xmlHttp = null;
	var url = "http://www.wilmslowastro.com/software/downloads/MoonPhaseII.xml";
	
	try
	{

		if (window.XMLHttpRequest)
		{
			xmlHttp = new XMLHttpRequest();
		}
		else if (window.ActiveXObject)
		{
			xmlHttp = new ActiveXObject("Microsoft.XMLHTTP");
		}

        xmlHttp.open("GET", url, false);
		// Create a timeout function to kill the request if it takes too long to respond.
		var requestTimer = setTimeout(function() {
				xmlHttp.abort();
				displayError("Update: No response from server within 10s");
				}, 10 * 1000);
		xmlHttp.send(null);
		// Got a response so stop the kill timer
		clearTimeout(requestTimer);
		// Check the response was good.
		if (xmlHttp.status != 200)
		{
			vString = "<br /><strong>Connection Problem</strong><br /><small>Unable to update because of an error "+xmlHttp.status+".<br />Double check your internet connection and try again.</small>";
		}
		else
		{
			var xmlObj = null;
			
			xmlDoc.async="false"; 
			xmlDoc.onreadystatechange = xmlVerify; 
			xmlDoc.load(xmlHttp.responseXML);
			xmlObj = xmlDoc.documentElement;

			var xFile = xmlDoc.getElementsByTagName("gadget")[0];
			var newVersion = xFile.getElementsByTagName("version")[0].text;
			var link = xFile.getElementsByTagName("link")[0].text;

			if ( newVersion > System.Gadget.version)
			{
				vString = "<strong>Gadget Is Out Of Date!</strong><br /><small>Current Version: " + System.Gadget.version + "</small><br /><br />";
				vString += "<strong><a href='"+link+"' onclick='System.Gadget.close()' ";
				vString += "title='Install The Latest Version (" + newVersion + ")'>Install The Latest Version (" + newVersion + ")</a></strong>";
			}
			else
			{
				vString = "<br /><strong>Don't Panic!</strong><br /><small>Your gadget is up to date :)</small>";
			}
		}
	}
	catch(err)
	{
		vString = "<br /><strong>Connection Problem</strong><br /><small>Unable to check for updates because of an error: "+err+"<br />Double check your internet connection and try again.</small>";
	}

	document.getElementById("aboutUpdate").innerHTML = vString;
}





function xmlVerify() 
{ 
 	if (xmlDoc.readyState != 4) 
		return false; 
}


// Display the Gadget web page
function displayWebpage(url)
{
	//Use default browser to display gallery page
	System.Shell.execute(url);
	//and close the gadget
	CloseGadget();
}
