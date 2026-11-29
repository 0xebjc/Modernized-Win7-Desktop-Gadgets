//overide the in-built alert() function

function alert(msg)
{
	System.Debug.outputString(msg);
	vbs_alert(msg);
}