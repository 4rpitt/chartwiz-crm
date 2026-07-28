' ============================================================
'  ChartWiz CRM — double-click this to open the app.
'  First run: sets everything up (shows a window).
'  After that: starts silently and opens the app window.
'
'  If the server cannot start, this now says so instead of doing
'  nothing. A hidden launch that fails silently looks exactly
'  like a dead double-click, which is impossible to diagnose.
' ============================================================
Option Explicit

Const PORT = 4000
Const WAIT_SECONDS = 25

Dim fso, sh, root, ready, lockFile, age, waited

Set fso = CreateObject("Scripting.FileSystemObject")
Set sh  = CreateObject("WScript.Shell")
root = fso.GetParentFolderName(WScript.ScriptFullName)
sh.CurrentDirectory = root

' --- Ignore rapid repeated clicks (prevents 3-4 windows opening at once) ---
' Abs() so a clock change or a stale lock file cannot block launching forever.
lockFile = root & "\.launch.lock"
If fso.FileExists(lockFile) Then
    age = Abs(DateDiff("s", fso.GetFile(lockFile).DateLastModified, Now))
    If age < 25 Then WScript.Quit
End If
On Error Resume Next
Dim ts
Set ts = fso.CreateTextFile(lockFile, True)
ts.WriteLine Now
ts.Close
On Error GoTo 0

' Already running (e.g. started at login) — just open the app window.
If ServerUp() Then
    sh.Run "http://localhost:" & PORT & "/", 1, False
    WScript.Quit
End If

ready = fso.FolderExists(root & "\node_modules") _
    And fso.FileExists(root & "\server\dist\server.js") _
    And fso.FileExists(root & "\client\dist\index.html")

If Not ready Then
    ' Never set up, or a build was interrupted — run setup visibly.
    sh.Run """" & root & "\setup.bat""", 1, True
    WScript.Quit
End If

' Start hidden; the server opens the browser itself.
sh.Run "cmd /c set NODE_ENV=production&& set OPEN_BROWSER=true&& node server\dist\server.js", 0, False

' Wait for it to actually answer, rather than assuming it started.
waited = 0
Do While waited < WAIT_SECONDS
    WScript.Sleep 500
    waited = waited + 0.5
    If ServerUp() Then WScript.Quit
Loop

ReportFailure

' ------------------------------------------------------------
' True when the server answers on its health endpoint.
Function ServerUp()
    Dim http
    ServerUp = False
    On Error Resume Next
    Set http = CreateObject("MSXML2.XMLHTTP")
    If Err.Number <> 0 Then
        Err.Clear
        Exit Function
    End If
    http.Open "GET", "http://localhost:" & PORT & "/health", False
    http.Send
    If Err.Number = 0 Then
        If http.Status = 200 Then ServerUp = True
    End If
    Err.Clear
    On Error GoTo 0
End Function

' Explains the failure and offers to run the repair tool.
Sub ReportFailure()
    Dim msg, answer
    msg = "ChartWiz could not start." & vbCrLf & vbCrLf & _
          "The app did not respond after " & WAIT_SECONDS & " seconds." & vbCrLf & vbCrLf & _
          "Your leads, students and payments are safe - this is a problem " & _
          "with the program files, not with your data." & vbCrLf & vbCrLf & _
          "Run 'Check and Repair' now?" & vbCrLf & _
          "It finds what is wrong, reinstalls the app, and shows the error."
    answer = MsgBox(msg, vbYesNo + vbExclamation, "ChartWiz CRM")
    If answer = vbYes Then
        sh.Run """" & root & "\Fix ChartWiz.bat""", 1, False
    End If
End Sub
