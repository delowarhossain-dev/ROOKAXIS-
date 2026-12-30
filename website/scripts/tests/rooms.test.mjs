import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { once } from "node:events";
import WebSocket from "ws";
import { attachRooms } from "../rooms.mjs";

async function harness(){
  let time=100000;
  const server=http.createServer((req,res)=>{res.writeHead(404);res.end();});
  const rooms=attachRooms(server,{now:()=>time,disconnectMs:1000,waitingMs:4000,idleMs:9000,finishedMs:3000});
  server.listen(0,"127.0.0.1");await once(server,"listening");
  const clients=[];
  async function connect(){
    const ws=new WebSocket("ws://127.0.0.1:"+server.address().port+"/rooms");
    const buffer=[],waiters=[];
    ws.on("message",data=>{
      const message=JSON.parse(data.toString());
      const i=waiters.findIndex(wait=>wait.accept(message));
      if(i>=0){const [wait]=waiters.splice(i,1);clearTimeout(wait.timer);wait.resolve(message);}
      else buffer.push(message);
    });
    const next=(accept=()=>true)=>new Promise((resolve,reject)=>{
      const index=buffer.findIndex(accept);
      if(index>=0)return resolve(buffer.splice(index,1)[0]);
      const item={accept,resolve,timer:setTimeout(()=>{waiters.splice(waiters.indexOf(item),1);reject(Error("Expected room message, queued "+JSON.stringify(buffer)));},2500)};
      waiters.push(item);
    });
    await once(ws,"open");
    const client={ws,next,send:message=>ws.send(JSON.stringify(message)),state:accept=>next(m=>m.kind==="position"&&(!accept||accept(m.state))).then(m=>m.state)};
    clients.push(client);
    await next(m=>m.kind==="ready");
    return client;
  }
  return {server,rooms,connect,advance:ms=>{time+=ms;rooms.tick();},close:async()=>{
    for(const c of clients)c.ws.terminate();
    rooms.close();
    await new Promise(resolve=>server.close(resolve));
  }};
}
async function pair(h,minutes=0){
  const white=await h.connect(),black=await h.connect();
  white.send({kind:"create",name:"One",side:"w",minutes});
  const seat=await white.next(m=>m.kind==="seat");
  await white.state();
  black.send({kind:"join",code:seat.code,name:"Two"});
  const other=await black.next(m=>m.kind==="seat");
  await white.state(s=>s.active);await black.state(s=>s.active);
  return {white,black,seat,other};
}
test("server controls turn, legal moves and spectator access",async()=>{
  const h=await harness();
  try{
    const {white,black,seat}=await pair(h);
    const viewer=await h.connect();
    viewer.send({kind:"watch",code:seat.code});
    assert.equal((await viewer.next(m=>m.kind==="seat")).side,null);
    await viewer.state(s=>s.spectators===1);
    black.send({kind:"move",uci:"e7e5",ply:0,round:1});
    assert.equal((await black.next(m=>m.kind==="error")).code,"turn");
    white.send({kind:"move",uci:"e2e5",ply:0,round:1});
    assert.equal((await white.next(m=>m.kind==="error")).code,"move");
    white.send({kind:"move",uci:"e2e4",ply:0,round:1});
    assert.deepEqual((await viewer.state(s=>s.moves.length===1)).moves,["e2e4"]);
    white.send({kind:"move",uci:"d2d4",ply:1,round:1});
    assert.equal((await white.next(m=>m.kind==="error")).code,"turn");
    viewer.send({kind:"resign"});
    assert.equal((await viewer.next(m=>m.kind==="error")).code,"watch");
    black.send({kind:"move",uci:"e7e5",ply:0,round:1});
    assert.equal((await black.next(m=>m.kind==="error")).code,"turn");
    black.send({kind:"move",uci:"e7e5",ply:1,round:1});
    assert.deepEqual((await viewer.state(s=>s.moves.length===2)).moves,["e2e4","e7e5"]);
  }finally{await h.close();}
});
test("draw agreement and rematch reset the board and swap seats",async()=>{
  const h=await harness();
  try{
    const {white,black}=await pair(h,3);
    white.send({kind:"draw"});
    assert.equal((await black.state(s=>s.draw==="w")).ended,null);
    black.send({kind:"draw"});
    assert.deepEqual((await white.state(s=>!!s.ended)).ended,{winner:null,reason:"agreed"});
    white.send({kind:"again"});
    await black.state(s=>s.again==="w");
    black.send({kind:"again"});
    const seat=await white.next(m=>m.kind==="seat");
    assert.equal(seat.side,"b");
    const state=await white.state(s=>s.round===2);
    assert.deepEqual(state.moves,[]);
    assert.equal(state.ended,null);
    assert.equal(state.clock.w,180000);
    assert.equal(state.players.w,"Two");
  }finally{await h.close();}
});
test("reconnect requires the seat key and replaces the earlier connection",async()=>{
  const h=await harness();
  try{
    const {white,black,seat}=await pair(h);
    const intruder=await h.connect();
    intruder.send({kind:"resume",code:seat.code,key:"wrong"});
    assert.equal((await intruder.next(m=>m.kind==="error")).code,"missing");
    const restored=await h.connect();
    restored.send({kind:"resume",code:seat.code,key:seat.key});
    assert.equal((await restored.next(m=>m.kind==="seat")).side,"w");
    assert.equal((await white.next(m=>m.kind==="replaced")).kind,"replaced");
    restored.ws.close();
    await black.state(s=>s.here.w===false);
    h.advance(1001);
    assert.deepEqual((await black.state(s=>!!s.ended)).ended,{reason:"abandoned",winner:"b"});
  }finally{await h.close();}
});
test("clock expiry is authoritative and increment is applied to legal moves",async()=>{
  const h=await harness();
  try{
    const {white,black}=await pair(h,3);
    h.advance(3000);
    white.send({kind:"move",uci:"e2e4",ply:0,round:1});
    const moved=await black.state(s=>s.moves.length===1);
    assert.equal(moved.clock.w,179000);
    assert.equal(moved.clock.b,180000);
    h.advance(180000);
    const timed=await white.state(s=>!!s.ended);
    assert.deepEqual(timed.ended,{reason:"time",winner:"w"});
    assert.equal(timed.clock.b,0);
    black.send({kind:"move",uci:"e7e5",ply:1,round:1});
    assert.equal((await black.next(m=>m.kind==="error")).code,"finished");
  }finally{await h.close();}
});
test("quick match pairs matching controls and expired waiting rooms disappear",async()=>{
  const h=await harness();
  try{
    const first=await h.connect(),second=await h.connect(),third=await h.connect();
    first.send({kind:"quick",minutes:5,name:"First"});
    const a=await first.next(m=>m.kind==="seat");await first.state();
    second.send({kind:"quick",minutes:1,name:"Second"});
    const b=await second.next(m=>m.kind==="seat");await second.state();
    assert.notEqual(a.code,b.code);
    third.send({kind:"quick",minutes:5,name:"Third"});
    const c=await third.next(m=>m.kind==="seat");
    assert.equal(a.code,c.code);
    const joined=await first.state(s=>s.active);
    assert.equal(joined.quick,true);
    h.advance(4001);
    assert.equal((await second.next(m=>m.kind==="expired")).kind,"expired");
  }finally{await h.close();}
});
test("checkmate is recognized from moves and finished games reject further moves",async()=>{
  const h=await harness();
  try{
    const {white,black}=await pair(h);
    for(const [i,uci] of ["f2f3","e7e5","g2g4","d8h4"].entries()){
      const player=i%2?black:white;
      player.send({kind:"move",uci,ply:i,round:1});
      await white.state(s=>s.moves.length===i+1);
    }
    const final=await black.state(s=>!!s.ended);
    assert.deepEqual(final.ended,{winner:"b",reason:"mate"});
    white.send({kind:"move",uci:"a2a3",ply:4,round:1});
    assert.equal((await white.next(m=>m.kind==="error")).code,"finished");
  }finally{await h.close();}
});
