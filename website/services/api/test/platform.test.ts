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

test('archive cursor preserves tied timestamps and PostgreSQL microseconds across every page',async()=>{
  const f=await fixture();try{
    const a=await f.user('archive-a'),b=await f.user('archive-b');await f.user('private-c');await f.user('private-d');
    await f.p.exec(`INSERT INTO live_games(id,white_id,black_id,control,rated,created_at)
      SELECT ('00000000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid,
        CASE WHEN i%2=0 THEN 'archive-a' ELSE 'archive-b' END,
        CASE WHEN i%2=0 THEN 'archive-b' ELSE 'archive-a' END,'3+2',false,
        '2026-12-30T12:00:00.000123Z'::timestamptz-CASE WHEN i>40 THEN interval '1 microsecond' ELSE interval '0' END
      FROM generate_series(1,65) i;
      INSERT INTO live_games(id,white_id,black_id,control,rated,created_at) VALUES
        ('ffffffff-ffff-4fff-8fff-ffffffffffff','private-c','private-d','3+2',false,'2026-12-31T12:00:00Z');`);
    const expected=(await f.p.query<{id:string}>(`SELECT id FROM live_games WHERE white_id=$1 OR black_id=$1 ORDER BY created_at DESC,id DESC`,[a.id])).rows.map(x=>x.id);
    const seen:string[]=[],lengths:number[]=[];let cursor:string|undefined;
    do{
      const page=await f.service.games(a,cursor);lengths.push(page.items.length);seen.push(...page.items.map(x=>x.id));
      assert.ok(page.items.every(x=>x.whiteId===a.id||x.blackId===a.id));
      assert.ok(page.items.every(x=>!('cursorTime' in x)));
      cursor=page.nextCursor??undefined;
      assert.ok(lengths.length<=3,'cursor must reach the end');
    }while(cursor);
    assert.deepEqual(lengths,[30,30,5]);assert.deepEqual(seen,expected);assert.equal(new Set(seen).size,65);
    const first=await f.service.games(b);const boundary=first.items.at(-1)!.id;
    await f.p.query('DELETE FROM live_games WHERE id=$1',[boundary]);
    const remaining=await f.service.games(b,first.nextCursor);
    assert.deepEqual(remaining.items.map(x=>x.id),expected.slice(30,60),'deleted boundary still locates the next page');
    assert.equal((await f.service.games({id:'private-c'} as User,first.nextCursor)).items.length,0,'another user cursor grants no access');
  }finally{await f.p.close();}
});

test('archive rejects malformed, legacy and repeated cursors before querying the database',async()=>{
  const service=new PlatformService({query:async()=>{throw Error('database must not be queried');}} as any,{set:async()=>{}});
  const encode=(value:unknown)=>Buffer.from(JSON.stringify(value)).toString('base64url');
  for(const cursor of ['',[],['one','two'],{},'2026-12-30T12:00:00Z','!'.repeat(5),'a'.repeat(257),encode({v:2,at:'2026-12-30T12:00:00.000001Z',id:'00000000-0000-4000-8000-000000000001'}),encode({v:1,at:'invalid',id:'00000000-0000-4000-8000-000000000001'}),encode({v:1,at:'2026-12-30T12:00:00.000001Z',id:'bad-id'})]){
    await assert.rejects(service.games({id:'a'} as User,cursor),/Invalid archive cursor/);
  }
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
