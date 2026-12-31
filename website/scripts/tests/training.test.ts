import test from "node:test";
import assert from "node:assert/strict";
import { puzzles } from "../../lib/study";
import { answerRun, runExpired, startRun, validScores } from "../../lib/training";
import { importGame } from "../../lib/chess";
import { collectFinishes, finishQueue, finishResult } from "../../lib/finish-practice";
import { scheduleRecall, validRecall } from "../../lib/recall";
import type { LibraryGame } from "../../lib/saved-review";

const loss: LibraryGame = { ...importGame("1. f3 e5 2. g4 Qh4#"), id: "a", date: 12, kind: "bot", side: "w" };
const win: LibraryGame = { ...importGame("1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. Qxf7#"), id: "b", date: 13, kind: "online", side: "w" };

test("a finish is verified by replay, never from a score or a single move label", async () => {
  const cards = await collectFinishes([
    { ...win, moves: [] }, { ...loss, moves: ["e2e5", ...loss.moves] },
    { ...loss, ended: { winner: "w", reason: "mate" } }, { ...loss, moves: loss.moves.slice(0, 3) },
    { ...loss, ended: { winner: "b", reason: "resign" } }, { ...win, ended: null },
    { ...win, ended: { winner: "w", reason: "time" } }, { ...loss, start: "bad FEN" },
    { ...win, moves: [...win.moves, "a7a6"] }, win, loss
  ]);
  assert.deepEqual(cards.map(card => card.examples.map(ex => ex.finish.played.san)), [["Qxf7#"], ["Qh4#"]]);
  assert.equal(finishQueue(cards, "lost", 0)[0].finish.played.color, "b");
  assert.equal(finishQueue(cards, "won", 0)[0].finish.played.color, "w");
  const abort = new AbortController();
  abort.abort();
  assert.deepEqual(await collectFinishes([win], abort.signal), []);
});

test("identical positions share one practice slot without losing the source side or move number", async () => {
  const recall = scheduleRecall(undefined, false, 1000);
  const cards = await collectFinishes([
    { ...loss, kind: "local", id: "local" },
    { ...loss, side: "b", id: "win", start: loss.start.replace("0 1", "0 18"), finishRecall: recall },
    loss, { ...win, kind: "study" }
  ]);
  assert.equal(cards.length, 2);
  assert.equal(cards[0].examples.length, 3);
  assert.deepEqual(finishQueue(cards, "all", 0).map(finishResult), ["shared", "shared"]);
  assert.deepEqual(finishQueue(cards, "won", 0).map(q => [q.finish.number, q.game.id]), [[19, "win"]]);
  assert.deepEqual(finishQueue(cards, "lost", 0).map(q => [q.finish.number, q.game.id]), [[2, "a"]]);
  assert.deepEqual(cards[0].recall, recall);
});

test("due reviews precede new games and early repetitions cannot advance a position twice", async () => {
  const now = 1000;
  const miss = scheduleRecall(undefined, false, now);
  const retry = scheduleRecall(miss, true, now + 10);
  assert.equal(retry.stage, 0);
  assert.equal(retry.due, now + 600000);
  const items = await collectFinishes([win, { ...loss, finishRecall: retry }]);
  assert.deepEqual(finishQueue(items, "all", now).map(q => q.game.id), ["b", "a"]);
  assert.deepEqual(finishQueue(items, "all", retry.due).map(q => q.game.id), ["a", "b"]);
  let v = retry;
  for (const days of [1, 3, 7, 14, 30, 30]) {
    const prior = v.due;
    v = scheduleRecall(v, true, v.due);
    assert.equal(v.due - prior, days * 86_400_000);
    assert.equal(validRecall(v), true);
  }
  assert.equal(validRecall({ ...v, clean: 19 }), false);
  assert.equal(validRecall({ ...v, due: Infinity }), false);
});

test("sprint orders every authored puzzle exactly once and ends after collection completion",()=>{
  let run=startRun(3,100,()=>.4);assert.equal(new Set(run.order).size,puzzles.length);assert.equal(run.order.length,puzzles.length);
  for(let i=0;i<run.order.length;i++)run=answerRun(run,true,1000+i);
  assert.equal(run.solved,puzzles.length);assert.notEqual(run.ended,null);assert.equal(answerRun(run,true,2000),run);
});
test("three incorrect answers consume three lives and lock the score",()=>{
  let run=startRun(0,100);for(let i=0;i<3;i++)run=answerRun(run,false,200+i);
  assert.equal(run.mistakes,3);assert.equal(run.solved,0);assert.equal(run.ended,202);assert.equal(answerRun(run,true,500),run);
});
test("absolute deadlines prevent scoring after expiry and survival has no time limit",()=>{
  const run=startRun(3,100);assert.equal(run.deadline,180100);assert.equal(runExpired(run,180099),false);assert.equal(runExpired(run,180100),true);
  const expired=answerRun(run,true,300000);assert.equal(expired.solved,0);assert.equal(expired.at,0);assert.equal(expired.ended,180100);
  const survival=startRun(0,100);assert.equal(runExpired(survival,1e12),false);assert.equal(answerRun(survival,true,1e12).solved,1);
});
test("stored scores are bounded and malformed results cannot become personal bests",()=>{
  const good={date:1,mode:3,solved:2,mistakes:1,seconds:12};
  assert.deepEqual(validScores([good,{...good,solved:999},{...good,seconds:-1},{...good,mode:1},null]),[good]);
  assert.equal(validScores(Array(100).fill(good)).length,40);assert.deepEqual(validScores({}),[]);
});
