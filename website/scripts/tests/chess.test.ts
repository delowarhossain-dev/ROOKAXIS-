import test from "node:test";
import assert from "node:assert/strict";
import { Chess, DEFAULT_POSITION, castledRook, exportPgn, formatClock, importGame, parseMove, replay, verdict } from "../../lib/chess";
import { clocks, finishMatch, flag, makeMatch, onFlag, playMove, takeBack } from "../../lib/match";
import { complete, localDay, progress, readArchive, savedMatch, saveGame, streak, writeStore } from "../../lib/storage";
import { lineFor, openings, puzzles, recognizeOpening } from "../../lib/study";

const items=new Map<string,string>();
Object.defineProperty(globalThis,"localStorage",{configurable:true,value:{
  getItem:(k:string)=>items.get(k)??null,setItem:(k:string,v:string)=>{items.set(k,String(v));},removeItem:(k:string)=>items.delete(k)
}});
test("every published puzzle has a legal solution ending in checkmate",()=>{
  for(const puzzle of puzzles){
    const moves=lineFor(puzzle.san,puzzle.fen);
    const game=replay(puzzle.fen,moves);
    assert.equal(game.isCheckmate(),true,puzzle.theme[0]);
    assert.equal(verdict(game)?.reason,"mate");
    assert.deepEqual(importGame(exportPgn(game,verdict(game),"White","Black")).moves,moves);
  }
});
test("all 26 opening drills are legal and recognized after the identifying move",()=>{
  assert.equal(openings.length,26);
  for(const opening of openings){
    assert.equal(lineFor(opening.san).length,opening.san.length);
    assert.equal(recognizeOpening(opening.san)?.name,opening.name,opening.name);
  }
  assert.equal(recognizeOpening(["e4","e5","Nf3","d6"])?.name,"Philidor Defense");
  assert.equal(recognizeOpening(["e4","e5","Nf3"])?.name,"King’s Knight Opening");
  assert.equal(recognizeOpening(["e4","c5"])?.name,"Sicilian Defense");
  assert.equal(recognizeOpening(["e4"]),undefined);
});
test("Studio and Classic recover the rook move on either wing and ignore unrelated moves",()=>{
  for(const [side,king,rook] of [["w","e1g1","h1f1"],["w","e1c1","a1d1"],["b","e8g8","h8f8"],["b","e8c8","a8d8"]]){
    const board=new Chess("r3k2r/8/8/8/8/8/8/R3K2R "+side+" KQkq - 0 1");
    const last=parseMove(king);
    assert.equal(castledRook(board,last),undefined);
    board.move(last);
    assert.deepEqual(castledRook(board,last),{from:rook.slice(0,2),to:rook.slice(2)});
    assert.equal(castledRook(board,parseMove(rook)),undefined);
  }
  assert.equal(castledRook(new Chess("4k3/8/8/8/8/8/8/K4RQ1 b - - 0 1"),parseMove("e1g1")),undefined);
});

test("castling, en passant and underpromotion survive export and import",()=>{
  const castle=new Chess();
  for(const san of ["e4","e5","Nf3","Nc6","Bc4","Nf6","O-O"])castle.move(san);
  assert.equal(castle.get("g1")?.type,"k");
  assert.equal(castle.get("f1")?.type,"r");
  const ep=new Chess();
  for(const san of ["e4","a6","e5","d5","exd6"])ep.move(san);
  assert.equal(ep.get("d5"),undefined);
  assert.equal(ep.get("d6")?.type,"p");
  const promo=new Chess("7k/P7/8/8/8/8/8/6K1 w - - 0 1");
  promo.move({from:"a7",to:"a8",promotion:"n"});
  const imported=importGame(exportPgn(promo,verdict(promo),"One","Two"));
  assert.equal(replay(imported.start,imported.moves).get("a8")?.type,"n");
});
test("stalemate, repeated positions and dead material are draws",()=>{
  assert.equal(verdict(new Chess("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1"))?.reason,"stalemate");
  assert.equal(verdict(new Chess("7k/8/8/8/8/8/8/6K1 w - - 0 1"))?.reason,"material");
  const game=new Chess();
  for(const san of ["Nf3","Nf6","Ng1","Ng8","Nf3","Nf6","Ng1","Ng8"])game.move(san);
  assert.equal(verdict(game)?.reason,"repetition");
});
test("imports reject illegal positions and accept an annotated finished game",()=>{
  const invalid=[
    "", "bad game","8/8/8/8/8/8/8/K7 w - - 0 1",
    "8/8/8/8/8/8/4K3/4k3 w - - 0 1",
    "8/8/8/8/8/8/4K3/7k w KQ - 0 1",
    "4k3/8/8/8/8/8/8/4R1K1 w - - 0 1",
    '1. e4 e5 1-0\n\n[Event "Second game"]\n1. d4 d5 *',
    "1. e4 e5 2. e5"
  ];
  for(const input of invalid)assert.throws(()=>importGame(input),input);
  const imported=importGame('[White "A"]\n[Black "B"]\n\n1. f3 {weakens the king} e5 2. g4 Qh4# 0-1');
  assert.deepEqual(imported.ended,{winner:"b",reason:"mate"});
  assert.equal(imported.white,"A");
  assert.equal(importGame(DEFAULT_POSITION).start,DEFAULT_POSITION);
});
test("UCI move parsing rejects malformed notation and clocks format boundaries",()=>{
  for(const uci of ["e2e9","e2e4qz","e2","e2e4 ","e2e4k"])assert.throws(()=>parseMove(uci));
  assert.deepEqual(parseMove("a7a8n"),{from:"a7",to:"a8",promotion:"n"});
  assert.equal(formatClock(0),"0:00");
  assert.equal(formatClock(61000),"1:01");
  assert.equal(formatClock(9900),"0:09.9");
  assert.equal(formatClock(10001),"0:11");
});
test("match clock applies elapsed time, increment and final time",()=>{
  let match=makeMatch({bot:false,side:"w",level:1,timing:clocks[2]},1000);
  match=playMove(match,"e2e4",4000);
  assert.equal(match.clock.w,179000);
  assert.equal(match.clock.b,180000);
  match=finishMatch(match,{winner:"w",reason:"resign"},9000);
  assert.equal(match.clock.b,175000);
  assert.equal(match.clock.at,9000);
  assert.equal(playMove(match,"e7e5",10000),match);
});
test("expired clocks take priority over moves, takebacks and resignation",()=>{
  const match=makeMatch({bot:false,side:"w",level:1,timing:clocks[1]},1000);
  assert.equal(flag(match,60999).ended,null);
  assert.equal(playMove(match,"e2e4",61000).ended?.reason,"time");
  const moved=playMove(match,"e2e4",2000);
  assert.equal(takeBack(moved,62000).ended?.reason,"time");
  assert.equal(finishMatch(moved,{winner:null,reason:"agreed"},62000).ended?.reason,"time");
  assert.equal(takeBack(moved,3000).moves.length,0);
});
test("timeout against a bare king or a lone minor is a draw",()=>{
  assert.equal(onFlag(new Chess("7k/8/8/8/8/8/4R3/6K1 w - - 0 1")).winner,null);
  assert.equal(onFlag(new Chess("7k/8/8/8/8/8/4B3/6K1 b - - 0 1")).winner,null);
  assert.equal(onFlag(new Chess("7k/8/8/8/8/8/4R3/6K1 b - - 0 1")).winner,"w");
});
test("saved games recover while malformed state and progress are discarded",()=>{
  items.clear();
  const match=playMove(makeMatch({bot:true,side:"w",level:1,timing:clocks[0]},1000),"e2e4",1002);
  writeStore("match",match);
  assert.deepEqual(savedMatch()?.moves,["e2e4"]);
  writeStore("match",{...match,setup:{...match.setup,level:999}});
  assert.equal(savedMatch(),null);
  writeStore("match",{...match,previous:[{w:1,b:1,at:"bad"}]});
  assert.equal(savedMatch(),null);
  writeStore("games",[match,{...match,id:"bad",white:{name:"No"}}]);
  assert.equal(readArchive().length,1);
  assert.equal(saveGame({...match,id:"other"}),true);
  assert.equal(readArchive().length,2);
  writeStore("progress",{puzzles:[0,0,-1,999,"1"],perfect:[0,1],openings:["0w","0w","25b","900b",{}],days:[localDay(),localDay()-1,"today"]});
  assert.deepEqual(progress().puzzles,[0]);
  assert.deepEqual(progress().perfect,[0]);
  assert.deepEqual(progress().openings,["0w","25b"]);
  assert.equal(streak(progress().days),2);
  complete("puzzles",1,false,false);
  assert.deepEqual(progress().perfect,[0,1]);
  assert.equal(complete("openings",999,false,false).openings.length,2);
});

test("completed matches restore their result, final board and frozen clocks",()=>{
  const setup={bot:false,side:"w" as const,level:1,timing:clocks[1]};
  let mate=makeMatch(setup,1000);
  for(const [i,uci] of ["f2f3","e7e5","g2g4","d8h4"].entries())mate=playMove(mate,uci,2000+i*1000);
  const resigned=finishMatch(playMove(makeMatch(setup,1000),"e2e4",2000),{winner:"w",reason:"resign"},3000);
  const draw=finishMatch(makeMatch(setup,1000),{winner:null,reason:"agreed"},3000);
  const timeout=flag(makeMatch(setup,1000),61000);
  assert.deepEqual(mate.ended,{winner:"b",reason:"mate"});
  for(const match of [mate,resigned,draw,timeout]){
    items.clear();
    assert.equal(writeStore("match",match),true);
    const restored=savedMatch();
    assert.ok(restored);
    assert.deepEqual(restored.ended,match.ended);
    assert.equal(replay(restored.start,restored.moves).fen(),replay(match.start,match.moves).fen());
    assert.deepEqual(flag(restored,999999).clock,match.clock);
    assert.equal(playMove(restored,"a2a3",999999),restored);
    saveGame(restored);saveGame(restored);
    assert.equal(readArchive().length,1);
  }
  writeStore("match",null);
  assert.equal(savedMatch(),null);
});
