' Runs the daily update check HIDDEN (no console window).
' Registered as the "ChartWiz Daily Update" Windows Scheduled Task.
Option Explicit
Dim fso, sh, root, q
Set fso = CreateObject("Scripting.FileSystemObject")
Set sh  = CreateObject("WScript.Shell")
root = fso.GetParentFolderName(WScript.ScriptFullName)
sh.CurrentDirectory = root
q = Chr(34)
' cmd /c "  "_daily-update.bat"  "   (window style 0 = hidden, wait = True)
sh.Run "cmd /c " & q & q & "_daily-update.bat" & q & q, 0, True
