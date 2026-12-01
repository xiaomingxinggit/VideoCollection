!include "common.nsh"
!include "extractAppPackage.nsh"

WindowIcon Off
AutoCloseWindow True
RequestExecutionLevel user
SilentInstall silent

Function .onInit
  !insertmacro check64BitAndSetRegView
FunctionEnd

Section
  ClearErrors
  InitPluginsDir
  IfErrors temporary_directory_failed
  StrCmp $PLUGINSDIR "" temporary_directory_failed temporary_directory_ready

  temporary_directory_failed:
    MessageBox MB_OK|MB_ICONSTOP "无法创建临时运行目录。请检查临时目录权限后重试。"
    SetErrorLevel 1
    Quit

  temporary_directory_ready:
  StrCpy $INSTDIR "$PLUGINSDIR\app"
  ClearErrors
  SetOutPath "$INSTDIR"
  IfErrors extraction_failed
  SetErrorLevel 1
  !insertmacro extractEmbeddedAppPackage
  IfFileExists "$INSTDIR\${APP_EXECUTABLE_FILENAME}" 0 extraction_failed
  IfFileExists "$INSTDIR\resources\app.asar" extraction_complete extraction_failed

  extraction_failed:
    MessageBox MB_OK|MB_ICONSTOP "程序解包不完整。请检查临时目录的可用空间后重试。"
    SetErrorLevel 1
    Goto cleanup

  extraction_complete:

  ; Preserve inherited permissions and grant the sandbox read access only to this launch's files.
  nsExec::ExecToStack '"$SYSDIR\icacls.exe" "$INSTDIR" /grant "*S-1-15-2-1:(OI)(CI)(RX)" /T /Q'
  Pop $0
  Pop $1
  ${If} $0 != 0
    MessageBox MB_OK|MB_ICONSTOP "无法准备程序运行目录。请检查临时目录权限后重试。"
    SetErrorLevel 1
    Goto cleanup
  ${EndIf}

  System::Call 'Kernel32::SetEnvironmentVariable(t, t)i ("PORTABLE_EXECUTABLE_DIR", "$EXEDIR").r0'
  System::Call 'Kernel32::SetEnvironmentVariable(t, t)i ("PORTABLE_EXECUTABLE_FILE", "$EXEPATH").r0'
  ${StdUtils.GetAllParameters} $R0 0
  ClearErrors
  ExecWait '"$INSTDIR\${APP_EXECUTABLE_FILENAME}" $R0' $0
  ${If} ${Errors}
    MessageBox MB_OK|MB_ICONSTOP "无法启动视频条数计算。请重新下载完整的 EXE 后重试。"
    SetErrorLevel 1
  ${Else}
    SetErrorLevel $0
  ${EndIf}

  cleanup:
    SetOutPath "$EXEDIR"
    RMDir /r "$INSTDIR"
SectionEnd
