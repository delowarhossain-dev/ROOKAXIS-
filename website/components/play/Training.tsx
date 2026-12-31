"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Clapperboard, Crosshair, Heart, Puzzle, RotateCcw, Timer, Trophy, Zap } from "lucide-react";
import { Chess, parseMove, type PlayMove } from "@/lib/chess";
import { lineFor, puzzles } from "@/lib/study";
import { filmLessons } from "@/lib/film-lessons";
import { FINISH_TRAINING } from "@/lib/finish-practice";
import { answerRun, runExpired, startRun, validScores, type PuzzleRun, type RunScore } from "@/lib/training";
import { readStore, writeStore } from "@/lib/storage";
import Board from "../Board";
import { useTrainer } from "../useTrainer";
import { usePreferences } from "../Preferences";
import { useDesk } from "./DeskContext";
import { Frame, Player } from "./controls";
import "./platform.css";
import FilmPractice from "./FilmPractice";
import FinishPractice from "./FinishPractice";
import RetryPractice from "./RetryPractice";
import "./practice.css";

function RunPosition({index,active,answer,panel}:{index:number;active:boolean;answer:(correct:boolean)=>void;panel:React.ReactNode}){
  const item=puzzles[index],black=item.fen.split(" ")[1]==="b",{props,done,at,waiting,game}=useTrainer(item.fen,item.san,black,true);
  const {style}=useDesk(),{t}=usePreferences(),[flip,rotate]=useState(black);
  const latest=useRef(answer);latest.current=answer;
  useEffect(()=>{if(!done||!active)return;const timer=window.setTimeout(()=>latest.current(true),600);return ()=>clearTimeout(timer);},[done,active]);
  const play:PlayMove=(from,to,promotion)=>{
    if(!active||done||waiting)return;
    const expected=parseMove(lineFor(item.san,item.fen)[at]);
    if(from!==expected.from||to!==expected.to||(promotion||"")!==(expected.promotion||"")){
      const test=new Chess(game.fen());test.move({from,to,promotion});
      if(!test.isCheckmate()){answer(false);return;}
    }
    props.onPlay(from,to,promotion);
  };
  return <Frame flip={flip} rotate={()=>rotate(!flip)} panel={panel} tools={<span className="ready-hint">{waiting?t("Replying…","চাল দিচ্ছে…"):t("Find the forced mate","নিশ্চিত মাত খুঁজুন")}</span>}>
    <Player side={flip?"w":"b"} name={flip?t("White","সাদা"):t("Black","কালো")}/><Board {...props} {...style} onPlay={play} disabled={!active||done||waiting} flip={flip}/><Player side={flip?"b":"w"} name={flip?t("Black","কালো"):t("White","সাদা")}/>
  </Frame>;
}
function PuzzleSprint(){
  const {t,cue}=usePreferences(),{notice}=useDesk();
  const [run,set]=useState<PuzzleRun|null>(null),[mode,pick]=useState<0|3|5>(3),[time,tick]=useState(0),[scores,setScores]=useState<RunScore[]>([]),[message,say]=useState("");
  const saved=useRef<number|null>(null);
  useEffect(()=>setScores(validScores(readStore("runs",[]))),[]);
  useEffect(()=>{if(!run||run.ended!==null)return;const update=()=>{const now=Date.now();tick(now);set(old=>old&&old.ended===null&&runExpired(old,now)?{...old,ended:old.deadline}:old);};update();const id=window.setInterval(update,200);return ()=>clearInterval(id);},[run?.started,run?.ended]);
  useEffect(()=>{
    if(!run||run.ended===null||saved.current===run.started)return;
    saved.current=run.started;
    const result:RunScore={date:run.started,mode:run.mode,solved:run.solved,mistakes:run.mistakes,seconds:Math.max(0,(run.ended-run.started)/1000)};
    const next=[result,...validScores(readStore("runs",[]))].slice(0,40);setScores(next);if(!writeStore("runs",next))notice(t("Could not save this score.","স্কোর সেভ হয়নি।"));
  },[run,notice,t]);
  const active=!!run&&run.ended===null,answer=useCallback((correct:boolean)=>{const now=Date.now();set(old=>old?answerRun(old,correct,now):old);say(correct?t("Solved. Next position.","সমাধান। এবার পরের অবস্থান।"):t("One life lost. Next position.","একটি সুযোগ শেষ। এবার পরের অবস্থান।"));cue(correct?"success":"error");},[cue,t]);
  const remaining=run?.deadline?Math.max(0,Math.ceil((run.deadline-time)/1000)):0,best=Math.max(0,...scores.filter(s=>s.mode===mode).map(s=>s.solved));
  const panel=<div className="training sprint-panel"><div className="desk-line"><span className="label">{t("Tactics sprint","ট্যাকটিক্স স্প্রিন্ট")}</span><Zap size={20}/></div>
    <div className="training-title"><h2>{run&&!active?t("Run complete","স্প্রিন্ট শেষ"):t("Find your","খুঁজে নিন")} {(!run||active)&&<em className="em">{t("rhythm","ছন্দ")}</em>}<i>.</i></h2><p>{t("One position at a time. Three lives. Play the mating line.","একবারে একটি অবস্থান। তিনটি সুযোগ। মাতের লাইনটি খেলুন।")}</p></div>
    <div className="run-scoreboard"><div><strong>{run?.solved||0}</strong><span>{t("Solved","সমাধান")}</span></div><div><strong>{active&&run?.deadline?Math.floor(remaining/60)+":"+String(remaining%60).padStart(2,"0"):run?.mode===0?"∞":"—"}</strong><span>{t("Time left","সময় বাকি")}</span></div><div><strong aria-label={t("Lives left ","সুযোগ বাকি ")+(3-(run?.mistakes||0))}>{Array.from({length:3},(_,i)=><Heart size={18} key={i} fill={i<3-(run?.mistakes||0)?"currentColor":"none"}/>)}</strong><span>{t("Lives","সুযোগ")}</span></div></div>
    <p className="sprint-message" role="status">{run&&!active?(run.at===run.order.length?t("You reached the end of this collection.","এই সংগ্রহের সব অবস্থান শেষ।"):run.mistakes===3?t("Three misses. Study the ideas and try again.","তিনবার ভুল। ধারণাগুলো শিখে আবার চেষ্টা করুন।"):t("Time is up.","সময় শেষ।")):message||t("Make every move count.","প্রতিটি চাল হোক ভেবেচিন্তে।")}</p>
    <fieldset className="desk-field"><legend>{t("Session","সেশন")}</legend><div className="desk-switch">{([3,5,0] as const).map(m=><button disabled={active} aria-pressed={mode===m} key={m} onClick={()=>pick(m)}>{m?m+t(" min"," মিনিট"):t("Survival","সারভাইভাল")}</button>)}</div></fieldset>
    {!active?<button className="desk-button highlight" onClick={()=>{const now=Date.now();set(startRun(mode,now));tick(now);say("");cue("open");}}>{run?t("Play again","আবার খেলুন"):t("Start sprint","স্প্রিন্ট শুরু")}<ArrowRight size={18}/></button>:<button className="desk-button" onClick={()=>set(old=>old?{...old,ended:Date.now()}:old)}>{t("End session","সেশন শেষ")}</button>}
    <div className="desk-line"><span><Trophy size={15}/> {t("Personal best","নিজের সেরা")}</span><strong>{best} / {puzzles.length}</strong></div>
    <p className="desk-note">{t("12 original mating puzzles, without repeats in a run. Easier short lines come first. A wrong move or skip costs one life. Scores stay on this device.","১২টি নিজস্ব মাতের পাজল; এক সেশনে পুনরাবৃত্তি নেই। ছোট লাইন আগে। ভুল চাল বা স্কিপে একটি সুযোগ যায়। স্কোর এই ডিভাইসে থাকে।")}</p>
    {active&&<button className="slim-link" onClick={()=>answer(false)}>{t("Skip position · lose a life","স্কিপ করুন · একটি সুযোগ যাবে")}</button>}
    {scores.length>0&&<details className="study-export"><summary>{t("Recent runs","আগের স্প্রিন্ট")}</summary>{scores.slice(0,6).map((s,i)=><div className="run-history" key={i}><span>{s.mode?s.mode+" min":t("Survival","সারভাইভাল")}</span><strong>{s.solved} / {puzzles.length}</strong><time>{new Date(s.date).toLocaleDateString()}</time></div>)}</details>}
  </div>;
  return <RunPosition key={(run?.started||0)+"-"+(run?.at||0)} index={run?.order[Math.min(run.at,run.order.length-1)]??1} active={active} answer={answer} panel={panel}/>;
}
function Coordinates(){
  const {t,cue}=usePreferences();
  const [flip,rotate]=useState(false),[active,setActive]=useState(false),[target,setTarget]=useState("e4"),[score,setScore]=useState(0),[misses,setMisses]=useState(0),[deadline,endAt]=useState(0),[left,setLeft]=useState(30),[best,setBest]=useState(0),[started,markStarted]=useState(false),[feedback,say]=useState("");
  const order=useMemo(()=>Array.from({length:64},(_,i)=>"abcdefgh"[i%8]+(8-Math.floor(i/8))),[]),visible=flip?[...order].reverse():order;
  useEffect(()=>{const saved=readStore<unknown>("coordinateBest",0);if(Number.isInteger(saved)&&Number(saved)>=0&&Number(saved)<=10000)setBest(Number(saved));},[]);
  useEffect(()=>{if(!active)return;const timer=window.setInterval(()=>{const seconds=Math.max(0,Math.ceil((deadline-Date.now())/1000));setLeft(seconds);if(!seconds){setActive(false);cue("success");}},100);return ()=>clearInterval(timer);},[active,deadline,cue]);
  useEffect(()=>{if(!active&&score>best){setBest(score);writeStore("coordinateBest",score);}},[active,score,best]);
  function next(){setTarget(old=>{let n=old;while(n===old)n=order[Math.floor(Math.random()*64)];return n;});}
  function answer(sq:string){if(!active||Date.now()>=deadline)return;if(sq===target){setScore(s=>s+1);say(t("Correct","ঠিক"));cue("move");next();}else{setMisses(n=>n+1);say(t("Try again","আবার চেষ্টা করুন"));cue("error");}}
  return <div className="coordinates-layout"><section><div className="coordinate-top"><span className="label">{flip?t("Black perspective","কালোর দিক থেকে"):t("White perspective","সাদার দিক থেকে")}</span><button className="slim-link" disabled={active} onClick={()=>rotate(!flip)}>{t("Flip board","বোর্ড ঘোরান")}</button></div><div className="coordinate-board" role="group" aria-label={t("Find the square","ঘর খুঁজুন")}>{visible.map((sq,i)=><button key={sq} className={(Math.floor(i/8)+i%8)%2?"dark":"light"} disabled={!active} aria-label={sq} onClick={()=>answer(sq)}>{!active&&<small>{sq}</small>}</button>)}{active&&<span className="coordinate-target" aria-hidden="true">{target}</span>}</div></section>
    <section className="platform-surface"><span className="label">{t("Board vision","বোর্ড চেনা")}</span><h2>{t("Know every","চিনে নিন")} <em className="em">{t("square","প্রতিটি ঘর")}</em><i>.</i></h2><p className="desk-note">{t("Find the named square in 30 seconds. Coordinates disappear while the clock is running.","৩০ সেকেন্ডে বলা ঘর খুঁজুন। ঘড়ি চললে ঘরের নাম লুকিয়ে যাবে।")}</p><div className="run-scoreboard"><div><strong>{score}</strong><span>{t("Correct","ঠিক")}</span></div><div><strong>{left}s</strong><span>{t("Remaining","বাকি")}</span></div><div><strong>{misses}</strong><span>{t("Misses","ভুল")}</span></div></div><div className="coordinate-prompt" aria-live="polite">{active?<><span>{t("Find","খুঁজুন")}</span><strong>{target}</strong></>:started?t("Session complete","সেশন শেষ"):t("Ready when you are.","তৈরি হলে শুরু করুন।")}</div><p role="status" className="desk-note">{feedback}</p><button className="desk-button highlight" disabled={active} onClick={()=>{setScore(0);setMisses(0);setLeft(30);endAt(Date.now()+30000);setActive(true);markStarted(true);say("");next();}}>{started?t("Try again","আবার চেষ্টা"):t("Start 30 seconds","৩০ সেকেন্ড শুরু")}<Timer size={16}/></button><p className="desk-note">{t("Personal best","নিজের সেরা")}: <strong>{best}</strong></p></section>
  </div>;
}
export default function Training({ number }: { number: number }) {
  const {t} = usePreferences();
  const {navigate} = useDesk();
  const current = number === FINISH_TRAINING || (Number.isInteger(number) && number >= 0 && number < 3 + filmLessons.length) ? number : 0;
  const film = current >= 3 && current !== FINISH_TRAINING;
  const tabs = [
    { Icon: Zap, name: t("Tactics sprint", "ট্যাকটিক্স স্প্রিন্ট") },
    { Icon: Crosshair, name: t("Coordinates", "ঘর চেনা") },
    { Icon: RotateCcw, name: t("My mistakes", "নিজের ভুল") },
    { Icon: Clapperboard, name: t("Film studies", "ভিডিওর পাঠ"), target: film ? current : 3 },
    { Icon: Puzzle, name: t("My finishes", "নিজের খেলার মাত"), target: FINISH_TRAINING }
  ];
  return <div className="platform-page training-page">
    <div className="training-tabs" role="group" aria-label={t("Training type", "অনুশীলনের ধরন")}>
      {tabs.map(({Icon, name, target}, i) => <button key={i} aria-pressed={current === (target ?? i)}
        onClick={() => navigate("training", target ?? i)}><Icon size={17}/>{name}</button>)}
    </div>
    <div className={current === 1 || current === FINISH_TRAINING ? "" : "training-stage"}>
      {current === 0 ? <PuzzleSprint/> : current === 1 ? <Coordinates/> : current === 2 ? <RetryPractice/> :
        current === FINISH_TRAINING ? <FinishPractice/> : <FilmPractice key={current} index={current - 3}/>}
    </div>
  </div>;
}
