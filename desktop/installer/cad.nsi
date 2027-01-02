; Instalator „CAD by Paker” – NSIS 3, kodowanie UTF-8
Unicode true
ManifestDPIAware true
!define APPNAME "CAD by Paker"
!define EXE "CAD by Paker.exe"
!ifndef VERSION
  !define VERSION "0.1.25"
!endif
!ifndef SRCDIR
  !define SRCDIR "dist\win-unpacked"
!endif
!define UNINSTKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\PakerCad"

!ifdef LEGACY ; 32 bity, Windows 7 i nowsze
OutFile "CAD-Windows7.exe"
InstallDir "$PROGRAMFILES32\CAD by Paker"
!else
OutFile "CAD-Setup-${VERSION}.exe"
InstallDir "$PROGRAMFILES64\CAD by Paker"
!endif
InstallDirRegKey HKLM "${UNINSTKEY}" "InstallLocation"
RequestExecutionLevel admin
SetCompressor /SOLID lzma
SetCompressorDictSize 64
VIProductVersion "${VERSION}.0"
VIAddVersionKey "ProductName" "${APPNAME}"
VIAddVersionKey "FileDescription" "Instalator ${APPNAME}"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "ProductVersion" "${VERSION}"
VIAddVersionKey "LegalCopyright" "Copyright © 2026 PakerSoft (pakersoft.com) – licencja GPL v3"
VIAddVersionKey "CompanyName" "Paker"

!include "MUI2.nsh"
!include "x64.nsh"
!include "FileFunc.nsh"
!include "LogicLib.nsh"
!ifdef LEGACY
  !include "WinVer.nsh"
!endif
!include "nsDialogs.nsh"
!include "skroty.nsh"

!define MUI_ICON "icon.ico"
!define MUI_UNICON "icon.ico"
!define MUI_WELCOMEFINISHPAGE_BITMAP "welcome.bmp"
!define MUI_UNWELCOMEFINISHPAGE_BITMAP "welcome.bmp"
!define MUI_HEADERIMAGE
!define MUI_HEADERIMAGE_RIGHT
!define MUI_HEADERIMAGE_BITMAP "header.bmp"
!define MUI_ABORTWARNING
!define MUI_LANGDLL_REGISTRY_ROOT "HKLM"
!define MUI_LANGDLL_REGISTRY_KEY "Software\Paker\CAD"
!define MUI_LANGDLL_REGISTRY_VALUENAME "InstallerLanguage"

!define MUI_WELCOMEPAGE_TITLE "$(T_WELCOME)"
!ifdef LEGACY
  !define MUI_WELCOMEPAGE_TEXT "$(T_WELCOME_TEXT)$\r$\n$\r$\n$(T_WIN7)"
!else
  !define MUI_WELCOMEPAGE_TEXT "$(T_WELCOME_TEXT)"
!endif

!define MUI_PAGE_CUSTOMFUNCTION_SHOW WelcomeAnimShow
!define MUI_PAGE_CUSTOMFUNCTION_LEAVE WelcomeAnimLeave
!insertmacro MUI_PAGE_WELCOME
Page custom LangPageShow LangPageLeave

; ───── animowany ekran powitalny (4 klatki, kolejność tam i z powrotem) ─────
Var AnimIdx
Var AnimImg
Function WelcomeAnimShow
  InitPluginsDir
  File "/oname=$PLUGINSDIR\wa1.bmp" "welcome-1.bmp"
  File "/oname=$PLUGINSDIR\wa2.bmp" "welcome-2.bmp"
  File "/oname=$PLUGINSDIR\wa3.bmp" "welcome-3.bmp"
  File "/oname=$PLUGINSDIR\wa4.bmp" "welcome-4.bmp"
  StrCpy $AnimIdx 0
  StrCpy $AnimImg ""
  ; Play only when Windows allows client-area animation.
  Push $0
  Push $1
  System::Call 'user32::SystemParametersInfoW(i 0x1042, i 0, *i .r0, i 0)i.r1'
  ${If} $1 != 0
  ${AndIf} $0 != 0
    ${NSD_CreateTimer} WelcomeAnimTick 200
  ${EndIf}
  Pop $1
  Pop $0
FunctionEnd
Function WelcomeAnimTick
  Push $0
  IntOp $AnimIdx $AnimIdx + 1
  ${If} $AnimIdx >= 6
    ${NSD_KillTimer} WelcomeAnimTick
    StrCpy $AnimIdx 0
  ${EndIf}
  ${If} $AnimIdx > 3
    IntOp $0 7 - $AnimIdx
  ${Else}
    IntOp $0 $AnimIdx + 1
  ${EndIf}
  ${If} $AnimImg != ""
    ${NSD_FreeImage} $AnimImg
  ${EndIf}
  ${NSD_SetStretchedImage} $mui.WelcomePage.Image "$PLUGINSDIR\wa$0.bmp" $AnimImg
  Pop $0
FunctionEnd
Function WelcomeAnimLeave
  ${NSD_KillTimer} WelcomeAnimTick
FunctionEnd

!insertmacro MUI_PAGE_LICENSE "license.txt"
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES

!define MUI_FINISHPAGE_TITLE "$(T_FINISH)"
!define MUI_FINISHPAGE_TEXT "$(T_FINISH_TEXT)"
!define MUI_FINISHPAGE_RUN ""
!define MUI_FINISHPAGE_RUN_TEXT "$(T_RUN)"
!define MUI_FINISHPAGE_RUN_FUNCTION RunAsUser
!define MUI_PAGE_CUSTOMFUNCTION_SHOW FinishImgShow
!insertmacro MUI_PAGE_FINISH

!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES

!define LP_FULL
!insertmacro MUI_LANGUAGE "English"
!insertmacro MUI_LANGUAGE "Polish"
!insertmacro MUI_LANGUAGE "German"
!insertmacro MUI_LANGUAGE "French"
!insertmacro MUI_LANGUAGE "Spanish"
!insertmacro MUI_LANGUAGE "Italian"
!insertmacro MUI_LANGUAGE "PortugueseBR"
!insertmacro MUI_LANGUAGE "Dutch"
!insertmacro MUI_LANGUAGE "Czech"
!insertmacro MUI_LANGUAGE "Slovak"
!insertmacro MUI_LANGUAGE "Ukrainian"
!insertmacro MUI_LANGUAGE "Russian"
!insertmacro MUI_LANGUAGE "Turkish"
!insertmacro MUI_LANGUAGE "SimpChinese"
!include "langpage.nsh"
!ifdef LEGACY
  !include "win7.nsh"
!endif
!insertmacro MUI_RESERVEFILE_LANGDLL

LangString APPTITLE ${LANG_POLISH} "CAD by Paker"
LangString T_WELCOME ${LANG_POLISH} "CAD by Paker"
LangString T_WELCOME_TEXT ${LANG_POLISH} "Przeglądarka rysunków 2D: DXF, Gerber, wiertła Excellon, HPGL/PLT i SVG. Przybliżanie, warstwy, pomiar odległości i zapis do PNG; kilka plików naraz jako nałożone warstwy (np. płytka PCB).$\r$\n$\r$\nPliki są czytane lokalnie i nigdzie nie są wysyłane."
LangString T_FINISH_TEXT ${LANG_POLISH} "CAD by Paker jest zainstalowany.$\r$\n$\r$\nPliki są czytane lokalnie i nigdzie nie są wysyłane."
LangString T_RUN ${LANG_POLISH} "Uruchom CAD by Paker"
LangString M_SHORTCUT ${LANG_POLISH} "otworzy każdy rysunek techniczny"
LangString APPTITLE ${LANG_ENGLISH} "CAD by Paker"
LangString T_WELCOME ${LANG_ENGLISH} "CAD by Paker"
LangString T_WELCOME_TEXT ${LANG_ENGLISH} "2D drawing viewer: DXF, Gerber, Excellon drill files, HPGL/PLT and SVG. Zoom, layers, distance measurement and PNG export; several files at once as stacked layers (e.g. a PCB).$\r$\n$\r$\nFiles are read locally and never sent anywhere."
LangString T_FINISH_TEXT ${LANG_ENGLISH} "CAD by Paker is installed.$\r$\n$\r$\nFiles are read locally and never sent anywhere."
LangString T_RUN ${LANG_ENGLISH} "Run CAD by Paker"
LangString M_SHORTCUT ${LANG_ENGLISH} "opens any technical drawing"
LangString APPTITLE ${LANG_GERMAN} "CAD by Paker"
LangString T_WELCOME ${LANG_GERMAN} "CAD by Paker"
LangString T_WELCOME_TEXT ${LANG_GERMAN} "Viewer für 2D-Zeichnungen: DXF, Gerber, Excellon-Bohrdateien, HPGL/PLT und SVG. Zoom, Ebenen, Abstandsmessung und PNG-Export; mehrere Dateien gleichzeitig als überlagerte Ebenen (z. B. eine Leiterplatte).$\r$\n$\r$\nDateien werden lokal gelesen und nirgendwohin gesendet."
LangString T_FINISH_TEXT ${LANG_GERMAN} "CAD by Paker wurde installiert.$\r$\n$\r$\nDateien werden lokal gelesen und nirgendwohin gesendet."
LangString T_RUN ${LANG_GERMAN} "CAD by Paker starten"
LangString M_SHORTCUT ${LANG_GERMAN} "öffnet jede technische Zeichnung"
LangString APPTITLE ${LANG_FRENCH} "CAD by Paker"
LangString T_WELCOME ${LANG_FRENCH} "CAD by Paker"
LangString T_WELCOME_TEXT ${LANG_FRENCH} "Visionneuse de dessins 2D : DXF, Gerber, fichiers de perçage Excellon, HPGL/PLT et SVG. Zoom, calques, mesure de distance et export PNG ; plusieurs fichiers à la fois en calques superposés (p. ex. un circuit imprimé).$\r$\n$\r$\nLes fichiers sont lus localement et jamais envoyés."
LangString T_FINISH_TEXT ${LANG_FRENCH} "CAD by Paker est installé.$\r$\n$\r$\nLes fichiers sont lus localement et jamais envoyés."
LangString T_RUN ${LANG_FRENCH} "Lancer CAD by Paker"
LangString M_SHORTCUT ${LANG_FRENCH} "ouvre tout dessin technique"
LangString APPTITLE ${LANG_SPANISH} "CAD by Paker"
LangString T_WELCOME ${LANG_SPANISH} "CAD by Paker"
LangString T_WELCOME_TEXT ${LANG_SPANISH} "Visor de dibujos 2D: DXF, Gerber, archivos de taladro Excellon, HPGL/PLT y SVG. Zoom, capas, medición de distancias y exportación a PNG; varios archivos a la vez como capas superpuestas (p. ej., una placa PCB).$\r$\n$\r$\nLos archivos se leen localmente y no se envían a ninguna parte."
LangString T_FINISH_TEXT ${LANG_SPANISH} "CAD by Paker está instalado.$\r$\n$\r$\nLos archivos se leen localmente y no se envían a ninguna parte."
LangString T_RUN ${LANG_SPANISH} "Ejecutar CAD by Paker"
LangString M_SHORTCUT ${LANG_SPANISH} "abre cualquier dibujo técnico"
LangString APPTITLE ${LANG_ITALIAN} "CAD by Paker"
LangString T_WELCOME ${LANG_ITALIAN} "CAD by Paker"
LangString T_WELCOME_TEXT ${LANG_ITALIAN} "Visualizzatore di disegni 2D: DXF, Gerber, file di foratura Excellon, HPGL/PLT e SVG. Zoom, livelli, misura delle distanze ed esportazione PNG; più file insieme come livelli sovrapposti (ad es. un PCB).$\r$\n$\r$\nI file vengono letti in locale e non vengono inviati altrove."
LangString T_FINISH_TEXT ${LANG_ITALIAN} "CAD by Paker è installato.$\r$\n$\r$\nI file vengono letti in locale e non vengono inviati altrove."
LangString T_RUN ${LANG_ITALIAN} "Avvia CAD by Paker"
LangString M_SHORTCUT ${LANG_ITALIAN} "apre qualsiasi disegno tecnico"
LangString APPTITLE ${LANG_PORTUGUESEBR} "CAD by Paker"
LangString T_WELCOME ${LANG_PORTUGUESEBR} "CAD by Paker"
LangString T_WELCOME_TEXT ${LANG_PORTUGUESEBR} "Visualizador de desenhos 2D: DXF, Gerber, ficheiros de furação Excellon, HPGL/PLT e SVG. Zoom, camadas, medição de distâncias e exportação para PNG; vários ficheiros em simultâneo como camadas sobrepostas (por exemplo, uma PCB).$\r$\n$\r$\nOs ficheiros são lidos localmente e nunca são enviados."
LangString T_FINISH_TEXT ${LANG_PORTUGUESEBR} "CAD by Paker foi instalado.$\r$\n$\r$\nOs ficheiros são lidos localmente e nunca são enviados."
LangString T_RUN ${LANG_PORTUGUESEBR} "Executar CAD by Paker"
LangString M_SHORTCUT ${LANG_PORTUGUESEBR} "abre qualquer desenho técnico"
LangString APPTITLE ${LANG_DUTCH} "CAD by Paker"
LangString T_WELCOME ${LANG_DUTCH} "CAD by Paker"
LangString T_WELCOME_TEXT ${LANG_DUTCH} "Viewer voor 2D-tekeningen: DXF, Gerber, Excellon-boorbestanden, HPGL/PLT en SVG. Zoomen, lagen, afstanden meten en PNG-export; meerdere bestanden tegelijk als over elkaar liggende lagen (bijv. een pcb).$\r$\n$\r$\nBestanden worden lokaal gelezen en nergens naartoe verstuurd."
LangString T_FINISH_TEXT ${LANG_DUTCH} "CAD by Paker is geïnstalleerd.$\r$\n$\r$\nBestanden worden lokaal gelezen en nergens naartoe verstuurd."
LangString T_RUN ${LANG_DUTCH} "CAD by Paker starten"
LangString M_SHORTCUT ${LANG_DUTCH} "opent elke technische tekening"
LangString APPTITLE ${LANG_CZECH} "CAD by Paker"
LangString T_WELCOME ${LANG_CZECH} "CAD by Paker"
LangString T_WELCOME_TEXT ${LANG_CZECH} "Prohlížeč 2D výkresů: DXF, Gerber, vrtací soubory Excellon, HPGL/PLT a SVG. Přibližování, vrstvy, měření vzdáleností a export do PNG; více souborů najednou jako překryté vrstvy (např. DPS).$\r$\n$\r$\nSoubory se čtou lokálně a nikam se neodesílají."
LangString T_FINISH_TEXT ${LANG_CZECH} "CAD by Paker je nainstalován.$\r$\n$\r$\nSoubory se čtou lokálně a nikam se neodesílají."
LangString T_RUN ${LANG_CZECH} "Spustit CAD by Paker"
LangString M_SHORTCUT ${LANG_CZECH} "otevře každý technický výkres"
LangString APPTITLE ${LANG_SLOVAK} "CAD by Paker"
LangString T_WELCOME ${LANG_SLOVAK} "CAD by Paker"
LangString T_WELCOME_TEXT ${LANG_SLOVAK} "Prehliadač 2D výkresov: DXF, Gerber, vŕtacie súbory Excellon, HPGL/PLT a SVG. Približovanie, vrstvy, meranie vzdialeností a export do PNG; viac súborov naraz ako prekryté vrstvy (napr. DPS).$\r$\n$\r$\nSúbory sa čítajú lokálne a nikam sa neodosielajú."
LangString T_FINISH_TEXT ${LANG_SLOVAK} "CAD by Paker je nainštalovaný.$\r$\n$\r$\nSúbory sa čítajú lokálne a nikam sa neodosielajú."
LangString T_RUN ${LANG_SLOVAK} "Spustiť CAD by Paker"
LangString M_SHORTCUT ${LANG_SLOVAK} "otvorí každý technický výkres"
LangString APPTITLE ${LANG_UKRAINIAN} "CAD by Paker"
LangString T_WELCOME ${LANG_UKRAINIAN} "CAD by Paker"
LangString T_WELCOME_TEXT ${LANG_UKRAINIAN} "Переглядач 2D-креслень: DXF, Gerber, файли свердління Excellon, HPGL/PLT і SVG. Масштабування, шари, вимірювання відстаней і експорт у PNG; кілька файлів одночасно як накладені шари (наприклад, плата).$\r$\n$\r$\nФайли читаються локально й нікуди не надсилаються."
LangString T_FINISH_TEXT ${LANG_UKRAINIAN} "CAD by Paker встановлено.$\r$\n$\r$\nФайли читаються локально й нікуди не надсилаються."
LangString T_RUN ${LANG_UKRAINIAN} "Запустити CAD by Paker"
LangString M_SHORTCUT ${LANG_UKRAINIAN} "відкриє будь-яке креслення"
LangString APPTITLE ${LANG_RUSSIAN} "CAD by Paker"
LangString T_WELCOME ${LANG_RUSSIAN} "CAD by Paker"
LangString T_WELCOME_TEXT ${LANG_RUSSIAN} "Просмотрщик 2D-чертежей: DXF, Gerber, файлы сверловки Excellon, HPGL/PLT и SVG. Масштабирование, слои, измерение расстояний и экспорт в PNG; несколько файлов сразу как наложенные слои (например, печатная плата).$\r$\n$\r$\nФайлы читаются локально и никуда не отправляются."
LangString T_FINISH_TEXT ${LANG_RUSSIAN} "CAD by Paker установлен.$\r$\n$\r$\nФайлы читаются локально и никуда не отправляются."
LangString T_RUN ${LANG_RUSSIAN} "Запустить CAD by Paker"
LangString M_SHORTCUT ${LANG_RUSSIAN} "откроет любой чертёж"
LangString APPTITLE ${LANG_TURKISH} "CAD by Paker"
LangString T_WELCOME ${LANG_TURKISH} "CAD by Paker"
LangString T_WELCOME_TEXT ${LANG_TURKISH} "2B çizim görüntüleyici: DXF, Gerber, Excellon delik dosyaları, HPGL/PLT ve SVG. Yakınlaştırma, katmanlar, mesafe ölçümü ve PNG dışa aktarma; birden çok dosya üst üste katmanlar olarak (ör. bir PCB).$\r$\n$\r$\nDosyalar yerel olarak okunur ve hiçbir yere gönderilmez."
LangString T_FINISH_TEXT ${LANG_TURKISH} "CAD by Paker yüklendi.$\r$\n$\r$\nDosyalar yerel olarak okunur ve hiçbir yere gönderilmez."
LangString T_RUN ${LANG_TURKISH} "CAD by Paker uygulamasını çalıştır"
LangString M_SHORTCUT ${LANG_TURKISH} "her teknik çizimi açar"
LangString APPTITLE ${LANG_SIMPCHINESE} "CAD by Paker"
LangString T_WELCOME ${LANG_SIMPCHINESE} "CAD by Paker"
LangString T_WELCOME_TEXT ${LANG_SIMPCHINESE} "二维图纸查看器：DXF、Gerber、Excellon 钻孔文件、HPGL/PLT 和 SVG。支持缩放、图层、距离测量和导出 PNG；可同时打开多个文件并叠加为图层（例如 PCB）。$\r$\n$\r$\n文件仅在本地读取，不会发送到任何地方。"
LangString T_FINISH_TEXT ${LANG_SIMPCHINESE} "CAD by Paker 已安装。$\r$\n$\r$\n文件仅在本地读取，不会发送到任何地方。"
LangString T_RUN ${LANG_SIMPCHINESE} "运行 CAD by Paker"
LangString M_SHORTCUT ${LANG_SIMPCHINESE} "打开任何技术图纸"
Name "$(APPTITLE)"
BrandingText "$(APPTITLE) ${VERSION}"
LangString T_FINISH ${LANG_POLISH} "Gotowe"
LangString T_FINISH ${LANG_ENGLISH} "Done"
LangString M_X64 ${LANG_POLISH} "Ten program wymaga 64-bitowego Windows 10 lub 11."
LangString M_X64 ${LANG_ENGLISH} "This program requires 64-bit Windows 10 or 11."

LangString T_FINISH ${LANG_GERMAN} "Fertig"
LangString M_X64 ${LANG_GERMAN} "Dieses Programm benötigt Windows 10 oder 11 (64 Bit)."
LangString T_FINISH ${LANG_FRENCH} "Terminé"
LangString M_X64 ${LANG_FRENCH} "Ce programme nécessite Windows 10 ou 11 en 64 bits."
LangString T_FINISH ${LANG_SPANISH} "Listo"
LangString M_X64 ${LANG_SPANISH} "Este programa requiere Windows 10 u 11 de 64 bits."
LangString T_FINISH ${LANG_ITALIAN} "Fine"
LangString M_X64 ${LANG_ITALIAN} "Questo programma richiede Windows 10 o 11 a 64 bit."
LangString T_FINISH ${LANG_PORTUGUESEBR} "Concluído"
LangString M_X64 ${LANG_PORTUGUESEBR} "Este programa requer Windows 10 ou 11 de 64 bits."
LangString T_FINISH ${LANG_DUTCH} "Klaar"
LangString M_X64 ${LANG_DUTCH} "Dit programma vereist 64-bits Windows 10 of 11."
LangString T_FINISH ${LANG_CZECH} "Hotovo"
LangString M_X64 ${LANG_CZECH} "Tento program vyžaduje 64bitový Windows 10 nebo 11."
LangString T_FINISH ${LANG_SLOVAK} "Hotovo"
LangString M_X64 ${LANG_SLOVAK} "Tento program vyžaduje 64-bitový Windows 10 alebo 11."
LangString T_FINISH ${LANG_UKRAINIAN} "Готово"
LangString M_X64 ${LANG_UKRAINIAN} "Для програми потрібна 64-бітна Windows 10 або 11."
LangString T_FINISH ${LANG_RUSSIAN} "Готово"
LangString M_X64 ${LANG_RUSSIAN} "Для программы нужна 64-разрядная Windows 10 или 11."
LangString T_FINISH ${LANG_TURKISH} "Bitti"
LangString M_X64 ${LANG_TURKISH} "Bu program 64 bit Windows 10 veya 11 gerektirir."
LangString T_FINISH ${LANG_SIMPCHINESE} "完成"
LangString M_X64 ${LANG_SIMPCHINESE} "本程序需要 64 位 Windows 10 或 11。"

; Uruchomienie programu na koncie użytkownika (bez uprawnień administratora) – przez Eksploratora.
Function RunAsUser
  Exec '"$WINDIR\explorer.exe" "$INSTDIR\${EXE}"'
FunctionEnd

Var FinImg
Function FinishImgShow
  InitPluginsDir
  File "/oname=$PLUGINSDIR\fin.bmp" "welcome.bmp"
  ${NSD_SetStretchedImage} $mui.FinishPage.Image "$PLUGINSDIR\fin.bmp" $FinImg
FunctionEnd

Section "Program" SecMain
  SectionIn RO
  SetShellVarContext all
  ; zamknij działającą wersję (aktualizacja)
  nsExec::Exec 'taskkill /im "${EXE}" /f'
  Sleep 400
  ; folder instalacji zawsze kończy się na „CAD by Paker” – odinstalowanie nie usunie cudzych plików
  ${GetFileName} "$INSTDIR" $0
  ${If} $0 != "CAD by Paker"
    StrCpy $INSTDIR "$INSTDIR\CAD by Paker"
  ${EndIf}
!ifdef LEGACY
  !insertmacro PakerInnaKopia "${UNINSTKEY}"
!endif
  SetOutPath "$INSTDIR"
  ; stary interfejs usuwany, by nie zostały nieużywane pliki po aktualizacji
  Delete "$INSTDIR\Uninstall CAD by Paker.exe"
  Delete "$DESKTOP\CAD by Paker.lnk"
  File /r /x "*.pdb" "${SRCDIR}\*.*"
  File "license.txt"
  WriteUninstaller "$INSTDIR\Odinstaluj.exe"

  WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\App Paths\${EXE}" "" "$INSTDIR\${EXE}"
  Delete "$SMPROGRAMS\CAD by Paker.lnk"
  Delete "$SMPROGRAMS\CAD by Paker.lnk"
  CreateShortCut "$SMPROGRAMS\$(APPTITLE).lnk" "$INSTDIR\${EXE}" "" "$INSTDIR\${EXE}" 0 SW_SHOWNORMAL "" "$(M_SHORTCUT)"

  WriteRegStr HKLM "${UNINSTKEY}" "DisplayName" "$(APPTITLE)"
  WriteRegStr HKLM "${UNINSTKEY}" "DisplayIcon" "$INSTDIR\${EXE},0"
  WriteRegStr HKLM "${UNINSTKEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKLM "${UNINSTKEY}" "Publisher" "pakersoft.com"
  WriteRegStr HKLM "${UNINSTKEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKLM "${UNINSTKEY}" "UninstallString" '"$INSTDIR\Odinstaluj.exe"'
  WriteRegStr HKLM "${UNINSTKEY}" "QuietUninstallString" '"$INSTDIR\Odinstaluj.exe" /S'
  WriteRegDWORD HKLM "${UNINSTKEY}" "NoModify" 1
  WriteRegDWORD HKLM "${UNINSTKEY}" "NoRepair" 1
  ${GetSize} "$INSTDIR" "/S=0K" $0 $1 $2
  WriteRegDWORD HKLM "${UNINSTKEY}" "EstimatedSize" "$0"

  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
SectionEnd

; po cichej aktualizacji z programu (/S /RUN) – uruchom nową wersję na koncie użytkownika
Function .onInstSuccess
  ${GetParameters} $R0
  ClearErrors
  ${GetOptions} $R0 "/RUN" $R1
  ${IfNot} ${Errors}
    Exec '"$WINDIR\explorer.exe" "$INSTDIR\${EXE}"'
  ${EndIf}
FunctionEnd

Function .onInit
  Call LangParse
!ifdef LEGACY
  ${IfNot} ${AtLeastWin7}
    MessageBox MB_ICONSTOP "$(M_WIN7)"
    Abort
  ${EndIf}
  ${If} ${RunningX64} ; ten sam wpis co wydanie 64-bitowe, żeby widział go Menedżer
    SetRegView 64
  ${EndIf}
!else
  ${IfNot} ${RunningX64}
    MessageBox MB_ICONSTOP "$(M_X64)"
    Abort
  ${EndIf}
  SetRegView 64
!endif
FunctionEnd

Function un.onInit
  !insertmacro MUI_UNGETLANGUAGE
  ${If} ${RunningX64}
    SetRegView 64
  ${EndIf}
FunctionEnd

Section "Uninstall"
  SetShellVarContext all
  nsExec::Exec 'taskkill /im "${EXE}" /f'
  Sleep 300
  DeleteRegKey HKLM "Software\Microsoft\Windows\CurrentVersion\App Paths\${EXE}"
  DeleteRegKey HKLM "Software\Paker\CAD"
  !insertmacro PakerUsunSkroty "$INSTDIR\${EXE}" all
  Delete "$SMPROGRAMS\CAD by Paker.lnk"
  Delete "$SMPROGRAMS\CAD by Paker.lnk"
  !include "uninstall-files.nsh"
  Delete "$INSTDIR\license.txt"
  Delete "$INSTDIR\Odinstaluj.exe"
  RMDir "$INSTDIR"
  DeleteRegKey HKLM "${UNINSTKEY}"
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
SectionEnd
