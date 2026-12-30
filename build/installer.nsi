; Madar NSIS installer — compiled directly with makensis (no Wine needed).
; Defines passed by scripts/build-windows.mjs:
;   APP_VERSION, APP_DIR (win-unpacked), OUT_FILE, ICON_FILE
Unicode True
RequestExecutionLevel user
SetCompressor lzma
BrandingText "Madar — School Management System"

!include "MUI2.nsh"
!include "LogicLib.nsh"

Name "Madar"
OutFile "${OUT_FILE}"
InstallDir "$LOCALAPPDATA\Programs\Madar"
InstallDirRegKey HKCU "Software\Madar" "InstallDir"
VIProductVersion "${APP_VERSION}.0"
VIAddVersionKey /LANG=1033 "ProductName" "Madar"
VIAddVersionKey /LANG=1033 "FileDescription" "Madar — School Management System Setup"
VIAddVersionKey /LANG=1033 "CompanyName" "Helal Meftah"
VIAddVersionKey /LANG=1033 "LegalCopyright" "Copyright (c) 2026 Helal Meftah"
VIAddVersionKey /LANG=1033 "FileVersion" "${APP_VERSION}.0"
VIAddVersionKey /LANG=1033 "ProductVersion" "${APP_VERSION}.0"

!define MUI_ICON "${ICON_FILE}"
!define MUI_UNICON "${ICON_FILE}"
!define MUI_ABORTWARNING
!define MUI_FINISHPAGE_RUN "$INSTDIR\Madar.exe"
!define MUI_FINISHPAGE_RUN_TEXT "تشغيل مدار الآن / Launch Madar now"

!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Arabic"
!insertmacro MUI_LANGUAGE "English"

Function .onInit
  ; Close a running Madar instance before overwriting files (update install).
  nsExec::ExecToStack 'taskkill /IM Madar.exe /F'
  Pop $0
  Pop $1
FunctionEnd

Section "Madar" SecMain
  SetOutPath "$INSTDIR"
  File /r "${APP_DIR}\*.*"
  WriteUninstaller "$INSTDIR\Uninstall Madar.exe"
  CreateShortcut "$DESKTOP\مدار.lnk" "$INSTDIR\Madar.exe" "" "$INSTDIR\Madar.exe" 0
  CreateDirectory "$SMPROGRAMS\Madar"
  CreateShortcut "$SMPROGRAMS\Madar\مدار.lnk" "$INSTDIR\Madar.exe" "" "$INSTDIR\Madar.exe" 0
  CreateShortcut "$SMPROGRAMS\Madar\Uninstall Madar.lnk" "$INSTDIR\Uninstall Madar.exe"
  WriteRegStr HKCU "Software\Madar" "InstallDir" "$INSTDIR"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Madar" "DisplayName" "Madar — نظام الإدارة المدرسية"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Madar" "DisplayVersion" "${APP_VERSION}"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Madar" "Publisher" "Helal Meftah"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Madar" "DisplayIcon" "$INSTDIR\Madar.exe"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Madar" "UninstallString" '"$INSTDIR\Uninstall Madar.exe"'
  WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Madar" "NoModify" 1
  WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Madar" "NoRepair" 1
SectionEnd

Section "Uninstall"
  nsExec::ExecToStack 'taskkill /IM Madar.exe /F'
  Pop $0
  Pop $1
  Delete "$DESKTOP\مدار.lnk"
  RMDir /r "$SMPROGRAMS\Madar"
  RMDir /r "$INSTDIR"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Madar"
  DeleteRegKey HKCU "Software\Madar"
  ; User data is intentionally preserved: %APPDATA%\Madar (database + backups)
  ; survives uninstall and is reused on reinstall.
SectionEnd
