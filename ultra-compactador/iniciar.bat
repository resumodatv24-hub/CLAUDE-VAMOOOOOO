@echo off
title Ultra Compactador
cd /d "%~dp0"
java -Xmx2g -Dfile.encoding=UTF-8 Compactador.java
if %errorlevel%==1 (
  echo.
  echo Nao abriu. Instale o Java 17 ou mais novo, versao JDK: https://adoptium.net/
)
pause
