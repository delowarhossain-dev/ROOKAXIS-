import test from "node:test";
import assert from "node:assert/strict";
import { Chess } from "../../lib/chess";
import { allVariantMoves, chess960Fen, drawingFen, initialVariant, makeSquare, playVariant, readVariant, repetitionKey, replayVariant, validateVariantGame, variantFen, variantIds, variantMoves, variantOutcome, variantPgn, type VariantGame } from "../../lib/variants";

test("all 960 Scharnagl layouts are unique with opposite bishops and king between rooks",()=>{
  const seen=new Set<string>();
  for(let i=0;i<960;i++){
    const fen=chess960Fen(i),back=fen.split("/")[0];seen.add(back);
    const bishops=[...back].flatMap((p,j)=>p==="b"?[j]:[]),rooks=[...back].flatMap((p,j)=>p==="r"?[j]:[]);
    assert.equal(bishops[0]%2,1-bishops[1]%2);
    assert.ok(rooks[0]<back.indexOf("k")&&back.indexOf("k")<rooks[1]);
    const pos=initialVariant("chess960",i);assert.equal(pos.board.occupied.size(),32);assert.ok(allVariantMoves(pos).length>=18);
  }
  assert.equal(seen.size,960);assert.match(chess960Fen(518),/^rnbqkbnr\//);
  for(const bad of [-1,960,2.5,NaN])assert.throws(()=>chess960Fen(bad));
});

test("all rulesets round-trip complete FEN and provide renderable boards",()=>{
  for(const id of variantIds){
    const pos=initialVariant(id),fen=variantFen(pos);
    assert.equal(variantFen(readVariant(id,fen)),fen,id);
    assert.ok(allVariantMoves(pos).length>0,id);
    assert.doesNotThrow(()=>new Chess(drawingFen(pos),{skipValidation:true}),id);
    const move=allVariantMoves(pos)[0];assert.ok(move);
  }
});

test("standard and Chess960 normalize own-rook castling and preserve king/rook destinations",()=>{
  for(const [id,fen,uci] of [["chess","r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1","e1h1"],["chess960","4k3/8/8/8/8/8/8/2RK3R w HC - 0 1","d1c1"]] as const){
    const pos=readVariant(id,fen),played=playVariant(pos,uci);
    assert.equal(played.san,uci==="e1h1"?"O-O":"O-O-O");
    assert.equal(played.pos.board.get(uci==="e1h1"?6:2)?.role,"king");
    assert.equal(played.pos.board.get(uci==="e1h1"?5:3)?.role,"rook");
  }
});

test("Crazyhouse captures create reserves, drops consume them, and pawns cannot drop on back ranks",()=>{
  let pos=initialVariant("crazyhouse");
  for(const move of ["e2e4","d7d5","e4d5","g8f6"])pos=playVariant(pos,move).pos;
  assert.equal(pos.pockets?.white.pawn,1);
  assert.throws(()=>playVariant(pos,"P@e8"));
  pos=playVariant(pos,"P@e4").pos;
  assert.equal(pos.pockets?.white.pawn,0);assert.equal(pos.board.get(28)?.role,"pawn");
  assert.equal(variantFen(readVariant("crazyhouse",variantFen(pos))),variantFen(pos));
});

test("Atomic capture explodes adjacent king and ends the game",()=>{
  const pos=playVariant(readVariant("atomic","7k/6p1/5Q2/8/8/8/8/K7 w - - 0 1"),"f6g7").pos;
  assert.equal(pos.board.get(54),undefined);assert.equal(pos.board.kingOf("black"),undefined);
  assert.deepEqual(variantOutcome(pos),{winner:"white",reason:"goal"});
});

test("Antichess enforces compulsory captures, allows king promotion, and rewards losing all pieces",()=>{
  const pos=readVariant("antichess","7k/8/8/8/8/8/r7/R6K w - - 0 1");
  assert.deepEqual(variantMoves(pos,"h1"),[]);assert.throws(()=>playVariant(pos,"h1g1"));
  assert.equal(playVariant(pos,"a1a2").pos.turn,"black");
  const promotion=readVariant("antichess","7k/P7/8/8/8/8/8/7K w - - 0 1");
  assert.ok(variantMoves(promotion,"a7").some(m=>m.promotion==="k"));
  assert.equal(playVariant(promotion,"a7a8k").pos.board.get(56)?.role,"king");
  const end=playVariant(readVariant("antichess","8/8/8/8/8/8/r7/R7 w - - 0 1"),"a1a2").pos;
  assert.equal(variantOutcome(end)?.winner,"black");
});

test("King of the Hill and third check reach their own objectives",()=>{
  const hill=playVariant(readVariant("kingofthehill","7k/8/8/8/8/2K5/8/8 w - - 0 1"),"c3d4").pos;
  assert.deepEqual(variantOutcome(hill),{winner:"white",reason:"goal"});
  const check=playVariant(readVariant("3check","7k/8/8/8/8/8/8/KR6 w - - 1+3 0 1"),"b1b8").pos;
  assert.equal(check.remainingChecks?.white,0);assert.equal(variantOutcome(check)?.winner,"white");
  assert.notEqual(repetitionKey(readVariant("3check","7k/8/8/8/8/8/8/KR6 w - - 1+3 0 1")),repetitionKey(readVariant("3check","7k/8/8/8/8/8/8/KR6 w - - 2+3 0 1")));
});

test("Horde permits a kingless white side and Black wins after the final capture",()=>{
  const initial=initialVariant("horde");assert.equal(initial.board.white.size(),36);assert.equal(initial.board.kingOf("white"),undefined);
  const end=playVariant(readVariant("horde","7k/8/8/8/8/8/r7/P7 b - - 0 1"),"a2a1").pos;
  assert.equal(variantOutcome(end)?.winner,"black");
});

test("Racing Kings forbids giving check and lets Black equalize on the final reply",()=>{
  const pos=readVariant("racingkings","8/8/8/8/8/8/7k/K3R3 w - - 0 1");
  assert.throws(()=>playVariant(pos,"e1e2"));
  const arrived=playVariant(readVariant("racingkings","8/4K2k/8/8/8/8/8/8 w - - 0 1"),"e7e8").pos;
  assert.equal(variantOutcome(arrived),undefined);
  assert.deepEqual(variantOutcome(playVariant(arrived,"h7h8").pos),{winner:undefined,reason:"goal"});
});

test("variant replay rejects post-result moves and illegal/corrupted saves",()=>{
  const game:VariantGame={v:1,id:"chess",start:variantFen(initialVariant("chess")),moves:["g1f3","g8f6","f3g1","f6g8","g1f3","g8f6","f3g1","f6g8"],date:1};
  const replay=replayVariant(game);assert.equal(variantOutcome(replay.pos,replay.keys)?.reason,"repetition");
  assert.deepEqual(validateVariantGame(JSON.parse(JSON.stringify(game))),game);
  assert.throws(()=>validateVariantGame({...game,moves:[...game.moves,"e2e4"]}));
  assert.throws(()=>validateVariantGame({...game,id:"invented"}));
  assert.throws(()=>validateVariantGame({...game,moves:["e2e5"]}));
  assert.equal(repetitionKey(readVariant("chess","rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1")),repetitionKey(readVariant("chess","rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 99 5")));
});

test("variant PGN keeps FEN, variant, result, and imported Black move numbers",()=>{
  const game:VariantGame={v:1,id:"chess960",start:"4k3/8/8/8/8/8/8/R3K3 b - - 12 27",moves:["e8f8","a1a2"],date:1,resigned:"black"};
  const pgn=variantPgn(game);assert.match(pgn,/\[Variant "Chess960"\]/);assert.match(pgn,/\[Result "1-0"\]/);assert.match(pgn,/27\.\.\. Kf8 28\. Ra2 1-0/);
});
