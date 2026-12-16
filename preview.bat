@echo off
start "" "C:\Program Files\Google\Chrome\Application\chrome.exe" --allow-file-access-from-files --user-data-dir="%TEMP%\chrome-preview" "%~dp0index.html"