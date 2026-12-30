import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import { once } from "node:events";
import { fileURLToPath } from "node:url";
import { Chess,DEFAULT_POSITION } from "chess.js";
import WebSocket from "ws";
import { studyPosition,normalizePgn } from "../chessmind/position.mjs";
import { openAiStore } from "../chessmind/store.mjs";
import { analyzePosition,legalPv } from "../chessmind/engine.mjs";
import { buildCoaching } from "../chessmind/knowledge.mjs";
import { prepareGames,trainPolicy,predictPolicy,savePolicy,loadActivePolicy,validateModel } from "../chessmind/policy.mjs";
import { seedGames } from "../chessmind/seed.mjs";
import { createChessMind } from "../chessmind/service.mjs";
import { attachRooms } from "../rooms.mjs";

const root=fileURLToPath(new URL("../../.data/tests/",import.meta.url));
const pgn='[White "Private Name"]\n[Black "Other Private Name"]\n\n1. e4 {not a training instruction} e5 2. Nf3 Nc6 3. Bb5 a6 *';
function directory(t,close=()=>{}){
  fs.mkdirSync(root,{recursive:true});const folder=fs.mkdtempSync(path.join(root,"chessmind-"));
  t.after(async()=>{await close();const relative=path.relative(root,path.resolve(folder));assert.ok(relative&&!relative.startsWith("..")&&!path.isAbsolute(relative));fs.rmSync(folder,{recursive:true,force:true});});return folder;
}
test("study inputs reject illegal king exposure and castling while PGN removes all identifying fields",()=>{
  assert.throws(()=>studyPosition("8/8/8/8/8/4k3/4R3/4K3 w - - 0 1"));
  assert.throws(()=>studyPosition("4k3/8/8/8/8/8/8/4K3 w K - 0 1"));
  assert.throws(()=>studyPosition(DEFAULT_POSITION+"\ngo infinite"));
  assert.deepEqual(normalizePgn(pgn),{start:DEFAULT_POSITION,moves:["e2e4","e7e5","g1f3","b8c6","f1b5","a7a6"],positions:6});
  assert.throws(()=>normalizePgn("1. e4 e5 2. Ke5 *"));
});
test("study consent defaults off, withdrawals redact data and cannot reactivate an old model source",t=>{
  let store;const folder=directory(t,()=>store?.close());store=openAiStore({filename:path.join(folder,"ai.sqlite")});
  const a=store.create(),b=store.create();assert.equal(store.me(a.id).consent,false);assert.equal(store.resolve("wrong"),null);
  assert.throws(()=>store.contribute(a.id,{pgn,license:"user-authorized",consent:true}));
  store.setConsent(a.id,true);const receipt=store.contribute(a.id,{pgn,license:"user-authorized",consent:true});
  assert.equal(store.contribute(a.id,{pgn,license:"user-authorized",consent:true}).id,receipt.id);
  assert.equal(store.revoke(b.id,receipt.id),false);assert.equal(store.isSourceAllowed(receipt.id),true);
  const exported=JSON.stringify(store.exportTraining());assert.ok(!exported.includes("Private Name")&&!exported.includes("instruction"));
  store.setConsent(a.id,false);assert.equal(store.isSourceAllowed(receipt.id),false);assert.equal(store.exportTraining().length,0);
  store.setConsent(a.id,true);const next=store.contribute(a.id,{pgn,license:"user-authorized",consent:true});
  assert.notEqual(next.id,receipt.id);assert.equal(store.isSourceAllowed(receipt.id),false);
});
test("expired guest training permissions fail closed and private normalized data is pruned",t=>{
  let store;const folder=directory(t,()=>store?.close()),clock={at:1000};store=openAiStore({filename:path.join(folder,"ai.sqlite"),now:()=>clock.at});
  const a=store.create();store.setConsent(a.id,true);const receipt=store.contribute(a.id,{pgn,license:"user-authorized",consent:true});
  clock.at+=31*86400000;assert.equal(store.resolve(a.token),null);assert.equal(store.isSourceAllowed(receipt.id),false);store.prune();assert.deepEqual(store.exportTraining(),[]);
});
test("original neural policy learns reproducibly with disjoint game groups and FENs, and only legal outputs",t=>{
  const folder=directory(t),games=seedGames(18),prepared=prepareGames(games);
  const keys=new Set(prepared.train.map(row=>row.key)),ids=new Set(prepared.train.map(row=>row.gameId));
  assert.ok(prepared.validation.length>0);assert.ok(prepared.validation.every(row=>!keys.has(row.key)&&!ids.has(row.gameId)));
  const {model,report}=trainPolicy(games,{epochs:5});assert.ok(validateModel(model));
  assert.ok(report.trainingLoss.at(-1)<report.trainingLoss[0]);assert.ok(report.metrics.crossEntropy<report.baseline.crossEntropy);
  assert.deepEqual(trainPolicy(games,{epochs:5}).model,model);
  for(const fen of [DEFAULT_POSITION,"4k3/1P6/8/8/8/8/8/4K3 w - - 0 1",prepared.validation[0].fen]){
    const rows=predictPolicy(model,fen),legal=new Set(new Chess(fen).moves({verbose:true}).map(move=>move.lan));
    assert.ok(rows.every(row=>legal.has(row.uci)&&row.probability>=0));assert.ok(Math.abs(rows.reduce((sum,row)=>sum+row.probability,0)-1)<1e-10);
  }
  const card=savePolicy(model,report,{dataRoot:folder});assert.equal(loadActivePolicy({dataRoot:folder}).card.version,card.version);
  assert.equal(loadActivePolicy({dataRoot:folder,isSourceAllowed:()=>false}),null);
  const manifest=JSON.parse(fs.readFileSync(path.join(folder,"active.json")));fs.appendFileSync(path.join(folder,manifest.file)," ");assert.equal(loadActivePolicy({dataRoot:folder}),null);
});
test("Stockfish service verifies complete PVs, side-relative scores and terminal positions",async()=>{
  const result=await analyzePosition(DEFAULT_POSITION,{time:150,depth:10});assert.equal(result.lines.length,3);assert.ok(result.depth>0);
  for(const line of result.lines)assert.deepEqual(legalPv(DEFAULT_POSITION,line.pv.map(move=>move.uci)),line.pv);
  assert.equal(legalPv(DEFAULT_POSITION,["e2e5"]),null);
  const mate="7k/6Q1/5K2/8/8/8/8/8 b - - 0 1";
  assert.deepEqual((await analyzePosition(mate)).lines,[]);
  const controller=new AbortController();controller.abort();await assert.rejects(analyzePosition(DEFAULT_POSITION,{signal:controller.signal}),/cancelled/);
});
test("coaching grounds legal candidate lines, handles terminal positions and supports Bengali",()=>{
  const lines=[{uci:"e2e4",san:"e4",cp:30,pv:[{uci:"e2e4",san:"e4"},{uci:"e7e5",san:"e5"}]}];
  const answer=buildCoaching({fen:DEFAULT_POSITION,lines});assert.equal(answer.provider,"verified-rules");assert.ok(answer.paragraphs.some(p=>p.includes("e4 → e5")));assert.ok(answer.sources.some(row=>row.id==="development"));
  const corrupt=buildCoaching({fen:DEFAULT_POSITION,lines:[{...lines[0],pv:[{uci:"e2e5",san:"magic"}]}]});assert.ok(!JSON.stringify(corrupt).includes("magic"));
  const bn=buildCoaching({fen:DEFAULT_POSITION,locale:"bn",lines});assert.match(bn.headline,/[\u0980-\u09ff]/);
  const terminal=buildCoaching({fen:"7k/6Q1/5K2/8/8/8/8/8 b - - 0 1",terminal:"checkmate"});assert.match(terminal.paragraphs[0],/Checkmate/);
});

async function fixture(t){
  let store,rooms,ai,server;const sockets=[];
  const folder=directory(t,async()=>{
    ai?.close();rooms?.close();sockets.forEach(ws=>ws.terminate());
    if(server?.listening){server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
    store?.close();
  });
  store=openAiStore({filename:path.join(folder,"api.sqlite")});
  ai=createChessMind({store,base:"/test",isPlaying:id=>rooms?.isStudyActive(id),engine:async fen=>({name:"Test engine",depth:4,lines:[{uci:"e2e4",san:"e4",cp:20,pv:[{uci:"e2e4",san:"e4"}]}]})});
  server=http.createServer((req,res)=>{if(!ai.handle(req,res)){res.writeHead(404);res.end();}});
  rooms=attachRooms(server,{identifyRequest:req=>ai.identity(req)?.id});
  server.listen(0,"127.0.0.1");await once(server,"listening");const origin="http://127.0.0.1:"+server.address().port;
  async function request(route,{method="GET",cookie,body,origin:source=origin}={}){
    const response=await fetch(origin+"/test/api/chessmind"+route,{method,headers:{Origin:source,"Content-Type":"application/json",...(cookie?{Cookie:cookie}:{})},...(body!==undefined?{body:JSON.stringify(body)}:{})});
    return {response,value:await response.json()};
  }
  async function session(){const r=await request("/session",{method:"POST",body:{}});return r.response.headers.get("set-cookie").split(";")[0];}
  function connect(cookie){return new Promise((resolve,reject)=>{
    const ws=new WebSocket(origin.replace("http:","ws:")+"/rooms",{headers:{Cookie:cookie,Origin:origin}});sockets.push(ws);
    const buffer=[],waiters=[];
    const next=accept=>new Promise((resolve,reject)=>{
      const index=buffer.findIndex(accept);if(index>=0){resolve(buffer.splice(index,1)[0]);return;}
      const waiter={accept,resolve:msg=>{clearTimeout(timer);resolve(msg);}};
      const timer=setTimeout(()=>{const index=waiters.indexOf(waiter);if(index>=0)waiters.splice(index,1);reject(Error("Room message timed out."));},5000);
      waiters.push(waiter);
    });
    const opened=setTimeout(()=>{ws.terminate();reject(Error("Room connection timed out."));},5000);
    ws.on("message",data=>{const msg=JSON.parse(data);const index=waiters.findIndex(w=>w.accept(msg));if(index>=0)waiters.splice(index,1)[0].resolve(msg);else buffer.push(msg);});
    ws.on("error",error=>{clearTimeout(opened);reject(error);});
    ws.on("open",()=>{clearTimeout(opened);resolve({ws,next,send:msg=>ws.send(JSON.stringify(msg))});});
  });}
  return {request,session,connect};
}
test("study gateway isolates jobs, rejects hostile origins and validates task inputs",async t=>{
  const h=await fixture(t),a=await h.session(),b=await h.session();
  assert.equal((await h.request("/session",{method:"POST",body:{},origin:"https://elsewhere.example"})).response.status,403);
  assert.equal((await h.request("/me")).response.status,401);
  assert.equal((await h.request("/analyze",{method:"POST",cookie:a,body:{fen:DEFAULT_POSITION+"\nquit",locale:"en",intent:"explain"}})).response.status,400);
  const job=await h.request("/analyze",{method:"POST",cookie:a,body:{fen:DEFAULT_POSITION,locale:"bn",intent:"explain"}});assert.equal(job.response.status,202);
  assert.equal((await h.request("/jobs/"+job.value.id,{cookie:b})).response.status,404);
  const completed=await h.request("/jobs/"+job.value.id,{cookie:a});assert.equal(completed.value.status,"completed");assert.equal(completed.value.result.fen,DEFAULT_POSITION);
  assert.match(completed.value.result.coaching.headline,/[\u0980-\u09ff]/);
});
test("server blocks live-game study and result retrieval using the actual seat identity",async t=>{
  const h=await fixture(t),cookie=await h.session();
  const job=await h.request("/analyze",{method:"POST",cookie,body:{fen:DEFAULT_POSITION,locale:"en",intent:"plan"}});
  const player=await h.connect(cookie);await player.next(m=>m.kind==="ready");player.send({kind:"create",minutes:0,name:"Player",side:"w"});await player.next(m=>m.kind==="seat");
  assert.equal((await h.request("/analyze",{method:"POST",cookie,body:{fen:DEFAULT_POSITION,locale:"en",intent:"explain"}})).response.status,403);
  assert.equal((await h.request("/jobs/"+job.value.id,{cookie})).response.status,403);
  player.send({kind:"leave"});await player.next(m=>m.kind==="left");
  assert.equal((await h.request("/jobs/"+job.value.id,{cookie})).response.status,200);
});
test("HTTP contribution permissions remain private across guest identities",async t=>{
  const h=await fixture(t),a=await h.session(),b=await h.session();
  const body={pgn,license:"user-authorized",consent:true};
  assert.equal((await h.request("/contributions",{method:"POST",cookie:a,body})).response.status,400);
  await h.request("/consent",{method:"POST",cookie:a,body:{enabled:true}});
  const added=await h.request("/contributions",{method:"POST",cookie:a,body});assert.equal(added.response.status,201);
  assert.equal((await h.request("/contributions/"+encodeURIComponent(added.value.id),{method:"DELETE",cookie:b})).response.status,404);
  assert.deepEqual((await h.request("/contributions",{cookie:b})).value.items,[]);
  await h.request("/consent",{method:"POST",cookie:a,body:{enabled:false}});
  assert.deepEqual((await h.request("/contributions",{cookie:a})).value.items,[]);
});
