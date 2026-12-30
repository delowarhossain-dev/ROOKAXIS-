import 'reflect-metadata';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { Pool } from 'pg';
import { createClient } from 'redis';
import express from 'express';
import { toNodeHandler } from 'better-auth/node';
import { Database, migratePool } from './db.js';
import { createAuth } from './auth.js';
import { applyGameResult, PlatformService } from './platform.js';
import { StudyService } from './study.js';
import { createRouter, createStudyRouter, errorHandler } from './router.js';

const pool=new Pool({connectionString:process.env.DATABASE_URL,max:12,connectionTimeoutMillis:5000});
pool.on('error',error=>console.error('Postgres connection unavailable:',error.message));
const db=new Database(pool),redis=createClient({url:process.env.REDIS_URL??'redis://127.0.0.1:6379'});
redis.on('error',error=>console.error('Redis unavailable:',error.message));
await migratePool(pool);await redis.connect();
const workerSecret=process.env.AI_WORKER_SECRET;
if(!workerSecret||workerSecret.length<24)throw new Error('Set AI_WORKER_SECRET (at least 24 characters).');
const study=new StudyService(db,process.env.AI_WORKER_URL??'http://127.0.0.1:8000',workerSecret);
const platform=new PlatformService(db,redis),auth=createAuth(db,study);
@Module({providers:[{provide:PlatformService,useValue:platform},{provide:StudyService,useValue:study}]})
class PlatformModule {}
const app=await NestFactory.create(PlatformModule,{bodyParser:false});
const server=app.getHttpAdapter().getInstance();
server.disable('x-powered-by');
if(process.env.TRUST_PROXY==='true')server.set('trust proxy',1);
server.use((_req:any,res:any,next:any)=>{res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');next();});
server.get('/api/v1/health',async(_req:any,res:any)=>{try{await pool.query('SELECT 1');await redis.ping();res.json({ok:true,service:'rookaxis-platform',version:1});}catch{res.status(503).json({ok:false});}});
server.all('/api/auth/{*path}',toNodeHandler(auth));
server.use(express.json({limit:'256kb'}));
server.use('/api/v1',createRouter(platform,study,auth,redis));
server.use('/api/chessmind',createStudyRouter(study,auth));
server.use(errorHandler);
let outboxBusy=false,studyBusy=false;
async function processOutbox(){
  if(outboxBusy)return;outboxBusy=true;
  try{await db.transaction(async tx=>{
    const event=(await tx.query('SELECT * FROM platform_outbox WHERE processed_at IS NULL ORDER BY id LIMIT 1 FOR UPDATE SKIP LOCKED')).rows[0];
    if(!event)return;
    if(event.event_type==='GameEnded')await applyGameResult(tx,event.payload);
    await tx.query('UPDATE platform_outbox SET processed_at=now(),attempts=attempts+1 WHERE id=$1',[event.id]);
  });}catch(error){console.error('Outbox retry:',(error as Error).message);}finally{outboxBusy=false;}
}
const outboxTimer=setInterval(()=>void processOutbox(),250);
const studyTimer=setInterval(async()=>{if(studyBusy)return;studyBusy=true;try{await study.processOne();}catch(error){console.error('Study queue retry:',(error as Error).message);}finally{studyBusy=false;}},500);
if(process.env.BOOTSTRAP_ADMIN_EMAIL){await pool.query('INSERT INTO profiles(user_id,role) SELECT id,\'admin\' FROM "user" WHERE email=$1 AND "emailVerified"=true ON CONFLICT(user_id) DO UPDATE SET role=\'admin\'',[process.env.BOOTSTRAP_ADMIN_EMAIL]);}
await app.listen(Number(process.env.PORT??4000),process.env.HOST??'0.0.0.0');
let closing=false;async function close(){if(closing)return;closing=true;clearInterval(outboxTimer);clearInterval(studyTimer);await app.close();await redis.quit();await pool.end();}
process.on('SIGTERM',()=>void close());process.on('SIGINT',()=>void close());
