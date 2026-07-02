' ============================================================
'  ChartWiz CRM — double-click this to open the app.
'  First run: sets everything up (shows a window).
'  After that: starts silently and opens the app window.
' ============================================================
Option Explicit
Dim fso, sh, root, ready
Set fso = CreateObject("Scripting.FileSystemObject")
Set sh  = CreateObject("WScript.Shell")
root = fso.GetParentFolderName(WScript.ScriptFullName)
sh.CurrentDirectory = root

ready = fso.FolderExists(root & "\node_modules") _
    And fso.FileExists(root & "\server\dist\server.js") _
    And fso.FileExists(root & "\client\dist\index.html")

If ready Then
    ' Already set up — run hidden; the server opens the app window itself.
    sh.Run "cmd /c set NODE_ENV=production&& set OPEN_BROWSER=true&& node server\dist\server.js", 0, False
Else
    ' First run — show the setup window and wait for it to finish.
    sh.Run """" & root & "\setup.bat""", 1, True
End If
