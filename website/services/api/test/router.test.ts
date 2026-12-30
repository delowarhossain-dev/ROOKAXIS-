import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import express from 'express';
import {createRouter,createStudyRouter,errorHandler} from '../src/router.js';
import {PlatformService} from '../src/platform.js';

test('signed-out session checks are quiet while private platform routes require authentication',async()=>{
  const app=express();
  app.use(express.json());
  app.use('/api/v1',createRouter({} as never,{} as never,{api:{getSession:async()=>null}},{}));
  app.use(errorHandler);
  const server=app.listen(0,'127.0.0.1');
  await once(server,'listening');
  const address=server.address();assert.ok(address&&typeof address==='object');
  const base=`http://127.0.0.1:${address.port}/api/v1`;
  try{
    const session=await fetch(base+'/me');
    assert.equal(session.status,200);assert.equal(await session.json(),null);
    for(const [path,method] of [['/games','GET'],['/socket-ticket','POST'],['/me','POST'],['/matchmaking','DELETE']]){
      const response=await fetch(base+path,{method,headers:{'Content-Type':'application/json'},...(method==='POST'?{body:'{}'}:{})});
      assert.equal(response.status,401,`${method} ${path} must remain private`);
    }
  }finally{await new Promise<void>((resolve,reject)=>server.close(error=>error?reject(error):resolve()));}
});

test('archive HTTP route rejects repeated and malformed cursors instead of restarting at page one',async()=>{
  let queries=0;
  const platform=new PlatformService({query:async()=>{queries++;return {rows:[]};}} as any,{set:async()=>{}});
  const app=express();
  app.use('/api/v1',createRouter(platform,{} as never,{api:{getSession:async()=>({user:{id:'archive-player'}})}},{incr:async()=>1,expire:async()=>1}));
  app.use(errorHandler);
  const server=app.listen(0,'127.0.0.1');await once(server,'listening');
  const address=server.address();assert.ok(address&&typeof address==='object');
  const base=`http://127.0.0.1:${address.port}/api/v1/games`;
  try{
    for(const suffix of ['?cursor=one&cursor=two','?cursor=','?cursor=2026-12-30T12%3A00%3A00Z']){
      const response=await fetch(base+suffix);assert.equal(response.status,400);
      assert.match((await response.json()).error,/Invalid archive cursor/);
    }
    assert.equal(queries,0);
    const first=await fetch(base);assert.equal(first.status,200);assert.deepEqual(await first.json(),{items:[],nextCursor:null});assert.equal(queries,1);
  }finally{await new Promise<void>((resolve,reject)=>server.close(error=>error?reject(error):resolve()));}
});

test('empty DELETE supports cancellation and withdrawal while origin and JSON checks remain enforced',async()=>{
  const app=express(),user={id:'qa-player'};
  const auth={api:{getSession:async()=>({user})}};
  const redis={incr:async()=>1,expire:async()=>1};
  app.use(express.json());
  app.use('/api/v1',createRouter({cancel:async()=>({status:'cancelled'})} as never,{} as never,auth,redis));
  app.use('/api/chessmind',createStudyRouter({revoke:async(u:{id:string},id:string)=>{assert.equal(u.id,user.id);assert.equal(id,'qa-source');return {revoked:true};}} as never,auth));
  app.use(errorHandler);
  const server=app.listen(0,'127.0.0.1');await once(server,'listening');
  const address=server.address();assert.ok(address&&typeof address==='object');
  const base=`http://127.0.0.1:${address.port}`,origin=process.env.BETTER_AUTH_URL??'http://localhost:8080';
  try{
    const cancel=await fetch(base+'/api/v1/matchmaking',{method:'DELETE',headers:{Origin:origin}});
    assert.equal(cancel.status,200);assert.equal((await cancel.json()).status,'cancelled');
    const revoke=await fetch(base+'/api/chessmind/contributions/qa-source',{method:'DELETE',headers:{Origin:origin,'Content-Type':'application/json'}});
    assert.equal(revoke.status,200);assert.equal((await revoke.json()).revoked,true);
    const untrusted=await fetch(base+'/api/chessmind/contributions/qa-source',{method:'DELETE',headers:{Origin:'https://untrusted.invalid'}});
    assert.equal(untrusted.status,403);
    const invalid=await fetch(base+'/api/v1/matchmaking',{method:'POST',headers:{Origin:origin,'Content-Type':'text/plain'},body:'{}'});
    assert.equal(invalid.status,415);
  }finally{await new Promise<void>((resolve,reject)=>server.close(error=>error?reject(error):resolve()));}
});
