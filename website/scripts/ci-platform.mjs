// Runs only in disposable GitHub-hosted Linux CI. Never publish its private files.
import assert from 'node:assert/strict';
import {randomBytes,createHash} from 'node:crypto';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';

if(process.env.GITHUB_ACTIONS!=='true')throw Error('Use infra/setup.ps1 locally; this helper requires an ephemeral GitHub Actions runner.');
const compose=['compose','--env-file','infra/.env','-f','infra/compose.yml'];
function docker(args,{capture=false}={}){
  const result=spawnSync('docker',[...compose,...args],{encoding:'utf8',stdio:capture?'pipe':'inherit',timeout:180000});
  if(result.error)throw result.error;
  if(result.status!==0)throw Error(`Docker rehearsal command failed: ${args[0]}`);
  return result.stdout?.trim();
}
const action=process.argv[2];
if(action==='init'){
  const secret=()=>randomBytes(32).toString('hex');
  await writeFile('infra/.env',`POSTGRES_PASSWORD=${secret()}\nBETTER_AUTH_SECRET=${secret()}\nAI_WORKER_SECRET=${secret()}\nPUBLIC_ORIGIN=http://localhost:8080\n`,{mode:0o600,flag:'wx'});
  await mkdir('.data/chessmind-v2',{recursive:true});
  // Create the parent as the runner before Docker creates its root-owned bind mounts.
  // The private backup copy must remain writable without changing database ownership.
  await mkdir('.data/platform',{recursive:true,mode:0o700});
  await mkdir('output/platform',{recursive:true});
  docker(['config','--quiet']);
  console.log('Ephemeral runner secrets created; values are never published.');
}else if(action==='wait'){
  const deadline=Date.now()+180000;
  let ready=false;
  while(Date.now()<deadline){
    try{
      const response=await fetch('http://localhost:8080/api/v1/health',{signal:AbortSignal.timeout(3000)});
      ready=response.ok&&(await response.json()).ok===true;
      if(ready)break;
    }catch{}
    await new Promise(resolve=>setTimeout(resolve,1000));
  }
  assert.ok(ready,'Platform health did not become ready within three minutes');
}else if(action==='restore'){
  // Restore into a new DB inside the disposable runner, never over the serving DB.
  docker(['exec','-T','postgres','pg_dump','-U','rookaxis','-d','rookaxis','-Fc','-f','/tmp/ci-backup.dump']);
  docker(['cp','postgres:/tmp/ci-backup.dump','.data/platform/ci-backup.dump']);
  docker(['exec','-T','postgres','createdb','-U','rookaxis','ci_restore']);
  docker(['exec','-T','postgres','pg_restore','-U','rookaxis','-d','ci_restore','--exit-on-error','/tmp/ci-backup.dump']);
  const sql='SELECT count(*) FROM "user"; SELECT count(*) FROM live_games; SELECT count(*) FROM game_events; SELECT count(*) FROM rating_results;';
  const counts=db=>docker(['exec','-T','postgres','psql','-U','rookaxis','-d',db,'-At','-c',sql],{capture:true}).split(/\r?\n/).map(Number);
  const original=counts('rookaxis'),restored=counts('ci_restore');
  assert.deepEqual(restored,original,'Restored account/game/event/rating counts differ');
  assert.ok(restored.length===4&&restored.every(n=>n>0),'Rehearsal data must be present in restored tables');
  const sha256=createHash('sha256').update(await readFile('.data/platform/ci-backup.dump')).digest('hex');
  await writeFile('output/platform/restore.json',JSON.stringify({completedAt:new Date().toISOString(),sha256,tables:['user','live_games','game_events','rating_results'],original,restored},null,2));
  console.log('Backup restored into isolated database; all four row counts match.');
}else throw Error('Expected init, wait or restore');
