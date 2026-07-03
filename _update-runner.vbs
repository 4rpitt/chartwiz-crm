' Runs the ChartWiz updater HIDDEN (no console window), logging to update-log.txt.
' Launched by the in-app "Update Now" button so updates feel like a normal app.
Option Explicit
Dim fso, sh, root, q
Set fso = CreateObject("Scripting.FileSystemObject")
Set sh  = CreateObject("WScript.Shell")
root = fso.GetParentFolderName(WScript.ScriptFullName)
sh.CurrentDirectory = root
q = Chr(34)
' cmd /c "  "Update ChartWiz CRM.bat" silent > "update-log.txt" 2>&1  "
sh.Run "cmd /c " & q & q & "Update ChartWiz CRM.bat" & q & " silent > " & q & "update-log.txt" & q & " 2>&1" & q, 0, False
