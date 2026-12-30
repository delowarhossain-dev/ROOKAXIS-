import test from "node:test";
import assert from "node:assert/strict";
import { Chess, DEFAULT_POSITION } from "../../lib/chess";
import { readVariation, endVariation, type Engine, type Variation } from "../../lib/engine";
import { expectedScore, gradeMove, materialOffered, reviewGame, reviewSummary } from "../../lib/review";

const line=(cp:number,moves:string[]=["d2d4"],mate?:number):Variation=>({cp,moves,depth:15,...(mate===undefined?{}:{mate})});
test("UCI exact scores use White's view; bounds and mate zero do not corrupt scores",()=>{
  assert.equal(readVariation("info depth 14 multipv 1 score cp 50 pv e7e5 g1f3",false)?.line.cp,-50);
  assert.equal(readVariation("info depth 14 score mate -3 pv e8d8",false)?.line.cp,99997);
  assert.equal(readVariation("info depth 14 score mate 0 pv e8d8",true)?.line.cp,-100000);
  assert.equal(readVariation("info depth 14 score mate 0 pv e8d8",false)?.line.cp,100000);
  assert.equal(readVariation("info depth 14 score cp 900 lowerbound pv e2e4",true),undefined);
  assert.equal(readVariation("info depth 14 score cp -900 upperbound pv e2e4",true),undefined);
});
test("move labels use the mover's perspective and defined loss thresholds",()=>{
  const move=new Chess().move("e4");
  for(const [cp,quality] of [[-10,"excellent"],[-30,"good"],[-70,"inaccuracy"],[-150,"mistake"],[-300,"blunder"]] as const){
    assert.equal(gradeMove(move,[line(0)],line(cp,[move.lan]),1).quality,quality);
  }
  const game=new Chess();game.move("e4");const black=game.move("e5");
  assert.equal(gradeMove(black,[line(0,["c7c5"])],line(300,[black.lan]),2).quality,"blunder");
  assert.equal(gradeMove(black,[line(0,["c7c5"])],line(-300,[black.lan]),2).quality,"excellent");
  const best=gradeMove(move,[line(0,[move.lan])],line(-500,[move.lan]),1);
  assert.equal(best.quality,"best");assert.equal(best.loss,0);assert.equal(best.accuracy,100);
  assert.equal(expectedScore(0,"w"),.5);
  assert.equal(expectedScore(200,"b"),expectedScore(-200,"w"));
});
test("mate opportunities, losing positions, and forced replies have distinct treatment",()=>{
  const move=new Chess().move("e4");
  const missed=gradeMove(move,[line(99997,["d2d4"],3)],line(900,[move.lan]),1);
  assert.equal(missed.reason,"missed-mate");assert.equal(missed.quality,"mistake");
  assert.equal(gradeMove(move,[line(0)],line(-99997,[move.lan],-3),1).reason,"allows-mate");
  assert.notEqual(gradeMove(move,[line(-99996,["d2d4"],-4)],line(-99997,[move.lan],-3),1).quality,"blunder");
  const game=new Chess("r4r1k/6pp/7N/8/8/1Q6/6PP/6K1 w - - 0 1");game.move("Qg8+");
  assert.equal(game.moves().length,1);
  const forced=game.move("Rxg8");
  assert.equal(gradeMove(forced,[line(99998,[forced.lan],2)],line(99998,[forced.lan],2),2).quality,"forced");
  const finish=game.move("Nf7#");assert.equal(endVariation(game)?.cp,100000);
  assert.equal(gradeMove(finish,[line(99999,[finish.lan],1)],line(99999,[finish.lan],1),3).quality,"best");
});
test("Brilliant requires a legal material offer, a clear alternative gap, and adequate depth",()=>{
  const game=new Chess("r4r1k/6pp/7N/8/8/1Q6/6PP/6K1 w - - 0 1"),move=game.move("Qg8+");
  assert.equal(materialOffered(move),4);
  const best=line(99998,[move.lan],2),alternative=line(0,["b3b1"]);
  assert.equal(gradeMove(move,[best,alternative],best,1).quality,"brilliant");
  assert.equal(gradeMove(move,[{...best,depth:10},alternative],best,1).quality,"best");
  assert.equal(gradeMove(move,[best,line(99997,["b3b1"],3)],best,1).quality,"best");
  assert.equal(gradeMove(move,[best],best,1).quality,"best");
  assert.equal(materialOffered(new Chess().move("e4")),0);
  const trade=new Chess("3q2k1/8/8/8/8/8/8/3Q2K1 w - - 0 1").move("Qxd8+");
  assert.equal(materialOffered(trade),0);
});
test("review accuracy excludes forced moves and never fabricates an empty score",()=>{
  assert.equal(reviewSummary([],"w").accuracy,null);
  const game=new Chess("r4r1k/6pp/7N/8/8/1Q6/6PP/6K1 w - - 0 1");game.move("Qg8+");const forced=game.move("Rxg8");
  const grade=gradeMove(forced,[line(99998,[forced.lan],2)],line(99998,[forced.lan],2),2);
  assert.equal(reviewSummary([grade],"b").accuracy,null);
  assert.equal(reviewSummary([grade],"b").counts.forced,1);
});
test("review searches the played root when outside MultiPV and aborts without stale callbacks",async()=>{
  const requests:{fen:string;searchMoves?:string[]}[]=[],updates:number[]=[];
  const mock:Pick<Engine,"search">={async search(options){
    requests.push(options);
    const game=new Chess(options.fen),moves=options.searchMoves||game.moves({verbose:true}).map(move=>move.lan);
    return {best:moves[0],lines:moves.slice(0,options.lines||1).map(uci=>line(0,[uci]))};
  }};
  const report=await reviewGame(mock,DEFAULT_POSITION,["e2e4","e7e5"],new AbortController().signal,r=>updates.push(r.grades.length));
  assert.deepEqual(requests.filter(r=>r.searchMoves).map(r=>r.searchMoves),[["e2e4"],["e7e5"]]);
  assert.equal(report.grades.length,2);assert.equal(report.rows.length,3);
  assert.deepEqual(updates,[0,1,2]);
  const controller=new AbortController();let calls=0;
  const stopped:Pick<Engine,"search">={async search(){controller.abort();return {best:"e2e4",lines:[line(0,["e2e4"])]};}};
  await assert.rejects(reviewGame(stopped,DEFAULT_POSITION,["e2e4"],controller.signal,()=>calls++),{name:"AbortError"});
  assert.equal(calls,0);
});
test("review preserves imported Black-to-move records and actual threefold repetition",async()=>{
  const imported="4k3/7p/8/8/8/8/P7/4K3 b - - 0 23";
  const mock:Pick<Engine,"search">={async search(options){const game=new Chess(options.fen),move=options.searchMoves?.[0]||game.moves({verbose:true})[0].lan;return {best:move,lines:[line(0,[move])]};}};
  const report=await reviewGame(mock,imported,["h7h6"],new AbortController().signal,()=>{});
  assert.equal(report.grades[0].color,"b");assert.equal(report.grades[0].ply,1);
  const repeated=["g1f3","g8f6","f3g1","f6g8","g1f3","g8f6","f3g1","f6g8"];
  const repetition=await reviewGame(mock,DEFAULT_POSITION,repeated,new AbortController().signal,()=>{});
  assert.equal(repetition.rows.at(-1)?.depth,0);assert.equal(repetition.rows.at(-1)?.cp,0);
});
