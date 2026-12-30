import { randomBytes, randomUUID, createHash } from 'node:crypto';
import { BadRequestException, ForbiddenException, NotFoundException, ConflictException } from '@nestjs/common';
import { z } from 'zod';
import { Database, type Queryable } from './db.js';
import { initialRating, poolFor, updateRating, type Rating } from './rating.js';
import {archiveCursor,readArchiveCursor} from './archive-cursor.js';

export type User = {id:string;name:string;email:string;emailVerified:boolean;isAnonymous?:boolean};
export const controls=['1+0','3+2','5+0','10+0','15+10'] as const;
const gameInput=z.object({control:z.enum(controls),rated:z.boolean().default(false)});
const idInput=z.string().uuid();
export const lockGames = (tx:Queryable)=>tx.query('SELECT pg_advisory_xact_lock(823614003)');
function requireValue<T>(row:T|undefined):T { if(!row)throw new NotFoundException('Not found.');return row; }
function rating(row:any):Rating {return {rating:Number(row.rating),deviation:Number(row.deviation),volatility:Number(row.volatility),games:Number(row.games)};}
export class PlatformService {
  constructor(readonly db:Database,readonly redis:{set:(key:string,value:string,options:any)=>Promise<any>}) {}
  async ensureUser(user:User,tx:Queryable=this.db) {
    await tx.query('INSERT INTO profiles(user_id) VALUES($1) ON CONFLICT DO NOTHING',[user.id]);
    for(const pool of ['bullet','blitz','rapid'])await tx.query('INSERT INTO ratings(user_id,pool) VALUES($1,$2) ON CONFLICT DO NOTHING',[user.id,pool]);
  }
  async me(user:User) {
    await this.ensureUser(user);
    const [profile,ratings,active,queue,consent]=await Promise.all([
      this.db.query('SELECT bio,country,locale,role,suspended_until FROM profiles WHERE user_id=$1',[user.id]),
      this.db.query('SELECT pool,rating,deviation,volatility,games FROM ratings WHERE user_id=$1 ORDER BY pool',[user.id]),
      this.db.query('SELECT game_id FROM user_active_games WHERE user_id=$1',[user.id]),
      this.db.query('SELECT control,rated,joined_at AS "joinedAt" FROM matchmaking_queue WHERE user_id=$1',[user.id]),
      this.db.query('SELECT enabled FROM training_consent WHERE user_id=$1',[user.id])
    ]);
    return {user,profile:profile.rows[0],ratings:ratings.rows.map(x=>({...x,...rating(x)})),activeGameId:active.rows[0]?.game_id??null,matchmaking:queue.rows[0]??null,consent:{training:consent.rows[0]?.enabled===true}};
  }
  async allowed(tx:Queryable,user:User,rated:boolean) {
    await this.ensureUser(user,tx);
    const profile=requireValue((await tx.query('SELECT * FROM profiles WHERE user_id=$1',[user.id])).rows[0]);
    if(profile.suspended_until&&new Date(profile.suspended_until)>new Date())throw new ForbiddenException('This account is suspended.');
    if(rated&&(!user.emailVerified||user.isAnonymous))throw new ForbiddenException('Verify your email before playing rated games.');
    if((await tx.query('SELECT game_id FROM user_active_games WHERE user_id=$1',[user.id])).rows.length)throw new ConflictException('Finish your active game first.');
  }
  async createGame(tx:Queryable,whiteId:string,blackId:string,control:string,rated:boolean) {
    const id=randomUUID();
    await tx.query('INSERT INTO live_games(id,white_id,black_id,control,rated) VALUES($1,$2,$3,$4,$5)',[id,whiteId,blackId,control,rated]);
    await tx.query('INSERT INTO user_active_games(user_id,game_id) VALUES($1,$3),($2,$3)',[whiteId,blackId,id]);
    await tx.query('DELETE FROM matchmaking_queue WHERE user_id=ANY($1::text[])',[[whiteId,blackId]]);
    await tx.query("UPDATE ai_jobs SET status='cancelled',result=NULL,error='Study paused for a live human game.',claim_token=NULL,updated_at=now() WHERE user_id=ANY($1::text[]) AND status IN ('queued','running','completed')",[[whiteId,blackId]]);
    return {gameId:id,status:'matched'};
  }
  async enqueue(user:User,input:unknown) {
    const {control,rated}=gameInput.parse(input),pool=poolFor(control);
    return this.db.transaction(async tx=>{
      await lockGames(tx);await this.allowed(tx,user,rated);
      const own=rating(requireValue((await tx.query('SELECT * FROM ratings WHERE user_id=$1 AND pool=$2',[user.id,pool])).rows[0]));
      await tx.query('INSERT INTO matchmaking_queue(user_id,control,rated,rating) VALUES($1,$2,$3,$4) ON CONFLICT(user_id) DO UPDATE SET control=EXCLUDED.control,rated=EXCLUDED.rated,rating=EXCLUDED.rating,joined_at=CASE WHEN matchmaking_queue.control=EXCLUDED.control AND matchmaking_queue.rated=EXCLUDED.rated THEN matchmaking_queue.joined_at ELSE now() END',[user.id,control,rated,own.rating]);
      const candidates=await tx.query(`SELECT q.*,u.name,u.email,u."emailVerified",u."isAnonymous" FROM matchmaking_queue q
        JOIN "user" u ON u.id=q.user_id JOIN profiles p ON p.user_id=u.id
        WHERE q.user_id<>$1 AND q.control=$2 AND q.rated=$3
        AND (p.suspended_until IS NULL OR p.suspended_until<now())
        AND (NOT $3 OR (u."emailVerified" AND NOT COALESCE(u."isAnonymous",false)))
        AND NOT EXISTS(SELECT 1 FROM user_active_games a WHERE a.user_id=q.user_id)
        AND NOT EXISTS(SELECT 1 FROM blocks b WHERE (b.user_id=$1 AND b.target_id=q.user_id) OR (b.user_id=q.user_id AND b.target_id=$1))
        AND (NOT $3 OR ABS(q.rating-$4)<=LEAST(800,100+EXTRACT(EPOCH FROM now()-q.joined_at)*10))
        ORDER BY q.joined_at LIMIT 1 FOR UPDATE OF q`,[user.id,control,rated,own.rating]);
      const other=candidates.rows[0];
      if(!other)return {status:'queued',control,rated};
      return randomBytes(1)[0]%2?this.createGame(tx,user.id,other.user_id,control,rated):this.createGame(tx,other.user_id,user.id,control,rated);
    });
  }
  async cancel(user:User) {await this.db.query('DELETE FROM matchmaking_queue WHERE user_id=$1',[user.id]);return {status:'cancelled'};}
  async challenge(user:User,input:unknown) {
    const {control,rated}=gameInput.parse(input);
    return this.db.transaction(async tx=>{
      await lockGames(tx);await this.allowed(tx,user,rated);
      const id=randomUUID();await tx.query('INSERT INTO challenges(id,creator_id,control,rated) VALUES($1,$2,$3,$4)',[id,user.id,control,rated]);
      return {id,challengeId:id,control,rated,expiresIn:900};
    });
  }
  async challengeInfo(id:string) {
    idInput.parse(id);
    return requireValue((await this.db.query('SELECT c.id,c.control,c.rated,c.expires_at AS "expiresAt",c.game_id AS "gameId",u.name AS creator FROM challenges c JOIN "user" u ON u.id=c.creator_id WHERE c.id=$1 AND c.expires_at>now()',[id])).rows[0]);
  }
  async accept(user:User,id:string) {
    idInput.parse(id);
    return this.db.transaction(async tx=>{
      await lockGames(tx);
      const c=requireValue((await tx.query('SELECT c.*,u.name,u.email,u."emailVerified",u."isAnonymous" FROM challenges c JOIN "user" u ON u.id=c.creator_id WHERE c.id=$1 FOR UPDATE OF c',[id])).rows[0]);
      if(c.game_id){if(user.id!==c.creator_id&&user.id!==c.accepted_by)throw new ConflictException('This invitation was already accepted.');return {gameId:c.game_id,status:'matched'};}
      if(new Date(c.expires_at)<new Date())throw new ConflictException('This invitation has expired.');
      if(c.creator_id===user.id)throw new BadRequestException('Share the invitation with another player.');
      await this.allowed(tx,user,c.rated);
      await this.allowed(tx,{id:c.creator_id,name:c.name,email:c.email,emailVerified:c.emailVerified,isAnonymous:c.isAnonymous},c.rated);
      if((await tx.query('SELECT 1 FROM blocks WHERE (user_id=$1 AND target_id=$2) OR (user_id=$2 AND target_id=$1)',[user.id,c.creator_id])).rows.length)throw new ForbiddenException('This invitation is unavailable.');
      const game=await this.createGame(tx,c.creator_id,user.id,c.control,c.rated);
      await tx.query('UPDATE challenges SET accepted_by=$2,game_id=$3 WHERE id=$1',[id,user.id,game.gameId]);return game;
    });
  }
  async games(user:User,cursor?:unknown) {
    const before=readArchiveCursor(cursor);
    const rows=(await this.db.query(`SELECT g.id,g.control,g.rated,g.status,g.seq,g.result,g.created_at AS "createdAt",g.finished_at AS "finishedAt",g.white_id AS "whiteId",g.black_id AS "blackId",COALESCE(w.name,'Deleted player') AS "whiteName",COALESCE(b.name,'Deleted player') AS "blackName",
      to_char(g.created_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS "cursorTime"
      FROM live_games g LEFT JOIN "user" w ON w.id=g.white_id LEFT JOIN "user" b ON b.id=g.black_id
      WHERE (g.white_id=$1 OR g.black_id=$1) AND ($2::timestamptz IS NULL OR (g.created_at,g.id)<($2::timestamptz,$3::uuid))
      ORDER BY g.created_at DESC,g.id DESC LIMIT 31`,[user.id,before?.at??null,before?.id??null])).rows;
    const hasMore=rows.length>30;if(hasMore)rows.pop();const last=rows.at(-1);
    return {items:rows.map(({cursorTime,...item})=>item),nextCursor:hasMore&&last?archiveCursor(last.cursorTime,last.id):null};
  }
  async game(user:User,id:string) {
    idInput.parse(id);
    const game=requireValue((await this.db.query('SELECT * FROM live_games WHERE id=$1 AND (white_id=$2 OR black_id=$2)',[id,user.id])).rows[0]);
    const events=(await this.db.query('SELECT seq,type,payload,created_at AS "createdAt" FROM game_events WHERE game_id=$1 ORDER BY seq',[id])).rows;
    return {...game,gameId:game.id,events};
  }
  async ticket(user:User,gameId:unknown) {
    const id=idInput.parse(gameId);
    const game=requireValue((await this.db.query('SELECT white_id,black_id FROM live_games WHERE id=$1 AND (white_id=$2 OR black_id=$2)',[id,user.id])).rows[0]);
    const ticket=randomBytes(32).toString('base64url');
    await this.redis.set('rookaxis:ws:ticket:'+ticket,JSON.stringify({userId:user.id,name:user.name,gameId:id,role:'player',expiresAt:Math.floor(Date.now()/1000)+30}),{EX:30,NX:true});
    return {ticket,wsUrl:'/ws/v1',gameId:id};
  }
  async profile(user:User,input:unknown) {
    const data=z.object({bio:z.string().trim().max(600),country:z.string().max(2).regex(/^$|^[A-Z]{2}$/),locale:z.enum(['en','bn'])}).parse(input);
    await this.ensureUser(user);await this.db.query('UPDATE profiles SET bio=$2,country=$3,locale=$4 WHERE user_id=$1',[user.id,data.bio,data.country,data.locale]);return {ok:true};
  }
  async block(user:User,target:string,remove=false) {
    if(target===user.id)throw new BadRequestException('Choose another player.');
    if(remove)await this.db.query('DELETE FROM blocks WHERE user_id=$1 AND target_id=$2',[user.id,target]);
    else await this.db.query('INSERT INTO blocks(user_id,target_id) SELECT $1,id FROM "user" WHERE id=$2 ON CONFLICT DO NOTHING',[user.id,target]);return {ok:true};
  }
  async report(user:User,input:unknown) {
    const data=z.object({targetId:z.string().min(1).max(128),gameId:z.string().uuid().optional(),reason:z.enum(['abuse','cheating','stalling','other']),detail:z.string().trim().max(2000).default('')}).parse(input);
    if(data.targetId===user.id)throw new BadRequestException('Choose another player.');
    if(data.gameId){const g=await this.game(user,data.gameId);if(![g.white_id,g.black_id].includes(data.targetId))throw new BadRequestException('Player is not in that game.');}
    const id=randomUUID();await this.db.query('INSERT INTO reports(id,reporter_id,target_id,game_id,reason,detail) VALUES($1,$2,$3,$4,$5,$6)',[id,user.id,data.targetId,data.gameId??null,data.reason,data.detail]);return {id,status:'open'};
  }
  async admin(user:User) {
    const role=(await this.db.query('SELECT role FROM profiles WHERE user_id=$1',[user.id])).rows[0]?.role;
    if(role!=='admin'&&role!=='moderator')throw new ForbiddenException('Moderator account required.');
    return role;
  }
  async reports(user:User) {await this.admin(user);return {items:(await this.db.query("SELECT * FROM reports WHERE status='open' ORDER BY created_at LIMIT 100")).rows};}
  async resolveReport(user:User,id:string,input:unknown) {
    await this.admin(user);idInput.parse(id);
    const data=z.object({resolution:z.string().trim().min(3).max(2000),suspendHours:z.number().int().min(0).max(24*365).default(0)}).parse(input);
    return this.db.transaction(async tx=>{
      const report=requireValue((await tx.query('SELECT * FROM reports WHERE id=$1 FOR UPDATE',[id])).rows[0]);
      if(data.suspendHours>0)await tx.query("UPDATE profiles SET suspended_until=now()+($2::text||' hours')::interval WHERE user_id=$1",[report.target_id,data.suspendHours]);
      await tx.query("UPDATE reports SET status='resolved',resolution=$2,resolved_at=now() WHERE id=$1",[id,data.resolution]);
      await tx.query('INSERT INTO audit_log(actor_id,action,target_id,detail) VALUES($1,$2,$3,$4)',[user.id,'report.resolve',report.target_id,JSON.stringify({reportId:id,...data})]);return {ok:true};
    });
  }
}

export async function applyGameResult(tx:Queryable,payload:any) {
  const gameId=z.string().uuid().parse(payload.gameId);
  // The durable game is the source of truth; never trust a repeated or malformed event body.
  const game=requireValue((await tx.query('SELECT * FROM live_games WHERE id=$1 FOR UPDATE',[gameId])).rows[0]);
  if(!['finished','ended','completed'].includes(game.status)||!game.rated)return {applied:false};
  if((await tx.query('SELECT 1 FROM rating_results WHERE game_id=$1',[gameId])).rows.length)return {applied:false};
  const result=game.result??{},winner=result.winner;
  if(result.reason==='both-disconnected'||result.reason==='aborted')return {applied:false};
  if(![null,'w','b'].includes(winner))throw new Error('Invalid game result');
  const pool=poolFor(game.control),ids=[game.white_id,game.black_id].sort();
  for(const id of ids)await tx.query('INSERT INTO ratings(user_id,pool) SELECT id,$2 FROM "user" WHERE id=$1 ON CONFLICT DO NOTHING',[id,pool]);
  const rows=(await tx.query('SELECT * FROM ratings WHERE user_id=ANY($1::text[]) AND pool=$2 ORDER BY user_id FOR UPDATE',[ids,pool])).rows;
  // A deleted account has no rated identity. Keep the archive; do not invent its rating.
  if(rows.length!==2)return {applied:false};
  const w=rating(rows.find(x=>x.user_id===game.white_id)),b=rating(rows.find(x=>x.user_id===game.black_id));
  const score=winner==='w'?1:winner==='b'?0:.5;
  const wa=updateRating(w,[{rating:b,score}]),ba=updateRating(b,[{rating:w,score:1-score}]);
  for(const [id,r] of [[game.white_id,wa],[game.black_id,ba]] as [string,Rating][])await tx.query('UPDATE ratings SET rating=$3,deviation=$4,volatility=$5,games=$6,updated_at=now() WHERE user_id=$1 AND pool=$2',[id,pool,r.rating,r.deviation,r.volatility,r.games]);
  await tx.query('INSERT INTO rating_results(game_id,pool,white_before,white_after,black_before,black_after) VALUES($1,$2,$3,$4,$5,$6)',[gameId,pool,JSON.stringify(w),JSON.stringify(wa),JSON.stringify(b),JSON.stringify(ba)]);
  return {applied:true};
}
