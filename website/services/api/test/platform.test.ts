import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {PlatformService,applyGameResult,type User} from '../src/platform.js';
import {StudyService} from '../src/study.js';
import {updateRating,poolFor} from '../src/rating.js';

async function fixture(){
  const p=new PGlite();await p.exec(await readFile(new URL('../migrations/001-platform.sql',import.meta.url),'utf8'));
  const wrap=(tx:any)=>({query:async(sql:string,values:any[]=[])=>{if(sql.includes('pg_advisory_'))return {rows:[]};const r=await tx.query(sql,values);return {rows:r.rows,rowCount:r.affectedRows};}});
  const db={...wrap(p),transaction:(fn:any)=>p.transaction(tx=>fn(wrap(tx)))} as any;
  const service=new PlatformService(db,{set:async()=>{}}),study=new StudyService(db,'http://unused','test-secret');
  const user=async(id:string,verified=true):Promise<User>=>{const u={id,name:id,email:id+'@test.invalid',emailVerified:verified,isAnonymous:!verified};await p.query('INSERT INTO "user"(id,name,email,"emailVerified","isAnonymous") VALUES($1,$2,$3,$4,$5)',[id,id,u.email,verified,!verified]);return u;};
  return {p,db,service,study,user};
}
test('Glicko-2 official worked example',()=>{
  const r=(rating:number,deviation:number)=>({rating,deviation,volatility:.06,games:0});
  const actual=updateRating(r(1500,200),[{rating:r(1400,30),score:1},{rating:r(1550,100),score:0},{rating:r(1700,300),score:0}]);
  assert.ok(Math.abs(actual.rating-1464.06)<.02);assert.ok(Math.abs(actual.deviation-151.52)<.02);assert.ok(Math.abs(actual.volatility-.059996)<.000001);
  assert.equal(poolFor('3+2'),'blitz');assert.equal(poolFor('15+10'),'rapid');assert.equal(poolFor('1+0'),'bullet');
});
test('rated requires verification; matching is human, blocks and active seats are enforced',async()=>{
  const f=await fixture();try{
    const a=await f.user('a'),b=await f.user('b'),c=await f.user('guest',false);
    await assert.rejects(f.service.enqueue(c,{control:'3+2',rated:true}),/Verify/);
    assert.equal((await f.service.enqueue(a,{control:'3+2',rated:true})).status,'queued');
    const match=await f.service.enqueue(b,{control:'3+2',rated:true});assert.equal(match.status,'matched');
    const id=(match as any).gameId;assert.ok(id);assert.equal((await f.p.query('SELECT * FROM user_active_games')).rows.length,2);
    await assert.rejects(f.service.enqueue(a,{control:'5+0',rated:false}),/active game/);
    await assert.rejects(f.service.ticket(c,id),/Not found/);
    const ticket=await f.service.ticket(a,id);assert.equal(ticket.wsUrl,'/ws/v1');
  }finally{await f.p.close();}
});
test('blocked players cannot match or accept invitations',async()=>{
  const f=await fixture();try{
    const a=await f.user('a'),b=await f.user('b');await f.service.ensureUser(a);await f.service.ensureUser(b);
    await f.service.block(a,b.id);await f.service.enqueue(a,{control:'1+0',rated:false});
    assert.equal((await f.service.enqueue(b,{control:'1+0',rated:false})).status,'queued');
    await f.service.cancel(a);await f.service.cancel(b);const c=await f.service.challenge(a,{control:'1+0',rated:false});
    await assert.rejects(f.service.accept(b,c.id),/unavailable/);
  }finally{await f.p.close();}
});
test('invitation acceptance is idempotent and seat cannot be stolen',async()=>{
  const f=await fixture();try{
    const a=await f.user('a'),b=await f.user('b'),c=await f.user('c');const invite=await f.service.challenge(a,{control:'5+0',rated:false});
    const first=await f.service.accept(b,invite.id);assert.deepEqual(await f.service.accept(b,invite.id),first);
    await assert.rejects(f.service.accept(c,invite.id),/already accepted/);assert.equal((await f.p.query('SELECT * FROM live_games')).rows.length,1);
  }finally{await f.p.close();}
});
test('results rate both players once in one transaction',async()=>{
  const f=await fixture();try{
    const a=await f.user('a'),b=await f.user('b');await f.service.enqueue(a,{control:'3+2',rated:true});const g=await f.service.enqueue(b,{control:'3+2',rated:true}) as any;
    await f.p.query('UPDATE live_games SET status=\'finished\',result=$2 WHERE id=$1',[g.gameId,JSON.stringify({winner:'w',reason:'checkmate'})]);
    assert.equal((await f.db.transaction((tx:any)=>applyGameResult(tx,{gameId:g.gameId,winner:'w'}))).applied,true);
    assert.equal((await f.db.transaction((tx:any)=>applyGameResult(tx,{gameId:g.gameId,winner:'w'}))).applied,false);
    const ratings=(await f.p.query<any>('SELECT * FROM ratings WHERE pool=\'blitz\' ORDER BY rating')).rows;
    assert.equal(ratings.length,2);assert.equal(ratings[0].games,1);assert.equal(ratings[1].games,1);assert.ok(ratings[0].rating<1500&&ratings[1].rating>1500);
  }finally{await f.p.close();}
});
test('live human game cancels queued/results and gates previous-result delivery',async()=>{
  const f=await fixture();try{
    const a=await f.user('a'),b=await f.user('b');const job=await f.study.analyze(a,{fen:'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'});
    await f.p.query('UPDATE ai_jobs SET status=\'completed\',result=\'{"secret":"study"}\' WHERE id=$1',[job.id]);
    await f.service.enqueue(a,{control:'3+2',rated:false});await f.service.enqueue(b,{control:'3+2',rated:false});
    await assert.rejects(f.study.job(a,job.id),/paused/);await assert.rejects(f.study.analyze(a,{fen:'valid fen placeholder'}),/paused/);
    const stored=(await f.p.query<any>('SELECT status,result FROM ai_jobs WHERE id=$1',[job.id])).rows[0];assert.equal(stored.status,'cancelled');assert.equal(stored.result,null);
  }finally{await f.p.close();}
});
test('consent is default-off and withdrawal invalidates memberships and requests retraining',async()=>{
  const f=await fixture();try{
    const a=await f.user('a');await f.service.ensureUser(a);assert.equal((await f.service.me(a)).consent.training,false);
    await f.study.consent(a,true);const id='7a0b7f38-dc60-49b8-a58d-894cb94b2db2';
    await f.p.query('INSERT INTO training_sources(id,user_id,license,sha256,content,positions) VALUES($1,$2,\'opt-in\',\'abc\',\'{"private":"position"}\',1)',[id,a.id]);
    await f.p.query('INSERT INTO model_memberships(model_version,source_id) VALUES(\'candidate-v1\',$1)',[id]);await f.study.consent(a,false);
    const source=(await f.p.query<any>('SELECT * FROM training_sources')).rows[0];assert.equal(source.eligible,false);assert.deepEqual(source.content,{});
    assert.equal((await f.p.query<any>('SELECT * FROM model_memberships')).rows[0].eligible,false);assert.equal((await f.p.query('SELECT * FROM model_retrain_requests')).rows.length,1);
  }finally{await f.p.close();}
});

test('contribution contract accepts the shared client payload and re-consent never reactivates revoked model memberships',async()=>{
  const f=await fixture();try{
    const a=await f.user('contributor');await f.service.ensureUser(a);
    f.study.worker=async()=>({positions:[{fen:'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',move:'e2e4'}]});
    const input={pgn:'1. e4 *',rights:true,license:'user-authorized',consent:true};
    await assert.rejects(f.study.contribute(a,input),/Enable training consent/);
    await f.study.consent(a,true);const source=await f.study.contribute(a,input);
    assert.equal(source.positions,1);
    await f.p.query("INSERT INTO model_memberships(model_version,source_id) VALUES('revoked-version',$1)",[source.id]);
    await f.study.revoke(a,source.id);await f.study.contribute(a,input);
    assert.equal((await f.study.contributions(a)).items.length,1);
    assert.equal((await f.p.query<any>('SELECT eligible FROM model_memberships WHERE source_id=$1',[source.id])).rows[0].eligible,false);
    assert.equal((await f.p.query('SELECT * FROM model_retrain_requests WHERE completed_at IS NULL')).rows.length,1);
    await assert.rejects(f.study.contribute(a,{pgn:'1. e4 *',rights:false}));
  }finally{await f.p.close();}
});
