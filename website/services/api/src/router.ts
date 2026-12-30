import { Router, type Request, type Response, type NextFunction } from 'express';
import { fromNodeHeaders } from 'better-auth/node';
import { HttpException, UnauthorizedException } from '@nestjs/common';
import { ZodError } from 'zod';
import { PlatformService, type User } from './platform.js';
import { StudyService } from './study.js';

function jsonMutation(req:Request) {
  const emptyDelete=req.method==='DELETE'&&!req.get('transfer-encoding')&&Number(req.get('content-length')??0)===0;
  return emptyDelete||!!req.is('application/json');
}

export function createRouter(platform:PlatformService,study:StudyService,auth:any,redis:any) {
  const router=Router(),origin=new URL(process.env.BETTER_AUTH_URL??'http://localhost:8080').origin;
  router.use(async(req:Request,res:Response,next:NextFunction)=>{
    try{
      if(!['GET','HEAD','OPTIONS'].includes(req.method)){
        if(req.get('origin')&&req.get('origin')!==origin)throw new HttpException('Untrusted request origin.',403);
        if(!jsonMutation(req))throw new HttpException('Use application/json.',415);
      }
      const session=await auth.api.getSession({headers:fromNodeHeaders(req.headers)});
      if(!session){
        if(req.method==='GET'&&req.path==='/me'){res.json(null);return;}
        throw new UnauthorizedException('Sign in or continue as a guest.');
      }
      res.locals.user=session.user as User;
      const bucket=`rookaxis:api:rate:${session.user.id}:${Math.floor(Date.now()/60000)}`;
      const count=await redis.incr(bucket);if(count===1)await redis.expire(bucket,70);
      if(count>180)throw new HttpException('Too many requests. Please wait a minute.',429);
      next();
    }catch(error){next(error);}
  });
  const handle=(fn:(req:Request,user:User)=>Promise<unknown>)=>async(req:Request,res:Response,next:NextFunction)=>{try{res.json(await fn(req,res.locals.user));}catch(error){next(error);}};
  router.get('/me',handle((_r,u)=>platform.me(u)));
  router.patch('/profile',handle((r,u)=>platform.profile(u,r.body)));
  router.post('/matchmaking',handle((r,u)=>platform.enqueue(u,r.body)));
  router.delete('/matchmaking',handle((_r,u)=>platform.cancel(u)));
  router.post('/challenges',handle((r,u)=>platform.challenge(u,r.body)));
  router.get('/challenges/:id',handle((r)=>platform.challengeInfo(String(r.params.id))));
  router.post('/challenges/:id/accept',handle((r,u)=>platform.accept(u,String(r.params.id))));
  router.get('/games',handle((r,u)=>platform.games(u,typeof r.query.cursor==='string'?r.query.cursor:undefined)));
  router.get('/games/:id',handle((r,u)=>platform.game(u,String(r.params.id))));
  router.post('/socket-ticket',handle((r,u)=>platform.ticket(u,r.body?.gameId)));
  router.post('/blocks/:id',handle((r,u)=>platform.block(u,String(r.params.id))));
  router.delete('/blocks/:id',handle((r,u)=>platform.block(u,String(r.params.id),true)));
  router.get('/blocks',handle(async(_r,u)=>({items:(await platform.db.query('SELECT target_id AS "targetId" FROM blocks WHERE user_id=$1',[u.id])).rows})));
  router.post('/reports',handle((r,u)=>platform.report(u,r.body)));
  router.get('/admin/reports',handle((_r,u)=>platform.reports(u)));
  router.post('/admin/reports/:id',handle((r,u)=>platform.resolveReport(u,String(r.params.id),r.body)));
  router.get('/admin/audit',handle(async(_r,u)=>{await platform.admin(u);return {items:(await platform.db.query('SELECT * FROM audit_log ORDER BY id DESC LIMIT 100')).rows};}));
  router.post('/study/analyze',handle((r,u)=>study.analyze(u,r.body)));
  router.get('/study/jobs/:id',handle((r,u)=>study.job(u,String(r.params.id))));
  router.delete('/study/jobs/:id',handle((r,u)=>study.cancel(u,String(r.params.id))));
  router.post('/training/consent',handle((r,u)=>study.consent(u,r.body?.enabled)));
  router.get('/training/contributions',handle((_r,u)=>study.contributions(u)));
  router.post('/training/contributions',handle((r,u)=>study.contribute(u,r.body)));
  router.delete('/training/contributions/:id',handle((r,u)=>study.revoke(u,String(r.params.id))));
  return router;
}
export function createStudyRouter(study:StudyService,auth:any) {
  const router=Router();
  router.get('/status',async(_r,res)=>{
    try{res.json(await study.worker('/v1/status'));}catch{res.status(503).json({error:'ChessMind worker is starting or unavailable.'});}
  });
  router.use(async(req,res,next)=>{try{
    const origin=new URL(process.env.BETTER_AUTH_URL??'http://localhost:8080').origin;
    if(!['GET','HEAD'].includes(req.method)&&((req.get('origin')&&req.get('origin')!==origin)||!jsonMutation(req)))throw new HttpException('Invalid study request.',403);
    const session=await auth.api.getSession({headers:fromNodeHeaders(req.headers)});if(!session)throw new UnauthorizedException('Continue as a guest or sign in from Online to use ChessMind.');res.locals.user=session.user;next();
  }catch(error){next(error);}});
  const h=(fn:(r:Request,u:User)=>Promise<unknown>)=>async(r:Request,s:Response,n:NextFunction)=>{try{s.json(await fn(r,s.locals.user));}catch(e){n(e);}};
  router.post('/session',h(async(_r,u)=>{const c=(await study.db.query('SELECT enabled FROM training_consent WHERE user_id=$1',[u.id])).rows[0];return {consent:c?.enabled===true};}));
  router.post('/consent',h((r,u)=>study.consent(u,r.body?.enabled??r.body?.consent)));
  router.get('/contributions',h((_r,u)=>study.contributions(u)));
  router.post('/contributions',h((r,u)=>study.contribute(u,r.body)));
  router.delete('/contributions/:id',h((r,u)=>study.revoke(u,String(r.params.id))));
  router.post('/analyze',h((r,u)=>study.analyze(u,r.body)));
  router.get('/jobs/:id',h((r,u)=>study.job(u,String(r.params.id))));
  router.delete('/jobs/:id',h((r,u)=>study.cancel(u,String(r.params.id))));
  return router;
}
export function errorHandler(error:any,_req:Request,res:Response,_next:NextFunction) {
  if(error instanceof ZodError){res.status(400).json({error:'Invalid request.',issues:error.issues.map(x=>({path:x.path,message:x.message}))});return;}
  if(error instanceof HttpException){res.status(error.getStatus()).json({error:error.message});return;}
  if(error?.type==='entity.too.large'){res.status(413).json({error:'Request too large.'});return;}
  if(error instanceof SyntaxError){res.status(400).json({error:'Invalid JSON.'});return;}
  if(error?.code==='23505'){res.status(409).json({error:'This action was already completed. Refresh to see the latest state.'});return;}
  console.error('API request failed:',error?.message);res.status(503).json({error:'The service is temporarily unavailable. Please retry.'});
}
