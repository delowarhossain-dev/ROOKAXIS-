import { createHash, randomUUID } from 'node:crypto';
import { ConflictException, ForbiddenException, NotFoundException, TooManyRequestsException } from './http-errors.js';
import { z } from 'zod';
import { Database, type Queryable } from './db.js';
import { lockGames, type User } from './platform.js';

export async function assertStudyAllowed(tx:Queryable,userId:string) {
  if((await tx.query('SELECT 1 FROM user_active_games WHERE user_id=$1',[userId])).rows.length)throw new ForbiddenException('ChessMind is paused during your live human game. Finish the game to study.');
}
export class StudyService {
  constructor(readonly db:Database,readonly workerUrl:string,readonly secret:string) {}
  async consent(user:User,enabled:unknown) {
    z.boolean().parse(enabled);
    return this.db.transaction(async tx=>{
      await tx.query('INSERT INTO training_consent(user_id,enabled) VALUES($1,$2) ON CONFLICT(user_id) DO UPDATE SET enabled=$2,revision=training_consent.revision+1,updated_at=now()',[user.id,enabled]);
      if(!enabled)await this.revokeAll(tx,user.id);
      return {consent:enabled,training:enabled};
    });
  }
  async revokeAll(tx:Queryable,userId:string) {
    await tx.query("INSERT INTO model_retrain_requests(model_version,reason) SELECT DISTINCT m.model_version,'Training consent withdrawn' FROM model_memberships m JOIN training_sources s ON s.id=m.source_id WHERE s.user_id=$1 ON CONFLICT(model_version) DO UPDATE SET completed_at=NULL,reason=EXCLUDED.reason",[userId]);
    await tx.query('UPDATE model_memberships SET eligible=false WHERE source_id IN(SELECT id FROM training_sources WHERE user_id=$1)',[userId]);
    await tx.query('UPDATE training_sources SET eligible=false,content=\'{}\',revoked_at=now() WHERE user_id=$1',[userId]);
  }
  async contributions(user:User) {
    return {items:(await this.db.query('SELECT id,positions,created_at AS "createdAt",eligible FROM training_sources WHERE user_id=$1 AND eligible ORDER BY created_at DESC LIMIT 100',[user.id])).rows};
  }
  async contribute(user:User,input:unknown) {
    const data=z.object({pgn:z.string().min(1).max(200000),rights:z.literal(true)}).parse(input);
    // Parsing/sanitizing PGN is performed by the worker before any source becomes eligible.
    const verified=await this.worker('/v1/data/validate',{pgn:data.pgn});
    if(!Array.isArray(verified.positions)||!verified.positions.length)throw new ConflictException('No valid standard positions found.');
    const content=JSON.stringify(verified.positions),hash=createHash('sha256').update(content).digest('hex');
    return this.db.transaction(async tx=>{
      const consent=(await tx.query('SELECT enabled FROM training_consent WHERE user_id=$1 FOR UPDATE',[user.id])).rows[0];
      if(!consent?.enabled)throw new ForbiddenException('Enable training consent before contributing.');
      const id=randomUUID();
      const rows=(await tx.query('INSERT INTO training_sources(id,user_id,license,sha256,content,positions) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(user_id,sha256) DO UPDATE SET eligible=true,revoked_at=NULL,content=EXCLUDED.content RETURNING id,positions,created_at AS "createdAt"',[id,user.id,'explicit-opt-in-v1',hash,content,verified.positions.length])).rows;
      return rows[0];
    });
  }
  async revoke(user:User,id:string) {
    z.string().uuid().parse(id);
    return this.db.transaction(async tx=>{
      const source=(await tx.query('SELECT id FROM training_sources WHERE id=$1 AND user_id=$2 FOR UPDATE',[id,user.id])).rows[0];
      if(!source)throw new NotFoundException('Contribution not found.');
      await tx.query("INSERT INTO model_retrain_requests(model_version,reason) SELECT model_version,'Source withdrawn' FROM model_memberships WHERE source_id=$1 ON CONFLICT(model_version) DO UPDATE SET completed_at=NULL,reason=EXCLUDED.reason",[id]);
      await tx.query('UPDATE model_memberships SET eligible=false WHERE source_id=$1',[id]);
      await tx.query("UPDATE training_sources SET eligible=false,content='{}',revoked_at=now() WHERE id=$1",[id]);return {ok:true};
    });
  }
  async analyze(user:User,input:unknown) {
    const data=z.object({fen:z.string().min(15).max(150),locale:z.enum(['en','bn']).default('en'),intent:z.enum(['explain','plan']).default('explain')}).parse(input);
    return this.db.transaction(async tx=>{
      await lockGames(tx);await assertStudyAllowed(tx,user.id);
      const count=(await tx.query("SELECT count(*)::int AS n FROM ai_jobs WHERE user_id=$1 AND created_at>now()-interval '1 minute'",[user.id])).rows[0]?.n;
      if(count>=10)throw new TooManyRequestsException('Please wait before requesting another analysis.');
      const id=randomUUID();await tx.query('INSERT INTO ai_jobs(id,user_id,input) VALUES($1,$2,$3)',[id,user.id,JSON.stringify(data)]);return {id,status:'queued'};
    });
  }
  async job(user:User,id:string) {
    z.string().uuid().parse(id);
    return this.db.transaction(async tx=>{
      await lockGames(tx);await assertStudyAllowed(tx,user.id);
      const job=(await tx.query('SELECT id,status,result,error FROM ai_jobs WHERE id=$1 AND user_id=$2',[id,user.id])).rows[0];
      if(!job)throw new NotFoundException('Analysis not found.');return job;
    });
  }
  async cancel(user:User,id:string) {
    z.string().uuid().parse(id);
    await this.db.query("UPDATE ai_jobs SET status='cancelled',result=NULL,claim_token=NULL,updated_at=now() WHERE id=$1 AND user_id=$2",[id,user.id]);return {status:'cancelled'};
  }
  async worker(path:string,body?:unknown) {
    const response=await fetch(this.workerUrl+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json','X-Worker-Secret':this.secret},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(120000)});
    if(!response.ok)throw new Error('ChessMind worker could not complete this request.');return response.json() as Promise<any>;
  }
  // The durable queue lease is a compare-and-swap token. A timed-out worker cannot deliver later.
  async processOne() {
    await this.db.query("UPDATE ai_jobs SET status='failed',error='The analysis lease expired after the retry limit.',claim_token=NULL,lease_until=NULL,updated_at=now() WHERE status='running' AND lease_until<now() AND attempts>=3");
    const claim=await this.db.transaction(async tx=>{
      const rows=(await tx.query("SELECT * FROM ai_jobs WHERE (status='queued' OR (status='running' AND lease_until<now())) AND attempts<3 ORDER BY created_at LIMIT 1 FOR UPDATE SKIP LOCKED")).rows;
      const job=rows[0];if(!job)return null;
      const active=(await tx.query('SELECT 1 FROM user_active_games WHERE user_id=$1',[job.user_id])).rows.length;
      if(active){await tx.query("UPDATE ai_jobs SET status='cancelled',result=NULL WHERE id=$1",[job.id]);return null;}
      const token=randomUUID();await tx.query("UPDATE ai_jobs SET status='running',claim_token=$2,attempts=attempts+1,lease_until=now()+interval '3 minutes',updated_at=now() WHERE id=$1",[job.id,token]);return {...job,token};
    });
    if(!claim)return;
    try{
      const result=await this.worker('/v1/analyze',claim.input);
      await this.db.transaction(async tx=>{
        await lockGames(tx);
        const active=(await tx.query('SELECT 1 FROM user_active_games WHERE user_id=$1',[claim.user_id])).rows.length;
        await tx.query('UPDATE ai_jobs SET status=$3,result=$4,error=NULL,lease_until=NULL,updated_at=now() WHERE id=$1 AND claim_token=$2 AND status=\'running\'',[claim.id,claim.token,active?'cancelled':'completed',active?null:JSON.stringify(result)]);
      });
    }catch(error){await this.db.query("UPDATE ai_jobs SET status='failed',error=$3,lease_until=NULL,updated_at=now() WHERE id=$1 AND claim_token=$2 AND status='running'",[claim.id,claim.token,(error as Error).message]);}
  }
}
