"use client";
import { useEffect, useMemo, useState } from "react";
import { Chess, parseMove, replay, soundFor, type PlayMove } from "@/lib/chess";
import { lineFor } from "@/lib/study";
import { usePreferences } from "./Preferences";

// The learner plays one side. The opponent's move can only arrive while
// this exact step is still on the board, even after a restart.
export function useTrainer(start:string,san:readonly string[],asBlack=false,allowMate=false,alternative?:readonly [string,string]) {
  const {cue}=usePreferences();
  const [finish,setFinish]=useState<{at:number;move:string}|null>(null);
  const plan=useMemo(()=>lineFor(san,start),[san,start]);
  const trial=useMemo(()=>alternative?lineFor(alternative,start):null,[alternative,start]);
  const [inTrial,setInTrial]=useState(false);
  const line=useMemo(()=>inTrial&&trial?trial:finish?[...plan.slice(0,finish.at),finish.move]:plan,[plan,finish,trial,inTrial]);
  const [at,step]=useState(0);
  const [help,setHelp]=useState(false);
  const [missed,setMissed]=useState(false);
  const [guided,setGuided]=useState(false);
  const game=useMemo(()=>replay(start,line,at),[start,line,at]);
  const player=asBlack?"b":"w";
  const complete=at===line.length;
  const done=complete&&!inTrial;
  const refuted=complete&&inTrial;
  const waiting=!complete&&game.turn()!==player;
  const last=at>0?parseMove(line[at-1]):undefined;
  const next=complete?undefined:parseMove(line[at]);
  useEffect(()=>{
    if(!waiting)return;
    const reply=window.setTimeout(()=>{
      const move=new Chess(game.fen()).move(parseMove(line[at]));
      cue(!inTrial&&at===line.length-1?"success":soundFor(move));
      step(at+1);
    },inTrial?900:520);
    return ()=>window.clearTimeout(reply);
  },[at,game,line,waiting,cue,inTrial]);

  const onPlay:PlayMove=(from,to,promotion)=>{
    if(complete||waiting)return;
    const lan=from+to+(promotion||"");
    if(at===0&&trial&&lan===trial[0]){
      // Show the actual defence on the board, without scoring it as a solve.
      const move=new Chess(game.fen()).move({from,to,promotion});
      setInTrial(true);setGuided(true);setHelp(false);setMissed(false);
      step(1);cue(soundFor(move));return;
    }
    if(lan!==line[at]){
      if(allowMate){
        const attempt=new Chess(game.fen());
        const move=attempt.move({from,to,promotion});
        if(attempt.isCheckmate()){
          setFinish({at,move:move.lan});setHelp(false);setMissed(false);
          step(at+1);cue("success");return;
        }
      }
      setMissed(true);setGuided(true);cue("error");return;
    }
    const move=new Chess(game.fen()).move({from,to,promotion});
    cue(at===line.length-1?"success":soundFor(move));
    setMissed(false);setHelp(false);
    step(at+1);
  };
  const hint=()=>{if(complete||waiting)return;setMissed(false);setHelp(!help);setGuided(true);cue("switch");};
  const reset=()=>{setFinish(null);setInTrial(false);step(0);setHelp(false);setMissed(false);setGuided(false);cue("switch");};
  const follow=()=>{
    if(!next||waiting)return;
    setGuided(true);
    onPlay(next.from,next.to,next.promotion);
  };
  const props={fen:game.fen(),onPlay,disabled:waiting||complete,flip:asBlack,last,hint:help?next:undefined};
  return {props,line,at,done,refuted,missed,help,waiting,hint,reset,follow,game,guided};
}
