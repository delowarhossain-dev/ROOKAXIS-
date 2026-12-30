import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { fork } from "node:child_process";
import { once } from "node:events";
import WebSocket from "ws";
import * as sqlite from "node:sqlite";
import { attachRooms } from "../rooms.mjs";
import { openRoomStore, roomDatabasePath } from "../room-store.mjs";
import { restoreRoom } from "../room-state.mjs";

const Database=sqlite.Database??sqlite.DatabaseSync;
const root=fileURLToPath(new URL("../../",import.meta.url));
const testRoot=path.join(root,".data","tests");

async function client(port){
  const ws=new WebSocket("ws://127.0.0.1:"+port+"/rooms"),buffer=[],waiters=[],messages=[];
  ws.on("message",data=>{
    const msg=JSON.parse(data);messages.push(msg);
    const i=waiters.findIndex(item=>item.accept(msg));
    if(i<0)buffer.push(msg);
    else{const [item]=waiters.splice(i,1);clearTimeout(item.timer);item.resolve(msg);}
  });
  const next=(accept=()=>true)=>new Promise((resolve,reject)=>{
    const i=buffer.findIndex(accept);
    if(i>=0)return resolve(buffer.splice(i,1)[0]);
    const item={accept,resolve,timer:setTimeout(()=>{waiters.splice(waiters.indexOf(item),1);reject(Error("Missing room reply: "+JSON.stringify(buffer)));},2500)};
    waiters.push(item);
  });
  await once(ws,"open");const ready=await next(m=>m.kind==="ready");
  return {ws,next,messages,ready,send:msg=>ws.send(JSON.stringify(msg)),state:accept=>next(m=>m.kind==="position"&&(!accept||accept(m.state))).then(m=>m.state)};
}

function fixture(t){
  fs.mkdirSync(testRoot,{recursive:true});
  const directory=fs.mkdtempSync(path.join(testRoot,"rooms-"));
  const filename=path.join(directory,"state.sqlite"),clock={value:100000},all=[];
  t.after(async()=>{
    for(const h of all)await h.close();
    const target=path.resolve(directory),relative=path.relative(path.resolve(testRoot),target);
    assert.ok(relative&&!relative.startsWith("..")&&!path.isAbsolute(relative),"Cleanup stays in website/.data/tests");
    fs.rmSync(target,{recursive:true,force:true});
  });
  async function start(options={}){
    const server=http.createServer(),clients=[],faults=[];
    const storage=openRoomStore({filename,now:()=>clock.value});
    const rooms=attachRooms(server,{now:()=>clock.value,storage,onStorageError:e=>faults.push(e.message),...options});
    let closed=false;
    server.listen(0,"127.0.0.1");await once(server,"listening");
    const h={storage,rooms,faults,
      connect:async()=>{const c=await client(server.address().port);clients.push(c);return c;},
      advance:ms=>{clock.value+=ms;rooms.tick();},
      close:async()=>{if(closed)return;closed=true;rooms.close();for(const c of clients)c.ws.terminate();await new Promise(resolve=>server.close(resolve));}
    };
    all.push(h);return h;
  }
  return {start,filename,clock};
}

async function pair(h,minutes=0){
  const white=await h.connect(),black=await h.connect();
  assert.equal(white.ready.durable,true);
  white.send({kind:"create",name:"One",side:"w",minutes});
  const seat=await white.next(m=>m.kind==="seat");await white.state();
  black.send({kind:"join",code:seat.code,name:"Two"});
  const other=await black.next(m=>m.kind==="seat");
  await white.state(s=>s.active);await black.state(s=>s.active);
  return {white,black,seat,other};
}
async function resume(h,ticket){
  const c=await h.connect();c.send({kind:"resume",code:ticket.code,key:ticket.key});
  const seat=await c.next(m=>m.kind==="seat");return {c,seat,state:await c.state()};
}
async function move(c,viewer,uci,ply,round=1){
  c.send({kind:"move",uci,ply,round});return viewer.state(s=>s.round===round&&s.moves.length===ply+1);
}

test("durable rooms restore legal history, original keys and elapsed increment clocks",async t=>{
  const f=fixture(t),h=await f.start(),p=await pair(h,3);
  h.advance(3000);await move(p.white,p.black,"e2e4",0);
  await h.close();f.clock.value+=5000;
  const next=await f.start(),a=await resume(next,p.seat),b=await resume(next,p.other);
  assert.equal(a.seat.side,"w");assert.equal(b.seat.side,"b");
  assert.deepEqual(a.state.moves,["e2e4"]);
  assert.equal(a.state.clock.w,179000);assert.equal(a.state.clock.b,175000);
  assert.equal(a.state.recoveredAt,f.clock.value);
  const moved=await move(b.c,a.c,"e7e5",1);
  assert.equal(moved.clock.b,177000);
  const intruder=await next.connect();intruder.send({kind:"resume",code:p.seat.code,key:"wrong"});
  assert.equal((await intruder.next(m=>m.kind==="error")).code,"missing");
  intruder.send({kind:"watch",code:p.seat.code});await intruder.next(m=>m.kind==="seat");
  const watched=await intruder.state();assert.equal(watched.moves.length,2);
  intruder.send({kind:"move",uci:"g1f3",ply:2,round:1});assert.equal((await intruder.next(m=>m.kind==="error")).code,"watch");
  intruder.send({kind:"history"});const archived=await intruder.next(m=>m.kind==="history");
  const publicData=JSON.stringify([watched,archived]);
  assert.ok(!publicData.includes(p.seat.key)&&!publicData.includes(p.other.key));
});

test("replay recovery retains threefold repetition and immutable completed round history",async t=>{
  const f=fixture(t),h=await f.start(),p=await pair(h);
  const cycle=["g1f3","g8f6","f3g1","f6g8"];
  for(let i=0;i<6;i++)await move(i%2?p.black:p.white,p.white,cycle[i%4],i);
  await h.close();f.clock.value+=1000;
  const next=await f.start(),a=await resume(next,p.seat),b=await resume(next,p.other);
  await move(a.c,a.c,"f3g1",6);const finished=await move(b.c,a.c,"f6g8",7);
  assert.deepEqual(finished.ended,{winner:null,reason:"repetition"});assert.equal(finished.historyCount,1);
  a.c.send({kind:"again"});await b.c.state(s=>s.again==="w");
  b.c.send({kind:"again"});const swapped=await a.c.next(m=>m.kind==="seat");assert.equal(swapped.side,"b");
  await a.c.state(s=>s.round===2);await b.c.next(m=>m.kind==="seat");await b.c.state(s=>s.round===2);
  b.c.send({kind:"history"});const archive=await b.c.next(m=>m.kind==="history");
  assert.equal(archive.games.length,1);assert.equal(archive.games[0].game.moves.length,8);assert.equal(archive.games[0].game.white,"One");
  await next.close();f.clock.value+=1000;
  const third=await f.start(),restored=await resume(third,p.seat);
  assert.equal(restored.seat.side,"b");assert.equal(restored.state.round,2);assert.equal(restored.state.players.w,"Two");
  restored.c.send({kind:"history"});assert.deepEqual((await restored.c.next(m=>m.kind==="history")).games,archive.games);
});

test("finished games stay finished across restart and history is limited to twenty rounds",async t=>{
  const f=fixture(t),h=await f.start();let p=await pair(h);
  for(let round=1;round<=22;round++){
    p.white.send({kind:"resign"});await p.white.state(s=>s.round===round&&!!s.ended);await p.black.state(s=>s.round===round&&!!s.ended);
    if(round===22)break;
    p.white.send({kind:"again"});await p.black.state(s=>!!s.again);
    p.black.send({kind:"again"});await p.white.next(m=>m.kind==="seat");await p.black.next(m=>m.kind==="seat");
    await p.white.state(s=>s.round===round+1);await p.black.state(s=>s.round===round+1);
  }
  await h.close();const next=await f.start(),a=await resume(next,p.seat);
  assert.equal(a.state.ended.reason,"resign");assert.equal(a.state.historyCount,20);
  a.c.send({kind:"move",uci:"e2e4",ply:0,round:22});assert.equal((await a.c.next(m=>m.kind==="error")).code,"finished");
  a.c.send({kind:"history"});const {games}=await a.c.next(m=>m.kind==="history");
  assert.equal(games.length,20);assert.equal(games[0].round,22);assert.equal(games.at(-1).round,3);
});

test("restart does not renew disconnected grace; the earliest deadline determines result",async t=>{
  const f=fixture(t),h=await f.start({disconnectMs:1000}),p=await pair(h,1);
  p.white.ws.close();await p.black.state(s=>!s.here.w);
  f.clock.value+=600;await h.close();
  let next=await f.start({disconnectMs:1000});
  f.clock.value+=200;await next.close();
  f.clock.value+=300;next=await f.start({disconnectMs:1000});
  const a=await resume(next,p.other);
  assert.deepEqual(a.state.ended,{reason:"abandoned",winner:null});
  assert.equal(next.storage.history(p.seat.code)[0].finished,101000);
});

test("clock flags during downtime take precedence over a later disconnect deadline",async t=>{
  const f=fixture(t),h=await f.start(),p=await pair(h,1);
  h.advance(59000);await h.close();f.clock.value+=2000;
  const next=await f.start(),a=await resume(next,p.seat);
  assert.deepEqual(a.state.ended,{reason:"time",winner:"b"});assert.equal(a.state.clock.w,0);
});

test("waiting and finished room expiry survive restart; completed archive retention is bounded",async t=>{
  const f=fixture(t),h=await f.start({waitingMs:1000,finishedMs:1000}),p=await pair(h);
  p.white.send({kind:"resign"});await p.white.state(s=>!!s.ended);
  const waiting=await h.connect();waiting.send({kind:"create",minutes:0,side:"w"});const ticket=await waiting.next(m=>m.kind==="seat");await waiting.state();
  await h.close();f.clock.value+=1100;
  const next=await f.start({waitingMs:1000,finishedMs:1000});assert.deepEqual(next.storage.load(),[]);
  const c=await next.connect();c.send({kind:"resume",...ticket});assert.equal((await c.next(m=>m.kind==="error")).code,"missing");
  assert.equal(next.storage.history(p.seat.code).length,1);
  c.send({kind:"history",code:p.seat.code});const archive=await c.next(m=>m.kind==="history");
  assert.equal(archive.games[0].game.ended.reason,"resign");
  assert.ok(!JSON.stringify(archive).includes(p.seat.key));
  c.send({kind:"history",code:{bad:"input"}});assert.equal((await c.next(m=>m.kind==="error")).code,"missing");
  c.send({kind:"create",minutes:{valueOf:1,toString:1}});assert.equal((await c.next(m=>m.kind==="error")).code,"timing");
  assert.deepEqual(next.faults,[]);
  f.clock.value+=8*86400000;next.storage.prune();assert.deepEqual(next.storage.history(p.seat.code),[]);
});

test("a failed completed-game transaction rolls back both snapshot and archive",async t=>{
  const f=fixture(t),h=await f.start(),p=await pair(h);
  await move(p.white,p.black,"e2e4",0);
  const db=new Database(f.filename);
  db.exec("CREATE TRIGGER fail_archive BEFORE INSERT ON room_games BEGIN SELECT RAISE(ABORT,'simulated archive failure'); END");
  db.close();
  p.black.send({kind:"resign"});assert.equal((await p.black.next(m=>m.kind==="error")).code,"storage");
  await once(p.black.ws,"close");
  assert.equal(h.storage.load()[0].state.ended,null);assert.equal(h.storage.history(p.seat.code).length,0);
  assert.ok(!p.black.messages.some(m=>m.kind==="position"&&m.state.ended));
});

test("database lease rejects competing owners and fences stale writers after takeover",async t=>{
  const f=fixture(t),now=()=>f.clock.value;
  const first=openRoomStore({filename:f.filename,now,leaseMs:1000});
  try{
    assert.throws(()=>openRoomStore({filename:f.filename,now,leaseMs:1000}),/another running server/);
    f.clock.value+=1001;const second=openRoomStore({filename:f.filename,now,leaseMs:1000});
    try{assert.equal(second.previousHeartbeat,100000);assert.throws(()=>first.heartbeat(),/ownership was lost/);first.close();second.heartbeat();}
    finally{second.close();}
  }finally{first.close();}
  assert.throws(()=>roomDatabasePath("../public/exposed.sqlite"),/inside website/);
});

test("malformed moves or a mismatched room key refuse startup without erasing data",async t=>{
  const f=fixture(t),h=await f.start(),p=await pair(h);
  await h.close();
  const db=new Database(f.filename),row=db.prepare("SELECT state FROM rooms WHERE code=?").get(p.seat.code),state=JSON.parse(row.state);
  state.moves=["e2e5"];db.prepare("UPDATE rooms SET state=? WHERE code=?").run(JSON.stringify(state),p.seat.code);db.close();
  const storage=openRoomStore({filename:f.filename,now:()=>f.clock.value}),server=http.createServer();
  assert.throws(()=>attachRooms(server,{storage,now:()=>f.clock.value}),/Invalid saved room/);
  const check=new Database(f.filename);assert.equal(JSON.parse(check.prepare("SELECT state FROM rooms").get().state).moves[0],"e2e5");check.close();
  const bad={...state,moves:[]};assert.throws(()=>restoreRoom(bad,{code:"ABCDEFGH",at:f.clock.value}),/Invalid saved room/);
});

test("storage failure cannot acknowledge a new seat or a move; confirmed state remains on disk",async t=>{
  const f=fixture(t),h=await f.start(),p=await pair(h);
  const original=h.storage.save;h.storage.save=()=>{throw Error("simulated disk full");};
  p.white.send({kind:"move",uci:"e2e4",ply:0,round:1});assert.equal((await p.white.next(m=>m.kind==="error")).code,"storage");
  await once(p.white.ws,"close");assert.ok(!p.white.messages.some(m=>m.kind==="position"&&m.state.moves.length===1));
  assert.deepEqual(h.storage.load()[0].state.moves,[]);assert.deepEqual(h.faults,["simulated disk full"]);
  h.storage.save=original;await h.close();f.clock.value+=16000;
  const next=await f.start();next.storage.save=()=>{throw Error("unwritable");};
  const newcomer=await next.connect();newcomer.send({kind:"create",minutes:0});
  assert.equal((await newcomer.next(m=>m.kind==="error")).code,"storage");await once(newcomer.ws,"close");
  assert.ok(!newcomer.messages.some(m=>m.kind==="seat"));
});

test("a killed process recovers its last acknowledged move from SQLite WAL",async t=>{
  const f=fixture(t),fixtureFile=fileURLToPath(new URL("./fixtures/room-process.mjs",import.meta.url));
  const child=fork(fixtureFile,[f.filename],{cwd:root,stdio:["ignore","pipe","pipe","ipc"],windowsHide:true});
  let stderr="";child.stderr.on("data",chunk=>stderr+=chunk);
  t.after(()=>{if(child.exitCode===null)child.kill("SIGKILL");});
  const ready=await Promise.race([once(child,"message"),once(child,"exit").then(()=>{throw Error(stderr);})]);
  const white=await client(ready[0].port),black=await client(ready[0].port);
  t.after(()=>{white.ws.terminate();black.ws.terminate();});
  white.send({kind:"create",side:"w",minutes:3});const seat=await white.next(m=>m.kind==="seat");await white.state();
  black.send({kind:"join",code:seat.code});await black.next(m=>m.kind==="seat");await white.state(s=>s.active);await black.state(s=>s.active);
  await move(white,black,"e2e4",0);
  const died=once(child,"exit");child.kill("SIGKILL");await died;
  // Crash takeover begins after the prior owner's 15-second lease expires.
  f.clock.value+=16000;
  const restored=await f.start(),a=await resume(restored,seat);
  assert.deepEqual(a.state.moves,["e2e4"]);assert.equal(a.state.clock.b,164000);
  assert.equal(a.state.awayUntil.b,190000);
});
