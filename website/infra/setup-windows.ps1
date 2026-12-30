param([switch]$InstallRuntime,[switch]$Elevated)
$ErrorActionPreference='Stop'
$taskRoot=Split-Path $PSScriptRoot -Parent
$state=Join-Path $taskRoot '.data/platform/setup'
New-Item -ItemType Directory -Force $state | Out-Null
$admin=([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if(-not $InstallRuntime){Write-Host "Administrator: $admin";wsl --status;Get-Command docker -ErrorAction SilentlyContinue;Get-PSDrive C | Select-Object Free;exit}
if(-not $admin){
  # User authorized runtime installation. Windows still requires its own UAC consent.
  $args=@('-NoProfile','-ExecutionPolicy','Bypass','-File',('"'+$PSCommandPath+'"'),'-InstallRuntime','-Elevated')
  Start-Process powershell.exe -Verb RunAs -WindowStyle Hidden -ArgumentList $args -Wait
  Write-Host "Setup state is in $state. No restart was performed."
  exit
}
Start-Transcript -Path (Join-Path $state 'runtime-install.log') -Append
try{
  wsl --install --no-distribution --no-launch
  $wslExit=$LASTEXITCODE
  if(-not(Get-Command docker -ErrorAction SilentlyContinue)){
    winget install --id Docker.DockerDesktop --exact --silent --accept-package-agreements --accept-source-agreements --disable-interactivity
    $dockerExit=$LASTEXITCODE
  }else{$dockerExit=0}
  @{wslExit=$wslExit;dockerExit=$dockerExit;restartMayBeRequired=$true;automaticRestart=$false;at=(Get-Date).ToString('o')} | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $state 'result.json')
}finally{Stop-Transcript}
