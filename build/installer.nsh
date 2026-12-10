; O Nyx.exe é o electron.exe original (para o antivírus reconhecer o arquivo), então o ícone dele é o do Electron.
; Os atalhos do Nyx são refeitos apontando para o ícone do Nyx, com a mesma identidade do app (AUMID) na barra de tarefas.
!macro customInstall
  ${if} ${FileExists} "$newStartMenuLink"
    CreateShortCut "$newStartMenuLink" "$appExe" "" "$INSTDIR\resources\nyx.ico" 0 "" "" "${APP_DESCRIPTION}"
    WinShell::SetLnkAUMI "$newStartMenuLink" "Gustav4k.Nyx"
  ${endif}
  ${if} ${FileExists} "$newDesktopLink"
    CreateShortCut "$newDesktopLink" "$appExe" "" "$INSTDIR\resources\nyx.ico" 0 "" "" "${APP_DESCRIPTION}"
    WinShell::SetLnkAUMI "$newDesktopLink" "Gustav4k.Nyx"
  ${endif}
!macroend
