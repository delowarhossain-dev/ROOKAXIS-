param([switch]$Start)
$ErrorActionPreference='Stop'
$dockerBin=Join-Path $env:ProgramFiles 'Docker/Docker/resources/bin'
if((Test-Path -LiteralPath $dockerBin)-and -not(Get-Command docker -ErrorAction SilentlyContinue)){$env:PATH=$dockerBin+';'+$env:PATH}
$taskRoot=Split-Path $PSScriptRoot -Parent
$dataRoot=Join-Path $taskRoot '.data/platform'
New-Item -ItemType Directory -Force $dataRoot | Out-Null
$envFile=Join-Path $PSScriptRoot '.env'
if(-not(Test-Path -LiteralPath $envFile)){
  function New-Secret {
    $bytes=New-Object byte[] 32
    $rng=[System.Security.Cryptography.RandomNumberGenerator]::Create()
    try { $rng.GetBytes($bytes); return ([BitConverter]::ToString($bytes)).Replace('-','').ToLowerInvariant() }
    finally { $rng.Dispose() }
  }
  $lines=@("POSTGRES_PASSWORD=$(New-Secret)","BETTER_AUTH_SECRET=$(New-Secret)","AI_WORKER_SECRET=$(New-Secret)",'PUBLIC_ORIGIN=http://localhost:8080','PLATFORM_PORT=8080','BOOTSTRAP_ADMIN_EMAIL=')
  [IO.File]::WriteAllLines($envFile,$lines)
  Write-Host 'Generated local-only platform secrets in infra/.env.'
}
if(-not(Get-Command docker -ErrorAction SilentlyContinue)){Write-Host 'Docker Desktop is required. Run infra/setup-windows.ps1 -InstallRuntime. No restart is automatic.';exit 2}
docker info --format '{{.ServerVersion}}'
if($LASTEXITCODE -ne 0){throw 'Start Docker Desktop, wait for the engine, then run this script again.'}
docker compose --env-file $envFile -f (Join-Path $PSScriptRoot 'compose.yml') config --quiet
if($LASTEXITCODE -ne 0){throw 'Compose configuration is invalid.'}
if($Start){
  # Compile one image at a time so Rust, Next.js and PyTorch do not exhaust an 8 GB host.
  foreach($service in @('api','game','ai','web')){
    docker compose --env-file $envFile -f (Join-Path $PSScriptRoot 'compose.yml') build $service
    if($LASTEXITCODE -ne 0){throw "The $service image did not build."}
  }
  docker compose --env-file $envFile -f (Join-Path $PSScriptRoot 'compose.yml') up --no-build -d
  if($LASTEXITCODE -ne 0){throw 'The platform stack did not start.'}
  Write-Host 'Open http://localhost:8080/play/?mode=online ; local mail: http://localhost:8025'
}
