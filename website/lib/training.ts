import { puzzles } from "./study";
export type PuzzleRun={order:number[];at:number;solved:number;mistakes:number;started:number;deadline:number|null;ended:number|null;mode:0|3|5};
export function startRun(mode:0|3|5,now:number,random=Math.random):PuzzleRun{
  const order=puzzles.map((_,i)=>i);
  for(let i=order.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[order[i],order[j]]=[order[j],order[i]];}
  order.sort((a,b)=>puzzles[a].san.length-puzzles[b].san.length);
  return {order,at:0,solved:0,mistakes:0,started:now,deadline:mode?now+mode*60000:null,ended:null,mode};
}
export function runExpired(run:PuzzleRun,now:number){return run.deadline!==null&&now>=run.deadline;}
export function answerRun(run:PuzzleRun,correct:boolean,now:number):PuzzleRun{
  if(run.ended!==null)return run;
  if(runExpired(run,now))return {...run,ended:run.deadline};
  const next={...run,at:run.at+1,solved:run.solved+(correct?1:0),mistakes:run.mistakes+(correct?0:1)};
  return {...next,ended:next.mistakes>=3||next.at===run.order.length?now:null};
}
export type RunScore={date:number;mode:0|3|5;solved:number;mistakes:number;seconds:number};
export function validScores(value:unknown):RunScore[]{
  return Array.isArray(value)?value.filter((s):s is RunScore=>s&&Number.isFinite(s.date)&&[0,3,5].includes(s.mode)&&Number.isInteger(s.solved)&&s.solved>=0&&s.solved<=puzzles.length&&Number.isInteger(s.mistakes)&&s.mistakes>=0&&s.mistakes<=3&&Number.isFinite(s.seconds)&&s.seconds>=0).slice(0,40):[];
}
