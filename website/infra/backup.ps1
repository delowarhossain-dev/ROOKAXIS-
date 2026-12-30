param([Parameter(Mandatory=$true)][string]$Destination)
$ErrorActionPreference='Stop'
$dockerBin=Join-Path $env:ProgramFiles 'Docker/Docker/resources/bin'
if((Test-Path -LiteralPath $dockerBin)-and -not(Get-Command docker -ErrorAction SilentlyContinue)){$env:PATH=$dockerBin+';'+$env:PATH}
$destinationPath=[IO.Path]::GetFullPath($Destination)
New-Item -ItemType Directory -Force $destinationPath | Out-Null
$compose=@('compose','--env-file',(Join-Path $PSScriptRoot '.env'),'-f',(Join-Path $PSScriptRoot 'compose.yml'))
$file=Join-Path $destinationPath ('rookaxis-'+(Get-Date -Format 'yyyyMMdd-HHmmss')+'.dump')
# Binary-safe archive transfer through a container path; never PowerShell's text redirection.
docker @compose exec -T postgres pg_dump -U rookaxis -d rookaxis -Fc -f /tmp/rookaxis-backup.dump
if($LASTEXITCODE -ne 0){throw 'Database backup failed.'}
docker @compose cp postgres:/tmp/rookaxis-backup.dump $file
if($LASTEXITCODE -ne 0){throw 'Backup copy failed.'}
$backupStream=[IO.File]::OpenRead($file)
$backupDigest=[Security.Cryptography.SHA256]::Create()
try{$backupHash=[BitConverter]::ToString($backupDigest.ComputeHash($backupStream)).Replace('-','').ToLowerInvariant()}
finally{$backupStream.Dispose();$backupDigest.Dispose()}
Write-Host "Backup: $file"
Write-Host "SHA256: $backupHash"
Write-Host 'Keep the private .env, model artifacts and this database backup in protected storage. Redis tickets are intentionally transient.'
