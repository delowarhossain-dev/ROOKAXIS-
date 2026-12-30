"use client";
import { useEffect, useMemo, useState } from "react";
import { Chess, parseMove, replay, soundFor, type PlayMove } from "@/lib/chess";
import { lineFor } from "@/lib/study";
import { usePreferences } from "./Preferences";

// The learner plays one side. The opponent's move can only arrive while
// this exact step is still on the board, even after a restart.
export function useTrainer(start:string,san:readonly string[],asBlack=false, allowMate=false) {
  const {cue}=usePreferences();
  const [finish,setFinish]=useState<{at:number;move:string}|null>(null);
  const plan=useMemo(()=>lineFor(san,start),[san,start]);
  const line=useMemo(()=>finish?[...plan.slice(0,finish.at),finish.move]:plan,[plan,finish]);
  const [at,step]=useState(0);
  const [help,setHelp]=useState(false);
  const [missed,setMissed]=useState(false);
  const [guided,setGuided]=useState(false);
  const game=useMemo(()=>replay(start,line,at),[start,line,at]);
  const player=asBlack?"b":"w";
  const done=at===line.length;
  const waiting=!done&&game.turn()!==player;
  const last=at>0?parseMove(line[at-1]):undefined;
  const next=done?undefined:parseMove(line[at]);
  useEffect(()=>{
    if(!waiting)return;
    const reply=window.setTimeout(()=>{
      const move=new Chess(game.fen()).move(parseMove(line[at]));
      cue(at===line.length-1?"success":soundFor(move));
      step(at+1);
    },520);
    return ()=>window.clearTimeout(reply);
  },[at,game,line,waiting,cue]);

  const onPlay:PlayMove=(from,to,promotion)=>{
    if(done||waiting)return;
    if(from+to+(promotion||"")!==line[at]){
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
  const hint=()=>{setMissed(false);setHelp(!help);setGuided(true);cue("switch");};
  const reset=()=>{setFinish(null);step(0);setHelp(false);setMissed(false);setGuided(false);cue("switch");};
  const follow=()=>{
    if(!next)return;
    setGuided(true);
    onPlay(next.from,next.to,next.promotion);
  };
  const props={fen:game.fen(),onPlay,disabled:waiting||done,flip:asBlack,last,hint:help?next:undefined};
  return {props,at,done,missed,help,waiting,hint,reset,follow,game,guided};
}
