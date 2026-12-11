@echo off
cd /d "%~dp0"
echo Starting Backrooms (OpenGL 3)...
start "" "BackroomsYellowCorp.exe" --rendering-driver opengl3
timeout /t 8 /nobreak >nul
tasklist /FI "IMAGENAME eq BackroomsYellowCorp.exe" | find /I "BackroomsYellowCorp.exe" >nul
if errorlevel 1 (
  echo OpenGL 3 did not start. Trying Direct3D 11 (ANGLE)...
  start "" "BackroomsYellowCorp.exe" --rendering-driver opengl3_angle
)
