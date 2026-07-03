' Starts the ChartWiz engine HIDDEN at Windows login, WITHOUT opening a window,
' so that clicking the ChartWiz icon later opens the app instantly.
Option Explicit
Dim fso, sh, root
Set fso = CreateObject("Scripting.FileSystemObject")
Set sh  = CreateObject("WScript.Shell")
root = fso.GetParentFolderName(WScript.ScriptFullName)
sh.CurrentDirectory = root
If fso.FileExists(root & "\server\dist\server.js") Then
    sh.Run "cmd /c set NODE_ENV=production&& set OPEN_BROWSER=false&& node server\dist\server.js", 0, False
End If
