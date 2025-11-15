!macro customHeader
    RequestExecutionLevel admin
!macroend
Function .OnInstSuccess
  ExecWait "netsh http add urlacl url=http://+:13258/ user=Everyone"
  ExecWait "netsh http add urlacl url=http://+:13259/ user=Everyone"
  ExecWait "REG ADD HKEY_LOCAL_MACHINE\Software\Microsoft\Windows\CurrentVersion\Run /v CredFlowDBService /d $INSTDIR\resources\extras\busyDBService.exe /t REG_SZ"
  ExecWait "resources/extras/AccessDatabaseEngine.exe"
FunctionEnd