Function fncshutdown

   iRes = msgbox("Wollen sie wirklich den Computer herunterfahren?", vbQuestion or vbYesNo, "Herunterfahren?")
   
   If iRes = vbYes then 
      
	Set shell = CreateObject("wscript.shell")
	shell.run("%systemroot%\System32\shutdown.exe -s -t 5")
      
   End If   
	
End Function

Function alert

MsgBox "Timer ist abgelaufen",64,"Timer"  
	
End Function

Function dong

MsgBox "Timer ist abgelaufen",64,"Timer"  
	
End Function