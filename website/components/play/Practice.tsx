"use client";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Check, ChevronDown, Lightbulb, MoveRight, RotateCcw, Search, StepForward } from "lucide-react";
import { Chess, DEFAULT_POSITION, type Color } from "@/lib/chess";
import { dailyIndex, openings, puzzles } from "@/lib/study";
import { complete, progress, type Progress } from "@/lib/storage";
import { Modal } from "../Common";
import { usePreferences } from "../Preferences";
import Board from "../Board";
import { useTrainer } from "../useTrainer";
import { useDesk } from "./DeskContext";
import { Frame, Player, Tool, useColor } from "./controls";

type Kind="puzzles"|"openings";

export default function Practice({kind,number}:{kind:Kind;number:number}){
  const [black,asBlack]=useState(false);
  const [stats,setStats]=useState<Progress>({puzzles:[],perfect:[],openings:[],days:[]});
  const [daily,today]=useState(0);
  const [list,setList]=useState(false);
  const [query,search]=useState("");
  const {navigate}=useDesk();
  const {t,cue}=usePreferences();
  const puzzle=kind==="puzzles";
  useEffect(()=>{setStats(progress());today(dailyIndex());},[]);
  const total=puzzle?puzzles.length:openings.length;
  const index=number>=1&&number<=total?number-1:puzzle?daily:0;
  const label=puzzle?t("Puzzle collection","পাজলের তালিকা"):t("Opening library","ওপেনিংয়ের তালিকা");
  const select=(n:number)=>{navigate(kind,n+1);setList(false);cue("switch");search("");};
  const titles=puzzle?puzzles.map(item=>t(...item.theme)):openings.map(o=>o.name);
  const options=titles.map((name,id)=>({id,name,prefix:puzzle?String(id+1).padStart(2,"0"):openings[id].eco}))
    .filter(({name,prefix,id})=>(name+" "+prefix+" "+(puzzle?puzzles[id].theme.join(" "):openings[id].san.join(" ")))
    .toLowerCase().includes(query.trim().toLowerCase()));
  return <>
    <Lesson key={kind+index+black} puzzle={puzzle} index={index} black={black} asBlack={asBlack}
      daily={daily} select={select} stats={stats} setStats={setStats} openList={()=>{setList(true);cue("open");}}/>
    {list&&<Modal title={label} onClose={()=>{setList(false);search("");}}>
      <div className="desk-dialog">
        <label className="desk-search"><Search size={17}/><input autoFocus type="search" placeholder={puzzle?t("Search by theme","বিষয় খুঁজুন"):t("Find a name, ECO code or move","নাম, ECO কোড বা চাল খুঁজুন")} value={query} onChange={e=>search(e.target.value)}/></label>
        <div className="lesson-list">{options.map(({id,name,prefix})=><button key={id} onClick={()=>select(id)} aria-current={index===id?"step":undefined}>
          <span className="label">{prefix}</span>
          <div><strong>{name}</strong><small>{puzzle?new Chess(puzzles[id].fen).turn()==="w"?t("White to play","সাদার চাল"):t("Black to play","কালোর চাল"):openings[id].san.slice(0,6).join("  ")}</small></div>
          {(puzzle?stats.puzzles.includes(id):stats.openings.includes(id+(black?"b":"w")))?<Check size={16}/>:<MoveRight size={16}/>}
        </button>)}
        {options.length===0&&<p>{t("No matches. Try a different search.","কিছু পাওয়া যায়নি। অন্যভাবে খুঁজুন।")}</p>}</div>
      </div>
    </Modal>}
  </>;
}

function Lesson({puzzle,index,black,asBlack,stats,setStats,daily,select,openList}:{
  puzzle:boolean;index:number;black:boolean;asBlack:(v:boolean)=>void;stats:Progress;setStats:(p:Progress)=>void;
  daily:number;select:(v:number)=>void;openList:()=>void
}){
  const {t,cue}=usePreferences();
  const {style,look}=useDesk();
  const color=useColor();
  const total=puzzle?puzzles.length:openings.length;
  const item=puzzle?puzzles[index]:null;
  const opening=openings[index];
  const name=item?t(...item.theme):opening.name;
  const start=item?item.fen:DEFAULT_POSITION;
  const plan=item?item.san:opening.san;
  const dark=item?item.fen.split(" ")[1]==="b":black;
  const [flip,setFlip]=useState(dark);
  const {props,done,at,help,missed,waiting,hint,reset,follow,game,guided}=useTrainer(start,plan,dark,puzzle);
  const history=useMemo(()=>game.history({verbose:true}),[game]);
  const last=history.at(-1);
  const isDaily=puzzle&&index===daily;
  const player=(side:Color)=><Player side={side} name={color(side)} active={!done&&game.turn()===side}
    badge={(side==="b")===dark?t("You","আপনি"):waiting?t("Replying…","চাল দিচ্ছে…"):""} />;
  useEffect(()=>{
    if(done)setStats(complete(puzzle?"puzzles":"openings",index,dark,guided));
  },[done,dark,index,guided,puzzle,setStats]);
  const next=()=>select((index+1)%total);
  const count=puzzle?stats.puzzles.length:stats.openings.filter(v=>v.endsWith(black?"b":"w")).length;
  const number=t("No. ","নং ")+(index+1);
  const prompt=done?item?last?.san===plan.at(-1)?t(...item.lesson):t("Another route to checkmate. Nicely spotted.","অন্য চালেও মাত হয়। দারুণ খুঁজেছেন।"):
    t("Line complete. Try the other side or test what happens next on the analysis board.","লাইন শেষ। অন্য পক্ষ নিয়ে খেলুন অথবা বিশ্লেষণ বোর্ডে পরের চাল চেষ্টা করুন।"):
    waiting?t("Watch the reply…","প্রতিপক্ষের চালটি দেখুন…"):missed?item?t("Try a different move. Look for a forcing check.","অন্য চাল দিন। বাধ্যতামূলক চেক খুঁজুন।"):t("That is a different line. Try again.","এটি অন্য একটি লাইন। আবার চেষ্টা করুন।"):
    help?(item?t(...item.clue):t("Play ","দিন ")+plan[at])+t(" Look for the highlighted squares."," চিহ্নিত ঘর দুটি দেখুন।"):
    item?(item.san.length===1?t("Find checkmate in one move.","এক চালে মাত করুন।"):t("Force mate in two moves.","দুই চালে মাত করুন।")):
    t("Play the next move from memory. Use a hint to learn the line.","মনে করে পরের চালটি দিন। শিখতে ইঙ্গিত দেখুন।");
  const panel=<div className="training">
    <div className="desk-line">
      <span className="label">{isDaily?t("Daily puzzle","আজকের পাজল"):puzzle?number:opening.eco}</span>
      <button className="collection" onClick={openList}>{puzzle?t("All puzzles","সব পাজল"):t("All openings","সব ওপেনিং")}<ChevronDown size={15}/></button>
    </div>
    <div className="training-title">
      <h2>{done?(puzzle?t("Checkmate","কিস্তিমাত"):t("Line complete","লাইন শেষ")):name}<em>.</em></h2>
      <p aria-live="polite" className={missed?"mistake":""}>{prompt}</p>
    </div>
    {!item&&<div className="desk-switch" role="group" aria-label={t("Play as","পক্ষ বাছুন")}>
      {(["w","b"] as const).map(side=><button key={side} aria-pressed={(side==="b")===black} onClick={()=>{asBlack(side==="b");cue("switch");}}>{color(side)}</button>)}
    </div>}
    <div className="line-trace" aria-label={t("Move sequence","চালের ক্রম")} lang="en">
      {plan.map((_,i)=><span key={i} className={i<at?"played":i===at?"now":""}>{history[i]?.san||(i===at&&help?plan[i]:"·")}</span>)}
    </div>
    <div className="desk-pair">
      <button className="desk-button" onClick={reset}><RotateCcw size={16}/>{t("Restart","আবার শুরু")}</button>
      {done?<button className="desk-button" onClick={()=>look({id:"line-"+Date.now(),date:Date.now(),start,moves:history.map(m=>m.lan),
        white:"White",black:"Black",kind:"study",ended:null})}>{t("Analyse","বিশ্লেষণ")}</button>:
        <button className="desk-button" disabled={waiting} aria-pressed={help} onClick={hint}><Lightbulb size={16}/>{help?t("Hide hint","ইঙ্গিত লুকান"):t("Hint","ইঙ্গিত")}</button>}
    </div>
    {done?<button className="desk-button highlight wide" onClick={next}>{puzzle?t("Next puzzle","পরের পাজল"):t("Next opening","পরের ওপেনিং")}<ArrowRight size={17}/></button>:
      <button className="desk-button wide" disabled={waiting} onClick={follow}>{t("Show this move","এই চালটি দেখান")}<StepForward size={17}/></button>}
    <div className="lesson-foot">
      <div className="desk-line"><span>{count} / {total} {puzzle?t("solved","সমাধান"):t("practised","অনুশীলন")}</span>
        <button className="slim-link" onClick={next}>{t("Skip","এড়িয়ে যান")}<ArrowRight size={14}/></button></div>
      <div className="progress-ticks">{Array.from({length:total},(_,i)=><button key={i} aria-label={(puzzle?t("Puzzle ","পাজল "):t("Opening ","ওপেনিং "))+(i+1)}
        onClick={()=>select(i)} className={(puzzle?stats.puzzles.includes(i):stats.openings.includes(i+(black?"b":"w")))?"learned":""}
        aria-current={i===index?"step":undefined}/>)}</div>
    </div>
  </div>;
  return <Frame finished={done} panel={panel} flip={flip} rotate={()=>setFlip(!flip)} tools={<>
    <Tool label={t("Restart","আবার শুরু")} action={reset}><RotateCcw size={16}/></Tool>
    {!done&&<Tool label={t("Hint","ইঙ্গিত")} action={hint} disabled={waiting} active={help}><Lightbulb size={17}/></Tool>}
    <span className="ready-hint" lang="en">{at} / {plan.length}</span>
    <Tool label={t("Next exercise","পরের অনুশীলন")} action={next}><ArrowRight size={17}/></Tool>
  </>}>
    {player(flip?"w":"b")}
    <Board {...style} {...props} flip={flip} label={name}/>
    {player(flip?"b":"w")}
  </Frame>;
}
