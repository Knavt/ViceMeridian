Unicode true
RequestExecutionLevel user
!include "MUI2.nsh"
!include "FileFunc.nsh"
!include "LogicLib.nsh"
Name "ViceMeridian ${VM_VERSION}"
OutFile "ViceMeridian-${VM_VERSION}-Setup.exe"
InstallDir "$LOCALAPPDATA\Programs\ViceMeridian"
InstallDirRegKey HKCU "Software\ViceMeridian" "Path"
SetCompressor zlib
VIProductVersion "${VM_VERSION}.0"
VIAddVersionKey "ProductName" "ViceMeridian"
VIAddVersionKey "FileDescription" "ViceMeridian Setup"
VIAddVersionKey "FileVersion" "${VM_VERSION}"
VIAddVersionKey "CompanyName" "Knavt"
VIAddVersionKey "LegalCopyright" "ViceMeridian (c) Knavt"
!define ARP "Software\Microsoft\Windows\CurrentVersion\Uninstall\ViceMeridian"
!define MUI_ICON "meridian.ico"
!define MUI_UNICON "meridian.ico"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_COMPONENTS
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"
!insertmacro MUI_LANGUAGE "Russian"
!insertmacro MUI_LANGUAGE "SimpChinese"
!insertmacro MUI_LANGUAGE "Spanish"
Var testMode
Function .onInit
  ${GetParameters} $0
  ClearErrors
  ${GetOptions} $0 "/TEST" $1
  IfErrors +2
  StrCpy $testMode "yes"
  ReadRegStr $2 HKLM "SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}" "pv"
  StrCmp $2 "" userWeb
  StrCmp $2 "0.0.0.0" userWeb webReady
  userWeb:
  ReadRegStr $2 HKCU "Software\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}" "pv"
  StrCmp $2 "" missingWeb
  StrCmp $2 "0.0.0.0" missingWeb webReady
  missingWeb:
  MessageBox MB_YESNO|MB_ICONEXCLAMATION "Microsoft Edge WebView2 Runtime is required. Open the Microsoft download page?" /SD IDNO IDNO stopInstall
  ExecShell "open" "https://developer.microsoft.com/microsoft-edge/webview2/"
  stopInstall:
  SetErrorLevel 3
  Abort
  webReady:

FunctionEnd
Section "ViceMeridian" core
 SectionIn RO
 IfFileExists "$INSTDIR\portable.flag" blocked
 IfFileExists "$INSTDIR\vm-installed.flag" upgrade
 IfFileExists "$INSTDIR\*.*" blocked install
 blocked:
 MessageBox MB_ICONSTOP "Choose an empty directory or an existing ViceMeridian installation." /SD IDOK
 Abort
 upgrade:
 IfFileExists "$INSTDIR\ViceMeridian.exe" 0 install
 ClearErrors
 CopyFiles /SILENT "$INSTDIR\ViceMeridian.exe" "$INSTDIR\previous.exe"
 IfErrors failed
 install:
 SetOutPath "$INSTDIR"
 ClearErrors
 File "payload\ViceMeridian.exe"
 IfErrors failed
 !if /FileExists "payload\WebView2Loader.dll"
 File "payload\WebView2Loader.dll"
 !endif
 File "payload\NOTICE.txt"
 File "payload\vm-installed.flag"
 ; package.cjs stages only distribution files in a new directory.
 ; Traverse it once instead of scanning refs for each photo.
 SetOutPath "$INSTDIR\data"
 File /r "payload\data\*"
 ; Remove only the obsolete map files shipped by the previous installer.
 Delete "$INSTDIR\data\atlas\leonida-day.pmtiles"
 Delete "$INSTDIR\data\atlas\leonida-night.pmtiles"
 Delete "$INSTDIR\data\atlas\tiles.json"
 RMDir "$INSTDIR\data\atlas"
 SetOutPath "$INSTDIR"
 WriteUninstaller "$INSTDIR\Uninstall.exe"
 ${If} $testMode == "yes"
 FileOpen $1 "$INSTDIR\vm-test.flag" w
 FileClose $1
 ${Else}
 WriteRegStr HKCU "Software\ViceMeridian" "Path" "$INSTDIR"
 WriteRegStr HKCU "${ARP}" "DisplayName" "ViceMeridian"
 WriteRegStr HKCU "${ARP}" "DisplayVersion" "${VM_VERSION}"
 WriteRegStr HKCU "${ARP}" "DisplayIcon" "$INSTDIR\ViceMeridian.exe"
 WriteRegStr HKCU "${ARP}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
 CreateShortcut "$SMPROGRAMS\ViceMeridian.lnk" "$INSTDIR\ViceMeridian.exe"
 ${EndIf}
 Goto done
 failed:
 MessageBox MB_ICONSTOP "Close ViceMeridian and retry the upgrade." /SD IDOK
 Abort
 done:
SectionEnd
Section "VISE scripts (Tracker folder)"
 SetOutPath "$INSTDIR\Tracker"
 File "payload\Tracker\leonida_tracker.luau"
 File "payload\Tracker\leonida_stats.luau"
 File "payload\Tracker\vicemeridian_safes.luau"
SectionEnd
Section "Desktop shortcut"
 ${If} $testMode != "yes"
 SetOutPath "$INSTDIR"
 CreateShortcut "$DESKTOP\ViceMeridian.lnk" "$INSTDIR\ViceMeridian.exe"
 ${EndIf}
SectionEnd
Section "Uninstall"
 IfFileExists "$INSTDIR\vm-installed.flag" +2
 Abort
 IfFileExists "$INSTDIR\vm-test.flag" files
 ReadRegStr $0 HKCU "Software\ViceMeridian" "Path"
 StrCmp $0 "$INSTDIR" 0 files
 Delete "$DESKTOP\ViceMeridian.lnk"
 Delete "$SMPROGRAMS\ViceMeridian.lnk"
 DeleteRegKey HKCU "${ARP}"
 DeleteRegKey HKCU "Software\ViceMeridian"
 files:
 !include "remove.nsh"
 Delete "$INSTDIR\Tracker\leonida_tracker.luau"
 Delete "$INSTDIR\Tracker\leonida_stats.luau"
 Delete "$INSTDIR\Tracker\vicemeridian_safes.luau"
 RMDir "$INSTDIR\Tracker"
 Delete "$INSTDIR\previous.exe"
 Delete "$INSTDIR\ViceMeridian.exe"
 !if /FileExists "payload\WebView2Loader.dll"
 Delete "$INSTDIR\WebView2Loader.dll"
 !endif
 Delete "$INSTDIR\NOTICE.txt"
 Delete "$INSTDIR\vm-installed.flag"
 Delete "$INSTDIR\vm-test.flag"
 Delete "$INSTDIR\Uninstall.exe"
 RMDir "$INSTDIR"
SectionEnd
