import { Chess, DEFAULT_POSITION } from "chess.js";

export const controls=new Map([[0,0],[1,0],[3,2],[5,0],[10,0],[15,10]]);
const opposite=side=>side==="w"?"b":"w";
const side=value=>value==="w"||value==="b";
const time=value=>Number.isSafeInteger(value)&&value>=0;
const same=(a,b)=>a?.winner===b?.winner&&a?.reason===b?.reason;
const requireState=(condition)=>{if(!condition)throw Error("Invalid saved room state; refusing to discard stored games");};
export const cleanName=text=>typeof text==="string"?text.replace(/[^\p{L}\p{M}\p{N} .'_-]/gu,"").trim().slice(0,25):"";

export function boardResult(game){
  if(game.isCheckmate())return {winner:opposite(game.turn()),reason:"mate"};
  if(game.isStalemate())return {winner:null,reason:"stalemate"};
  if(game.isThreefoldRepetition())return {winner:null,reason:"repetition"};
  if(game.isInsufficientMaterial())return {winner:null,reason:"material"};
  if(game.isDrawByFiftyMoves())return {winner:null,reason:"fifty"};
  return null;
}

function restoreBoard(moves,ended){
  requireState(Array.isArray(moves)&&moves.length<=10000);
  const board=new Chess();
  for(const uci of moves){
    requireState(typeof uci==="string"&&/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci)&&!boardResult(board));
    try{board.move({from:uci.slice(0,2),to:uci.slice(2,4),promotion:uci[4]});}
    catch{requireState(false);}
  }
  const natural=boardResult(board);
  if(ended){
    requireState((ended.winner===null||side(ended.winner))&&["mate","stalemate","repetition","material","fifty","time","abandoned","agreed","resign"].includes(ended.reason));
    requireState(natural?same(natural,ended):["time","abandoned","agreed","resign"].includes(ended.reason));
    if(ended.reason==="agreed")requireState(ended.winner===null);
    if(ended.reason==="resign")requireState(side(ended.winner));
  }else requireState(!natural);
  return board;
}

export function serializeRoom(room){
  const seat=value=>value?{name:value.name,key:value.key,lost:value.lost,connected:!!value.socket,...(value.studyIdentity?{studyIdentity:value.studyIdentity}:{})}:null;
  return {version:1,code:room.code,created:room.created,changed:room.changed,quick:room.quick,round:room.round,
    moves:room.moves,timing:room.timing,clock:room.clock,seats:{w:seat(room.seats.w),b:seat(room.seats.b)},
    ended:room.ended,finished:room.finished,draw:room.draw,again:room.again};
}

/** Replaying every legal move retains repetition rights, unlike loading a FEN. */
export function restoreRoom(state,{code,at,previousHeartbeat=null}){
  const s=state;
  requireState(s&&s.version===1&&/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$/.test(s.code)&&s.code===code);
  requireState(time(s.created)&&time(s.changed)&&s.changed>=s.created&&typeof s.quick==="boolean");
  requireState(Number.isSafeInteger(s.round)&&s.round>=1&&s.round<=1000000);
  requireState(s.timing&&controls.has(s.timing.minutes)&&controls.get(s.timing.minutes)===s.timing.bonus);
  requireState(s.clock&&[s.clock.at,s.clock.w,s.clock.b].every(time));
  requireState(s.clock.at>=s.created&&s.clock.at<=Math.max(s.changed,at));
  const board=restoreBoard(s.moves,s.ended);
  const max=s.timing.minutes*60000+Math.ceil(s.moves.length/2)*s.timing.bonus*1000;
  requireState(s.clock.w<=max&&s.clock.b<=max);
  requireState(s.ended===null?s.finished===null:time(s.finished)&&s.finished>=s.created);
  requireState(s.seats&&["w","b"].every(c=>{
    const seat=s.seats[c];
    return seat===null||seat&&typeof seat.name==="string"&&!!seat.name&&cleanName(seat.name)===seat.name&&/^[0-9a-f]{48}$/.test(seat.key)&&
      (seat.studyIdentity===undefined||typeof seat.studyIdentity==="string"&&/^[a-f0-9-]{36}$/.test(seat.studyIdentity))&&
      typeof seat.connected==="boolean"&&(seat.connected?seat.lost===null:time(seat.lost)&&seat.lost>=s.created);
  }));
  requireState(!!s.seats.w||!!s.seats.b);
  if(s.moves.length||s.ended)requireState(s.seats.w&&s.seats.b);
  if(s.seats.w&&s.seats.b)requireState(s.seats.w.key!==s.seats.b.key);
  requireState((s.draw===null||side(s.draw)&&!!s.seats[s.draw]&&!s.ended)&&(s.again===null||side(s.again)&&!!s.seats[s.again]&&!!s.ended));
  const seat=value=>value?{name:value.name,key:value.key,socket:null,
    lost:value.connected?Math.min(at,Math.max(s.changed,previousHeartbeat??at)):value.lost}:null;
  return {...s,board,moves:[...s.moves],clock:{...s.clock},timing:{...s.timing},seats:{w:seat(s.seats.w),b:seat(s.seats.b)},observers:new Set(),recoveredAt:at,historyCount:0};
}

export function archivedRound(room){
  return {round:room.round,finished:room.finished,timing:{...room.timing},game:{
    id:"room-"+room.code+"-"+room.round,kind:"online",date:room.created,start:DEFAULT_POSITION,
    white:room.seats.w.name,black:room.seats.b.name,moves:[...room.moves],ended:{...room.ended}
  }};
}

export function validateArchive(record){
  const r=record,g=r?.game;
  requireState(r&&Number.isSafeInteger(r.round)&&r.round>0&&time(r.finished)&&g&&g.kind==="online"&&time(g.date)&&r.finished>=g.date);
  requireState(r.timing&&controls.has(r.timing.minutes)&&controls.get(r.timing.minutes)===r.timing.bonus&&g.start===DEFAULT_POSITION&&!!g.ended);
  requireState(/^room-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}-[1-9][0-9]*$/.test(g.id)&&g.id.endsWith("-"+r.round));
  requireState([g.white,g.black].every(name=>typeof name==="string"&&!!name&&cleanName(name)===name));
  restoreBoard(g.moves,g.ended);
  // Explicit projection prevents unexpected saved fields reaching the network.
  return {round:r.round,finished:r.finished,timing:{minutes:r.timing.minutes,bonus:r.timing.bonus},game:{id:g.id,kind:"online",date:g.date,start:g.start,white:g.white,black:g.black,moves:g.moves,ended:{winner:g.ended.winner,reason:g.ended.reason}}};
}
