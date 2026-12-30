// Local integration rehearsal: creates only QA accounts in the local Mailpit stack.
import assert from 'node:assert/strict';
import {randomBytes,randomUUID} from 'node:crypto';
import {mkdir,writeFile} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {join} from 'node:path';
import WebSocket from 'ws';

const origin=process.env.PLATFORM_TEST_ORIGIN??'http://localhost:8080';
const mail=process.env.PLATFORM_TEST_MAIL??'http://localhost:8025';
for(const url of [origin,mail])if(!['localhost','127.0.0.1'].includes(new URL(url).hostname))throw Error('This rehearsal is restricted to the local platform and Mailpit.');
const run=randomBytes(5).toString('hex'),checks=[],peers=[];
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const check=name=>{checks.push(name);console.log('PASS '+name);};

class Client{
  cookies=new Map();
  async raw(path,body,method=body===undefined?'GET':'POST'){
    const response=await fetch(new URL(path,origin),{method,redirect:'manual',headers:{Origin:origin,'Content-Type':'application/json',Cookie:[...this.cookies].map(([k,v])=>`${k}=${v}`).join('; ')},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(45000)});
    for(const cookie of response.headers.getSetCookie()){const pair=cookie.split(';')[0],index=pair.indexOf('=');this.cookies.set(pair.slice(0,index),pair.slice(index+1));}
    return response;
  }
  async api(path,body,method){const response=await this.raw(path,body,method);const data=await response.json();assert.ok(response.ok,`${path}: HTTP ${response.status} ${data.error?.message??data.error??data.message??''}`);return data;}
}
async function mailLink(email,contains){
  for(let i=0;i<50;i++){
    const inbox=await (await fetch(mail+'/api/v1/messages')).json();
    const match=inbox.messages.find(item=>item.To?.some(to=>to.Address===email)&&item.Subject.includes(contains));
    if(match){const item=await(await fetch(mail+'/api/v1/message/'+match.ID)).json();const url=item.Text.match(/https?:\/\/[^\s<>]+/);if(url)return url[0];}
    await delay(400);
  }
  throw Error('Local verification mail did not arrive.');
}
async function player(label){
  const client=new Client(),email=`qa-${run}-${label}@example.invalid`,password='Qa!'+randomBytes(18).toString('base64url');
  await client.api('/api/auth/sign-up/email',{name:'QA '+label,email,password,callbackURL:origin+'/play/?mode=online'});
  const link=await mailLink(email,'Verify');assert.equal(new URL(link).origin,origin);
  const verified=await client.raw(link);assert.ok([200,302,303].includes(verified.status));
  const me=await client.api('/api/v1/me');assert.equal(me.user.emailVerified,true);
  return {client,email,password,user:me.user};
}
async function waitFor(fn,description){for(let i=0;i<80;i++){const result=await fn();if(result)return result;await delay(400);}throw Error(description+' timed out.');}
async function restartGameService(){
  const docker=process.platform==='win32'?join(process.env.ProgramFiles??'C:/Program Files','Docker/Docker/resources/bin/docker.exe'):'docker';
  await new Promise((resolve,reject)=>{
    const child=spawn(docker,['compose','--env-file','infra/.env','-f','infra/compose.yml','restart','game'],{stdio:['ignore','ignore','pipe'],timeout:180000});
    let detail='';child.stderr.on('data',chunk=>{detail=(detail+chunk.toString()).slice(-2000);});
    child.on('error',reject);child.on('exit',(code,signal)=>code===0?resolve():reject(Error(`Local game service restart failed (${signal??code}): ${detail.trim()}`)));
  });
  // The new owner waits for the previous durable fencing lease to expire.
  await delay(16000);
}
async function connect(player,gameId){
  const ticket=await player.client.api('/api/v1/socket-ticket',{gameId});
  const url=new URL(ticket.wsUrl,origin);url.protocol=url.protocol==='https:'?'wss:':'ws:';url.searchParams.set('ticket',ticket.ticket);
  const ws=new WebSocket(url),frames=[];const peer={ws,frames,gameId,seq:0};peers.push(peer);
  ws.on('message',value=>{const frame=JSON.parse(value.toString());frames.push(frame);if(frame.payload?.fen)peer.seq=Math.max(peer.seq,frame.seq);});
  ws.on('error',()=>{});
  peer.next=async predicate=>waitFor(()=>frames.find(predicate),'WebSocket response');
  peer.send=async(type,payload={},id=randomUUID())=>{ws.send(JSON.stringify({v:1,type,id,gameId,seq:peer.seq,payload}));return peer.next(frame=>frame.id===id&&['ack','error'].includes(frame.type));};
  peer.initial=await peer.next(frame=>frame.type==='snapshot');return peer;
}

try{
  for(const path of ['/','/play/']){const response=await fetch(origin+path);assert.ok(response.ok);assert.match(await response.text(),/<html/);}
  for(const film of ['queen','fourth','rookaxis','passing']) for(const cut of ['','-portrait']){
    const path='/studio/'+film+cut+'.mp4';
    const response=await fetch(origin+path,{headers:{Range:'bytes=0-31'}});
    assert.equal(response.status,206);assert.match(response.headers.get('content-type'),/video\/mp4/);
    const bytes=Buffer.from(await response.arrayBuffer());assert.equal(bytes.length,32);assert.equal(bytes.toString('ascii',4,8),'ftyp');
  }
  for(const title of ['queen','fourth','film','passing']) for(const locale of ['en','bn']){
    const response=await fetch(origin+'/studio/'+title+'-'+locale+'.vtt');
    assert.ok(response.ok);assert.match(response.headers.get('content-type'),/text\/vtt/);
    assert.match(await response.text(),/^WEBVTT/);
  }
  const model=await fetch(origin+'/studio/knight.glb');assert.ok(model.ok);assert.equal(Buffer.from(await model.arrayBuffer()).toString('ascii',0,4),'glTF');
  assert.equal((await fetch(origin+'/.data/platform/postgres/PG_VERSION')).status,404);check('routes, eight film streams, captions and 3D asset served; private data inaccessible');
  assert.equal((await(new Client()).api('/api/v1/health')).ok,true);
  const a=await player('white'),b=await player('black');check('two accounts registered, emailed and verified');
  await a.client.api('/api/v1/profile',{bio:'Local release rehearsal',country:'BD',locale:'bn'},'PATCH');
  assert.equal((await a.client.api('/api/v1/me')).profile.locale,'bn');check('profile persisted');
  const research=await a.client.api('/api/chessmind/status');
  if(research.candidate){assert.equal(research.candidate.promoted,false);assert.equal(research.policy,null);assert.equal(research.candidate.weights,undefined);check('withheld research metadata visible without weights');}
  const job=await a.client.api('/api/chessmind/analyze',{fen:'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',locale:'bn',intent:'explain'});
  const answer=await waitFor(async()=>{const result=await a.client.api('/api/chessmind/jobs/'+job.id);assert.notEqual(result.status,'failed',result.error);return result.status==='completed'?result.result:null;},'Study job');
  assert.ok(answer.engine.lines.length);assert.match(answer.coaching.headline,/[\u0980-\u09ff]/);check('durable study job returned verified Bengali analysis');
  await a.client.api('/api/chessmind/consent',{enabled:true});
  const source=await a.client.api('/api/chessmind/contributions',{pgn:'1. e4 e5 2. Nf3 Nc6 *',rights:true,license:'user-authorized',consent:true});assert.ok(source.positions>0);check('explicit contribution contract accepted');
  assert.equal((await a.client.api('/api/v1/matchmaking',{control:'3+2',rated:true})).status,'queued');
  const match=await b.client.api('/api/v1/matchmaking',{control:'3+2',rated:true});assert.equal(match.status,'matched');
  const denied=await a.client.raw('/api/chessmind/jobs/'+job.id);assert.equal(denied.status,403);check('rated human matching and live-game study gate');
  let pa=await connect(a,match.gameId),pb=await connect(b,match.gameId);
  let white=pa.initial.payload.whiteId===a.user.id?pa:pb,black=white===pa?pb:pa;
  let whitePlayer=white===pa?a:b;
  const blackPlayer=white===pa?b:a;
  const requestId=randomUUID(),first=await white.send('move',{uci:'f2f3'},requestId);assert.equal(first.type,'ack');
  await black.next(frame=>frame.payload?.moves?.length===1);
  const illegal=await black.send('move',{uci:'e7e4'});assert.equal(illegal.type,'error');check('Rust authority commits legal moves and rejects illegal moves');
  white.ws.close();
  if(process.env.PLATFORM_TEST_RECOVERY==='1'){
    black.ws.close();await restartGameService();
    white=await connect(whitePlayer,match.gameId);black=await connect(blackPlayer,match.gameId);
    assert.ok(white.initial.payload.recoveryCount>0);check('game service restart recovered durable position and fencing ownership');
  }else white=await connect(whitePlayer,match.gameId);
  assert.equal(white.initial.payload.moves.length,1);
  const duplicate=await white.send('move',{uci:'f2f3'},requestId);assert.equal(duplicate.type,'ack');assert.equal(duplicate.payload.moves.length,1);check('reconnect restores board and repeated request is idempotent');
  assert.equal((await black.send('move',{uci:'e7e5'})).type,'ack');await white.next(f=>f.payload?.moves?.length===2);
  assert.equal((await white.send('move',{uci:'g2g4'})).type,'ack');await black.next(f=>f.payload?.moves?.length===3);
  const end=await black.send('move',{uci:'d8h4'});assert.equal(end.payload.result.reason,'checkmate');assert.equal(end.payload.result.winner,'b');
  await waitFor(async()=>{const me=await a.client.api('/api/v1/me');return !me.activeGameId&&me.ratings.find(r=>r.pool==='blitz')?.games===1;},'Rating outbox');
  const archive=await a.client.api('/api/v1/games');assert.ok(archive.items.some(g=>g.id===match.gameId&&g.status==='finished'));check('checkmate persisted, archive visible and Glicko-2 result applied');
  await a.client.api('/api/chessmind/contributions/'+source.id,undefined,'DELETE');assert.equal((await a.client.api('/api/chessmind/contributions')).items.length,0);check('contribution withdrawn');
  await a.client.api('/api/v1/blocks/'+b.user.id,{});assert.ok((await a.client.api('/api/v1/blocks')).items.some(x=>x.targetId===b.user.id));check('account block persisted');
  await a.client.api('/api/auth/request-password-reset',{email:a.email,redirectTo:origin+'/play/?mode=online'});
  const resetLink=await mailLink(a.email,'Reset');const reset=await a.client.raw(resetLink);const location=reset.headers.get('location');assert.ok(location);
  const token=new URL(location,origin).searchParams.get('token');assert.ok(token);
  const newPassword='New!'+randomBytes(20).toString('base64url');await a.client.api('/api/auth/reset-password',{token,newPassword});
  await a.client.api('/api/auth/sign-in/email',{email:a.email,password:newPassword});check('password reset email and new-password sign-in');
  await mkdir('output/platform',{recursive:true});await writeFile('output/platform/rehearsal.json',JSON.stringify({run,completedAt:new Date().toISOString(),origin,checks},null,2));
  console.log(`Local platform rehearsal passed: ${checks.length} checks.`);
}finally{for(const peer of peers)peer.ws.terminate();}
