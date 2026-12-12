!include "common.nsh"

; Validate the embedded archive with SHA-512 when extracting. A cache hit
; runs the published copy without reading the entire unused archive again.
CRCCheck off
WindowIcon Off
AutoCloseWindow True
RequestExecutionLevel user
SilentInstall silent

Var runtimeRoot
Var runtimeCache
Var temporaryApp

Function .onInit
  SetShellVarContext current
  !insertmacro check64BitAndSetRegView
FunctionEnd

Function checkRuntime
  ClearErrors
  IfFileExists "$INSTDIR\${APP_EXECUTABLE_FILENAME}" 0 incomplete
  IfFileExists "$INSTDIR\resources\app.asar" 0 incomplete
  IfFileExists "$INSTDIR\resources.pak" 0 incomplete
  IfFileExists "$INSTDIR\icudtl.dat" 0 incomplete
  IfFileExists "$INSTDIR\locales\en-US.pak" 0 incomplete
  Return
  incomplete:
    SetErrors
FunctionEnd

Section
  ; An elevated launch must not execute files written by a non-elevated launch.
  System::Call 'shell32::IsUserAnAdmin() i .r0'
  StrCmp $0 "0" 0 extract
  StrCmp $LOCALAPPDATA "" extract
  ; Each embedded payload gets its own directory, including rebuilds of a version.
  StrCpy $runtimeRoot "$LOCALAPPDATA\VideoCollection\runtime"
  StrCpy $0 "${APP_64_HASH}" 32
  StrCpy $runtimeCache "$runtimeRoot\${VERSION}-$0"
  StrCpy $INSTDIR "$runtimeCache"
  Call checkRuntime
  IfErrors 0 launch

  extract:
  ClearErrors
  InitPluginsDir
  IfErrors temporary_directory_failed
  StrCmp $PLUGINSDIR "" temporary_directory_failed temporary_directory_ready

  temporary_directory_failed:
    MessageBox MB_OK|MB_ICONSTOP "无法创建临时运行目录。请检查临时目录权限后重试。"
    SetErrorLevel 1
    Quit

  temporary_directory_ready:
  StrCpy $temporaryApp "$PLUGINSDIR\app"
  StrCpy $INSTDIR "$temporaryApp"
  ClearErrors
  SetOutPath "$INSTDIR"
  IfErrors extraction_failed
  !ifdef COMPRESS
    SetCompress off
  !endif
  File /oname=$PLUGINSDIR\app.${COMPRESSION_METHOD} "${APP_64}"
  !ifdef COMPRESS
    SetCompress "${COMPRESS}"
  !endif
  IfErrors extraction_failed
  ${StdUtils.HashFile} $0 "SHA2-512" "$PLUGINSDIR\app.${COMPRESSION_METHOD}"
  StrCmp $0 "${APP_64_HASH}" 0 checksum_failed
  !ifdef ZIP_COMPRESSION
    nsisunz::Unzip "$PLUGINSDIR\app.zip" "$INSTDIR"
    Pop $0
    StrCmp $0 "success" 0 extraction_failed
  !else
    Nsis7z::Extract "$PLUGINSDIR\app.7z"
    IfErrors extraction_failed
  !endif
  Call checkRuntime
  IfErrors extraction_failed extraction_complete

  checksum_failed:
    MessageBox MB_OK|MB_ICONSTOP "程序包校验失败。请重新获取完整的 EXE 后重试。"
    SetErrorLevel 1
    Goto cleanup

  extraction_failed:
    MessageBox MB_OK|MB_ICONSTOP "程序解包不完整。请检查临时目录的可用空间后重试。"
    SetErrorLevel 1
    Goto cleanup

  extraction_complete:

  ; Preserve inherited permissions and grant the sandbox read access only to the runtime files.
  nsExec::ExecToStack '"$SYSDIR\icacls.exe" "$INSTDIR" /grant "*S-1-15-2-1:(OI)(CI)(RX)" /T /Q'
  Pop $0
  Pop $1
  ${If} $0 != 0
    MessageBox MB_OK|MB_ICONSTOP "无法准备程序运行目录。请检查临时目录权限后重试。"
    SetErrorLevel 1
    Goto cleanup
  ${EndIf}

  ; A rename publishes the complete runtime at once. If a concurrent launch
  ; published it first, use that copy. If caching fails, run from the temp copy.
  StrCmp $runtimeRoot "" launch
  SetOutPath "$EXEDIR"
  ClearErrors
  CreateDirectory "$runtimeRoot"
  IfErrors launch
  Rename "$temporaryApp" "$runtimeCache"
  StrCpy $INSTDIR "$runtimeCache"
  Call checkRuntime
  IfErrors 0 launch
  StrCpy $INSTDIR "$temporaryApp"

  launch:
  SetOutPath "$INSTDIR"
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
    StrCmp $temporaryApp "" +2
    RMDir /r "$temporaryApp"
SectionEnd
