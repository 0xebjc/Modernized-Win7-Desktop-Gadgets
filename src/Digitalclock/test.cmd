cd /D %~d0%~p0

del liste.txt
copy NUL liste.txt

dir languages /-b > liste.txt
set versuche=0

for /f %%i in (liste.txt) do (
set /a versuche+=1
)

echo off

del liste.js
copy NUL liste.js

for /f "delims=" %%i in (liste.txt) do set tempvar=%%i &call :sub
echo sprache = new Array();>>liste.js
echo Sprachen='%versuche%';>>liste.js
echo sprache[0]='%var1%';>> liste.js
echo sprache[1]='%var2%';>> liste.js
echo sprache[2]='%var3%';>> liste.js
echo sprache[3]='%var4%';>> liste.js
echo sprache[4]='%var5%';>> liste.js
echo sprache[5]='%var6%';>> liste.js
echo sprache[6]='%var7%';>> liste.js
echo sprache[7]='%var8%';>> liste.js
echo sprache[8]='%var9%';>> liste.js
echo sprache[9]='%var10%';>> liste.js

goto :eof

:sub
set /a n+=1
set var%n%=%tempvar%
goto :eof

pause