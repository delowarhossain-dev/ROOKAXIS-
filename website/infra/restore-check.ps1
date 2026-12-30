param([Parameter(Mandatory=$true)][string]$Backup)
$ErrorActionPreference='Stop'
$dockerBin=Join-Path $env:ProgramFiles 'Docker/Docker/resources/bin'
if((Test-Path -LiteralPath $dockerBin)-and -not(Get-Command docker -ErrorAction SilentlyContinue)){$env:PATH=$dockerBin+';'+$env:PATH}
$file=(Resolve-Path -LiteralPath $Backup).Path
$compose=@('compose','--env-file',(Join-Path $PSScriptRoot '.env'),'-f',(Join-Path $PSScriptRoot 'compose.yml'))
# Verify in a new isolated database. The live database is never overwritten.
$db='restorecheck_'+(Get-Date -Format 'yyyyMMddHHmmss')
docker @compose cp $file postgres:/tmp/rookaxis-restore.dump
if($LASTEXITCODE -ne 0){throw 'Could not copy the backup into the database container.'}
docker @compose exec -T postgres createdb -U rookaxis $db
if($LASTEXITCODE -ne 0){throw 'Could not create restore-check database.'}
docker @compose exec -T postgres pg_restore -U rookaxis -d $db --exit-on-error /tmp/rookaxis-restore.dump
if($LASTEXITCODE -ne 0){throw "Restore validation failed. Inspect isolated database $db."}
docker @compose exec -T postgres psql -U rookaxis -d $db -c 'SELECT count(*) AS games FROM live_games; SELECT count(*) AS events FROM game_events; SELECT count(*) AS rating_results FROM rating_results;'
if($LASTEXITCODE -ne 0){throw 'Restored database checks failed.'}
Write-Host "Restored and checked isolated database $db. Live data was not changed."
