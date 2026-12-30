import test from "node:test";
import assert from "node:assert/strict";
import { puzzles } from "../../lib/study";
import { answerRun, runExpired, startRun, validScores } from "../../lib/training";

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
