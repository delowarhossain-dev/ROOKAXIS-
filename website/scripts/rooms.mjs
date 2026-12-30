import { WebSocket, WebSocketServer } from "ws";
import { randomBytes, randomInt } from "node:crypto";
import { Chess } from "chess.js";
import { archivedRound, boardResult, cleanName, controls, restoreRoom, serializeRoom, validateArchive } from "./room-state.mjs";

const opposite=side=>side==="w"?"b":"w";
const alphabet="ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const newCode=()=>Array.from({length:8},()=>alphabet[randomInt(alphabet.length)]).join("");
const send=(socket,data)=>{if(socket?.readyState===WebSocket.OPEN)socket.send(JSON.stringify(data));};
const error=(socket,code)=>send(socket,{kind:"error",code});

/** Casual chess rooms. The server owns seats, game and clock.
 * Invite links contain a room code only. Reconnect keys stay in each tab. */
export function attachRooms(server,{
  path="/rooms", now=Date.now,disconnectMs=90000,waitingMs=1800000,idleMs=7200000,finishedMs=86400000,
  storage=null,onStorageError=error=>console.error("Room storage unavailable:",error.message),identifyRequest=null,
  origins=(process.env.ROOM_ORIGINS||"").split(",").map(v=>v.trim()).filter(Boolean)
}={}){
  const sockets=new WebSocketServer({noServer:true,maxPayload:2048,perMessageDeflate:false});
  const rooms=new Map(),peers=new WeakMap(),studyIdentities=new WeakMap();
  let closed=false,unhealthy=false;
  function unavailable(cause){
    if(unhealthy)return;
    unhealthy=true;onStorageError(cause);
    for(const socket of sockets.clients){error(socket,"storage");socket.close(1011,"Room storage unavailable");}
  }
  function persist(room){
    if(unhealthy)throw Error("Room storage unavailable");
    if(storage)room.historyCount=storage.save(serializeRoom(room),room.ended?archivedRound(room):null);
    else if(room.ended&&!room.history.some(item=>item.round===room.round)){
      room.history.unshift(archivedRound(room));room.history=room.history.slice(0,20);room.historyCount=room.history.length;
    }
  }
  function upgrade(request,socket,head){
    if(closed||unhealthy){socket.write("HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\n\r\n");socket.destroy();return;}
    if(request.url?.split("?")[0]!==path){socket.destroy();return;}
    const origin=request.headers.origin,host=request.headers.host;
    if(origin&&!(origins.includes(origin)||origin==="http://"+host||origin==="https://"+host)){
      socket.write("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n");socket.destroy();return;
    }
    sockets.handleUpgrade(request,socket,head,ws=>sockets.emit("connection",ws,request));
  }
  server.on("upgrade",upgrade);
  function snapshot(room,at){
    const {w,b}=room.seats;
    const active=!!w&&!!b&&!room.ended;
    const turn=room.board.turn(),clock={...room.clock};
    if(active&&room.timing.minutes)clock[turn]=Math.max(0,clock[turn]-Math.max(0,at-clock.at));
    clock.at=at;
    return {code:room.code,quick:room.quick,created:room.created,round:room.round,
      players:{w:w?.name??null,b:b?.name??null},here:{w:!!w?.socket,b:!!b?.socket},
      awayUntil:{w:w&&w.lost!==null?w.lost+disconnectMs:null,b:b&&b.lost!==null?b.lost+disconnectMs:null},
      timing:room.timing,moves:room.moves,active,ended:room.ended,clock,
      draw:room.draw,again:room.again,spectators:room.observers.size,serverTime:at,
      durable:!!storage,recoveredAt:room.recoveredAt,historyCount:room.historyCount};
  }
  const publish=(room,at=now(),save=true)=>{
    if(save)persist(room);
    const msg={kind:"position",state:snapshot(room,at)};
    send(room.seats.w?.socket,msg);send(room.seats.b?.socket,msg);
    for(const ws of room.observers)send(ws,msg);
  };
  function finish(room,ended,at){
    if(room.ended)return;
    room.clock=snapshot(room,at).clock;
    room.ended=ended;room.changed=at;room.finished=at;room.draw=null;
    publish(room,at);
  }
  function endIfNeeded(room,at){
    const {w,b}=room.seats;
    if(room.ended||!w||!b)return false;
    const turn=room.board.turn();
    const flagAt=room.timing.minutes?room.clock.at+room.clock[turn]:Infinity;
    const deadlines=["w","b"].map(side=>({side,at:room.seats[side].lost===null?Infinity:room.seats[side].lost+disconnectMs})).sort((a,b)=>a.at-b.at);
    if(flagAt<=at&&flagAt<=deadlines[0].at){
      const side=opposite(turn);
      const pieces=room.board.board().flat().filter(piece=>piece?.color===side&&piece.type!=="k");
      const bareKing=room.board.board().flat().every(piece=>!piece||piece.color===side||piece.type==="k");
      const loneMinor=pieces.length===1&&["b","n"].includes(pieces[0].type);
      const force=pieces.length&&!room.board.isInsufficientMaterial()&&!(bareKing&&loneMinor);
      finish(room,{reason:"time",winner:force?side:null},room.clock.at+room.clock[turn]);return true;
    }
    if(deadlines[0].at<=at){
      const {side,at:deadline}=deadlines[0],other=room.seats[opposite(side)];
      const present=other.lost===null||other.lost>deadline;
      finish(room,{reason:"abandoned",winner:present?opposite(side):null},deadline);return true;
    }
    return false;
  }
  function unlink(room){
    storage?.remove(room.code);
    for(const socket of [room.seats.w?.socket,room.seats.b?.socket,...room.observers]){
      if(!socket)continue;
      peers.delete(socket);send(socket,{kind:"expired"});
    }
    rooms.delete(room.code);
  }
  function release(socket,explicit=false){
    if(closed||unhealthy)return;
    const peer=peers.get(socket);
    if(!peer)return;
    peers.delete(socket);
    const {room,side}=peer;
    if(!side){room.observers.delete(socket);publish(room,now(),false);return;}
    const slot=room.seats[side];
    if(slot?.socket!==socket)return;
    const at=now();
    if(explicit&&!room.ended){
      if(!room.seats[opposite(side)]){unlink(room);return;}
      if(!endIfNeeded(room,at))finish(room,{winner:opposite(side),reason:"resign"},at);
    }
    slot.socket=null;slot.lost=at;
    if(!room.ended&&room.quick&&!room.seats[opposite(side)]){unlink(room);return;}
    publish(room,at);
  }
  function seat(room,side,socket,name,rejoin=false){
    const at=now();
    const replaced=rejoin?room.seats[side].socket:null;
    if(!rejoin){
      room.seats[side]={socket,name:name||(side==="w"?"White":"Black"),key:randomBytes(24).toString("hex"),lost:null,...(studyIdentities.get(socket)?{studyIdentity:studyIdentities.get(socket)}:{})};
      room.clock.at=at;
    }
    const place=room.seats[side];
    if(rejoin){
      place.socket=socket;place.lost=null;
      if(studyIdentities.get(socket))place.studyIdentity=studyIdentities.get(socket);
    }
    room.changed=at;peers.set(socket,{room,side});
    persist(room);
    if(replaced&&replaced!==socket){peers.delete(replaced);send(replaced,{kind:"replaced"});replaced.close();}
    send(socket,{kind:"seat",code:room.code,side,key:place.key});
    publish(room,at,false);
  }
  function create(socket,msg){
    if(identifyRequest&&!studyIdentities.get(socket))return error(socket,"session");
    const minutes=msg.minutes;
    if(!controls.has(minutes))return error(socket,"timing");
    const quick=msg.kind==="quick";
    if(quick){
      for(const room of rooms.values()){
        if(!room.quick||room.ended||room.timing.minutes!==minutes||!!room.seats.w===!!room.seats.b)continue;
        const side=room.seats.w?"b":"w";
        if(room.seats[opposite(side)].socket)return seat(room,side,socket,cleanName(msg.name));
      }
    }
    if(rooms.size>=1000)return error(socket,"busy");
    let code=newCode();
    while(rooms.has(code)||storage?.count(code))code=newCode();
    const at=now(),time=minutes*60000;
    const room={code,created:at,changed:at,quick,round:1,board:new Chess(),moves:[],timing:{minutes,bonus:controls.get(minutes)},
      clock:{w:time,b:time,at},seats:{w:null,b:null},observers:new Set(),ended:null,finished:null,draw:null,again:null,
      recoveredAt:null,historyCount:0,history:[]};
    rooms.set(code,room);
    const side=!quick&&["w","b"].includes(msg.side)?msg.side:randomInt(2)?"w":"b";
    seat(room,side,socket,cleanName(msg.name));
  }
  function enter(socket,msg){
    if(identifyRequest&&msg.kind!=="watch"&&!studyIdentities.get(socket))return error(socket,"session");
    const room=rooms.get(msg.code);
    if(!room)return error(socket,"missing");
    if(expire(room,now()))return error(socket,"missing");
    if(msg.kind==="resume"){
      const side=["w","b"].find(s=>room.seats[s]&&room.seats[s].key===msg.key);
      if(!side)return error(socket,"missing");
      return seat(room,side,socket,"",true);
    }
    if(msg.kind==="watch"){
      if(room.observers.size>=32)return error(socket,"full");
      room.observers.add(socket);peers.set(socket,{room,side:null});
      send(socket,{kind:"seat",side:null,code:room.code});publish(room,now(),false);return;
    }
    if(room.ended||room.seats.w&&room.seats.b)return error(socket,"full");
    const side=room.seats.w?"b":"w";
    if(!room.seats[opposite(side)]?.socket)return error(socket,"away");
    seat(room,side,socket,cleanName(msg.name));
  }
  function command(socket,msg){
    if(closed||unhealthy)return error(socket,"storage");
    const peer=peers.get(socket);
    if(msg.kind==="leave"){release(socket,true);send(socket,{kind:"left"});return;}
    if(msg.kind==="history"){
      const code=peer?.room.code??msg.code;
      if(typeof code!=="string"||!/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$/.test(code))return error(socket,"missing");
      const records=storage?storage.history(code):rooms.get(code)?.history;
      if(!peer&&!records?.length)return error(socket,"missing");
      send(socket,{kind:"history",code,games:(records||[]).map(validateArchive)});return;
    }
    if(!peer){
      if(msg.kind==="create"||msg.kind==="quick")return create(socket,msg);
      if(["join","watch","resume"].includes(msg.kind))return enter(socket,msg);
      return error(socket,"missing");
    }
    const {room,side}=peer;
    if(!side)return error(socket,"watch");
    const at=now();
    if(endIfNeeded(room,at))return;
    const other=opposite(side);
    if(!room.seats[other])return error(socket,"waiting");
    if(room.ended){
      if(msg.kind!=="again")return error(socket,"finished");
      if(!room.seats[other].socket)return error(socket,"away");
      if(room.again===other){
        const initial=room.timing.minutes*60000;
        room.board=new Chess();room.moves=[];room.ended=null;room.finished=null;room.again=null;room.created=at;room.recoveredAt=null;
        room.clock={w:initial,b:initial,at};room.round++;
        [room.seats.w,room.seats.b]=[room.seats.b,room.seats.w];
        room.changed=at;persist(room);
        for(const s of ["w","b"]){
          const place=room.seats[s];
          peers.set(place.socket,{room,side:s});
          send(place.socket,{kind:"seat",side:s,code:room.code,key:place.key});
        }
      }else room.again=room.again===side?null:side;
      room.changed=at;publish(room,at);return;
    }
    if(msg.kind==="resign")return finish(room,{winner:other,reason:"resign"},at);
    if(msg.kind==="draw"){
      if(room.draw===other)return finish(room,{winner:null,reason:"agreed"},at);
      room.draw=room.draw===side?null:side;
    }else if(msg.kind==="decline")room.draw=null;
    else if(msg.kind==="move"){
      if(side!==room.board.turn()||msg.ply!==room.moves.length||msg.round!==room.round)return error(socket,"turn");
      if(typeof msg.uci!=="string"||!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(msg.uci))return error(socket,"move");
      const move={from:msg.uci.slice(0,2),to:msg.uci.slice(2,4),promotion:msg.uci[4]};
      try{room.board.move(move);}catch{return error(socket,"move");}
      if(room.timing.minutes)room.clock[side]-=Math.max(0,at-room.clock.at)-room.timing.bonus*1000;
      room.clock.at=at;room.moves.push(msg.uci);
      if(room.draw===other)room.draw=null;
      const end=boardResult(room.board);
      if(end)return finish(room,end,at);
    }else return error(socket,"action");
    room.changed=at;publish(room,at);
  }
  sockets.on("connection",(socket,request)=>{
    if(identifyRequest){const id=identifyRequest(request);if(id)studyIdentities.set(socket,id);}
    socket.alive=true;
    socket.on("pong",()=>{socket.alive=true;});
    let since=now(),count=0;
    socket.on("message",data=>{
      if(now()-since>5000){count=0;since=now();}
      if(++count>80){socket.close(1008);return;}
      let msg;
      try{msg=JSON.parse(data.toString());}catch{return error(socket,"action");}
      if(!msg||typeof msg.kind!=="string")return error(socket,"action");
      try{command(socket,msg);}catch(cause){unavailable(cause);}
    });
    socket.on("close",()=>{try{release(socket);}catch(cause){unavailable(cause);}});
    socket.on("error",()=>socket.terminate());
    send(socket,{kind:"ready",durable:!!storage});
  });
  function expire(room,at){
    endIfNeeded(room,at);
    const ttl=room.ended?finishedMs:room.seats.w&&room.seats.b?idleMs:waitingMs;
    if(at-room.changed>=ttl){unlink(room);return true;}
    return false;
  }
  const tick=()=>{
    if(closed||unhealthy)return;
    const at=now();
    try{for(const room of rooms.values())expire(room,at);}catch(cause){unavailable(cause);}
  };
  // Validate all rows before replacing any durable snapshots.
  if(storage){
    try{
      const at=now();storage.prune();
      const restored=storage.load().map(({code,state})=>restoreRoom(state,{code,at,previousHeartbeat:storage.previousHeartbeat}));
      for(const room of restored){
        storage.history(room.code).map(validateArchive);
        room.historyCount=storage.count(room.code);rooms.set(room.code,room);
      }
      for(const room of rooms.values()){if(!expire(room,at))persist(room);}
    }catch(cause){server.off("upgrade",upgrade);sockets.close();storage.close();throw cause;}
  }
  const timer=setInterval(tick,250);
  let maintenance=0;
  const lease=setInterval(()=>{
    if(closed||unhealthy||!storage)return;
    try{storage.heartbeat();if(++maintenance%12===0){storage.prune();for(const room of rooms.values())room.historyCount=storage.count(room.code);}}
    catch(cause){unavailable(cause);}
  },5000);
  const heartbeat=setInterval(()=>{
    for(const socket of sockets.clients){
      if(!socket.alive){socket.terminate();continue;}
      socket.alive=false;socket.ping();
    }
  },25000);
  timer.unref();heartbeat.unref();lease.unref();
  const close=()=>{
    if(closed)return;
    closed=true;
    clearInterval(timer);clearInterval(heartbeat);clearInterval(lease);
    server.off("upgrade",upgrade);
    if(storage&&!unhealthy){
      try{
        const at=now();
        for(const room of rooms.values()){
          for(const place of Object.values(room.seats))if(place?.socket){place.socket=null;place.lost=at;}
          persist(room);
        }
      }catch(cause){unavailable(cause);}
    }
    for(const ws of sockets.clients)ws.terminate();
    sockets.close();rooms.clear();storage?.close({release:!unhealthy});
  };
  server.once("close",close);
  const isStudyActive=id=>{
    if(!id)return false;
    // Fail closed if durable storage is unhealthy. Disconnected seats remain
    // protected until their game actually finishes, including after restart.
    if(unhealthy)return true;
    tick();
    return [...rooms.values()].some(room=>!room.ended&&Object.values(room.seats).some(seat=>seat?.studyIdentity===id));
  };
  return {tick,close,isStudyActive};
}
