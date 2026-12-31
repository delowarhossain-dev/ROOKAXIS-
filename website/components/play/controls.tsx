"use client";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  ArrowLeftRight, Box, ChevronFirst, ChevronLast, ChevronLeft, ChevronRight, Clapperboard,
  Download, Expand, Puzzle, Shrink, SlidersHorizontal, Square, Trophy
} from "lucide-react";
import { exportPgn, formatClock, replay, type Color, type Move, type Result } from "@/lib/chess";
import { clocks, type Clock, type RecordGame, type Timing } from "@/lib/match";
import { usePreferences } from "../Preferences";
import { useDesk } from "./DeskContext";
import ChessPieceSvg from "../ChessPieceSvg";
import { Modal } from "../Common";
import { clockAt } from "@/lib/match";

export function Tool({label,children,action,disabled,active}:{label:string;children:ReactNode;action:()=>void;disabled?:boolean;active?:boolean}){
  return <button type="button" disabled={disabled} className="desk-tool" aria-label={label} title={label} onClick={action} aria-pressed={active}>{children}</button>;
}

export function useColor(){
  const {t}=usePreferences();
  return (side:Color)=>side==="w"?t("White","সাদা"):t("Black","কালো");
}
export function useResult(){
  const {t}=usePreferences();
  const color=useColor();
  return (result:Result)=>{
    const reasons:Record<Result["reason"],string>={
      mate:t("Checkmate","কিস্তিমাত"),stalemate:t("Stalemate","স্টেলমেট"),time:t("Time expired","সময় শেষ"),
      resign:t("Resignation","হার মেনে নিয়েছেন"),material:t("Insufficient material","মাত করার মতো ঘুঁটি নেই"),
      fifty:t("Fifty-move rule","পঞ্চাশ চালের নিয়ম"),repetition:t("Threefold repetition","একই অবস্থান তিন বার"),
      agreed:t("By agreement","সম্মতিতে ড্র"),abandoned:t("Player left","খেলোয়াড় চলে গেছেন"),record:t("Imported result","রেকর্ড করা ফল")
    };
    const title=result.winner?color(result.winner)+t(" wins"," জিতেছে"):t("Draw","ড্র");
    return {title,description:reasons[result.reason],score:result.winner==="w"?"1–0":result.winner==="b"?"0–1":"½–½"};
  };
}

export function Confirmation({title,body,accept,close,yes}:{title:string;body:string;accept:()=>void;close:()=>void;yes:string}){
  const {t}=usePreferences();
  return <Modal title={title} onClose={close}>
    <div className="desk-dialog">
      <p>{body}</p>
      <div className="desk-pair">
        <button className="desk-button" onClick={close}>{t("Cancel","বাতিল")}</button>
        <button className="desk-button highlight" onClick={accept}>{yes}</button>
      </div>
    </div>
  </Modal>;
}
export function TimingPicker({timing,onSelect,online=false}:{timing:Timing;onSelect:(clock:Timing)=>void;online?:boolean}){
  const {t}=usePreferences();
  return <fieldset className="desk-field">
    <legend>{t("Time per side","প্রতি পক্ষের সময়")}</legend>
    <div className="time-grid">
      {clocks.map(clock=><button key={clock.minutes} type="button" onClick={()=>onSelect(clock)}
        title={clock.minutes?clock.minutes+t(" minutes + "," মিনিট + ")+clock.bonus+t(" seconds per move"," সেকেন্ড প্রতি চালে"):t("No clock","ঘড়ি ছাড়া")}
        aria-pressed={timing.minutes===clock.minutes}>
        {clock.minutes?<><strong lang="en">{clock.minutes}{clock.bonus?" + "+clock.bonus:""}</strong><span>{clock.minutes===1?t("Bullet","বুলেট"):clock.minutes<10?t("Blitz","ব্লিৎজ"):t("Rapid","র‍্যাপিড")}</span></>:<><strong>∞</strong><span>{t("Untimed","সময়হীন")}</span></>}
      </button>)}
    </div>
    {timing.bonus>0&&<small>{timing.minutes+t(" min • +"," মিনিট • +")+timing.bonus+t("s after each move"," সেকেন্ড প্রতি চালে")}</small>}
    {online&&!timing.minutes&&<small>{t("No clock. Stay connected while playing.","ঘড়ি নেই। খেলার সময় সংযুক্ত থাকুন।")}</small>}
  </fieldset>;
}

export function Frame({children,panel,flip,rotate,tools,finished}:{children:ReactNode;panel:ReactNode;flip:boolean;rotate:()=>void;tools?:ReactNode;finished?:boolean}){
  const {t,cue}=usePreferences();
  const {style,settings,toggle3d}=useDesk();
  const [expanded,setExpanded]=useState(false);
  const stage=useRef<HTMLDivElement>(null);
  useEffect(()=>{if(finished)setExpanded(false);},[finished]);
  useEffect(()=>{
    if(!expanded)return;
    const previous=document.activeElement as HTMLElement|null;
    const key=(e:KeyboardEvent)=>{
      if(document.querySelector("dialog[open]"))return;
      if(e.key==="Escape"){e.preventDefault();setExpanded(false);return;}
      if(e.key!=="Tab")return;
      const nodes=Array.from(stage.current?.querySelectorAll<HTMLElement>('button:not(:disabled), [tabindex="0"], input:not(:disabled), select:not(:disabled), a[href]')||[])
        .filter(node=>node.tabIndex>=0&&node.offsetParent!==null&&!node.closest("[inert]"));
      const first=nodes[0],last=nodes.at(-1);
      if(e.shiftKey&&(document.activeElement===first||!stage.current?.contains(document.activeElement))){
        e.preventDefault();last?.focus();
      }else if(!e.shiftKey&&(document.activeElement===last||!stage.current?.contains(document.activeElement))){
        e.preventDefault();first?.focus();
      }
    };
    const body=document.body;
    const before=body.style.overflow;
    body.style.overflow="hidden";
    document.addEventListener("keydown",key);
    return ()=>{document.removeEventListener("keydown",key);body.style.overflow=before;if(previous?.isConnected)previous.focus();};
  },[expanded]);
  return <>
    <div ref={stage} className={"table-space"+(expanded?" expanded":"")} role={expanded?"dialog":undefined} aria-modal={expanded||undefined} aria-label={expanded?t("Chess board in focus","ফোকাসে দাবার বোর্ড"):undefined}>
      <div className="table-fit">
        {children}
        <div className="board-options">
          <Tool label={t("Flip board","বোর্ড ঘোরান")} action={()=>{cue("switch");rotate();}} active={flip}><ArrowLeftRight size={17}/></Tool>
          <button className="toggle-3d" aria-pressed={style.show3d} onClick={toggle3d} aria-label={t("Studio 3D board","স্টুডিও ৩ডি বোর্ড")} title={style.show3d?t("Switch to Classic 2D","Classic 2D দেখুন"):t("Switch to Studio 3D","Studio 3D দেখুন")}>
            {style.show3d?<Box size={17}/>:<Square size={16}/>}<span lang="en">{style.show3d?"3D":"2D"}</span>
          </button>
          <div className="tool-center">{tools}</div>
          <Tool label={t("Board settings","বোর্ডের সেটিংস")} action={settings}><SlidersHorizontal size={17}/></Tool>
          <Tool label={expanded?t("Exit focus mode","ফোকাস মোড বন্ধ"):t("Focus mode","ফোকাস মোড")} action={()=>setExpanded(!expanded)}>
            {expanded?<Shrink size={17}/>:<Expand size={17}/>}
          </Tool>
        </div>
      </div>
    </div>
    <div className="desk-panel" inert={expanded}>{panel}</div>
  </>;
}

function ClockFace({value,side,active}:{value:Clock;side:Color;active:boolean}){
  const [time,setTime]=useState(Date.now());
  useEffect(()=>{
    if(!active)return;
    setTime(Date.now());
    const interval=window.setInterval(()=>setTime(Date.now()),100);
    return ()=>clearInterval(interval);
  },[active,value.at]);
  const remain=clockAt(value,side,time,active)[side];
  return <span className={"game-time"+(active?" running":"")+(remain<10000?" low":"")} lang="en">{formatClock(remain)}</span>;
}

export function Player({side,name,active,clock,history,away,badge}:{side:Color;name:string;active?:boolean;clock?:Clock;history?:Move[];away?:boolean;badge?:ReactNode}){
  const captured=useMemo(()=>(history||[]).filter(move=>move.color===side&&move.captured).map(move=>move.captured!)
    .sort((a,b)=>"pnbrq".indexOf(a)-"pnbrq".indexOf(b)),[history,side]);
  const {t}=usePreferences();
  return <div className={"board-player"+(active?" turn":"")+(away?" away":"")}>
    <div className={"player-piece "+side}><ChessPieceSvg piece={side==="w"?"K":"k"} size={23}/></div>
    <span className="player-name">{name}</span>
    {away&&<span className="away-tag">{t("Away","অফলাইন")}</span>}
    {captured.length>0&&<span className="captures" aria-hidden="true">{captured.map((piece,i)=><ChessPieceSvg key={i} piece={side==="b"?piece.toUpperCase():piece} size={18}/>)}</span>}
    <span className="player-badge">{badge}</span>
    {clock&&<ClockFace value={clock} side={side} active={!!active}/>}
  </div>;
}

export function usePlayback(count:number,at:number,jump:(at:number)=>void,enabled=true){
  const next=useRef(jump);
  next.current=jump;
  useEffect(()=>{
    if(!enabled)return;
    function key(e:KeyboardEvent){
      const target=e.target as HTMLElement|null;
      if(e.defaultPrevented||e.ctrlKey||e.altKey||e.metaKey||document.querySelector("dialog[open]")||
        target?.closest("input,select,textarea,[contenteditable=true],.tile"))return;
      const nav:Record<string,number>={ArrowLeft:at-1,ArrowRight:at+1,Home:0,End:count};
      if(!(e.key in nav))return;
      e.preventDefault();next.current(Math.max(0,Math.min(nav[e.key],count)));
    }
    window.addEventListener("keydown",key);
    return ()=>window.removeEventListener("keydown",key);
  },[enabled,at,count]);
}

type TravelProps={at:number;count:number;jump:(i:number)=>void};
export function Travel({at,count,jump}:TravelProps) {
  const {t}=usePreferences();
  return <div className="travel">
    <Tool label={t("First position","প্রথম অবস্থান")} disabled={!at} action={()=>jump(0)}><ChevronFirst size={18}/></Tool>
    <Tool label={t("Previous move","আগের চাল")} disabled={!at} action={()=>jump(at-1)}><ChevronLeft size={19}/></Tool>
    <Tool label={t("Next move","পরের চাল")} disabled={at===count} action={()=>jump(at+1)}><ChevronRight size={19}/></Tool>
    <Tool label={t("Last position","শেষ অবস্থান")} disabled={at===count} action={()=>jump(count)}><ChevronLast size={18}/></Tool>
  </div>;
}

export function Moves({history,at,jump,annotate}:{history:Move[];at:number;jump?:(at:number)=>void;annotate?:(i:number)=>ReactNode}){
  const {t}=usePreferences();
  const view=useRef<HTMLDivElement>(null);
  const black=history[0]?.color==="b"?1:0;
  const offset=history.length?Number(history[0].before.split(" ")[5]):1;
  useEffect(()=>{
    const container=view.current;
    const child=container?.querySelector<HTMLElement>(".on");
    if(!container)return;
    if(!at){container.scrollTop=0;return;}
    if(!child)return;
    const top=child.offsetTop;
    if(top<container.scrollTop||top+child.clientHeight>container.scrollTop+container.clientHeight)
      container.scrollTop=top-container.clientHeight/2;
  },[at,history.length]);
  if(!history.length)return <div className="no-moves">{t("Your moves will appear here.","এখানে চালগুলো দেখা যাবে।")}</div>;
  return <div className="move-sheet" ref={view} aria-label={t("Moves","চাল")} lang="en">
    {Array.from({length:Math.ceil((history.length+black)/2)},(_,i)=><div className="move-pair" key={i}>
      <span>{offset+i}.</span>{[i*2-black,i*2+1-black].map(j=>history[j]?
        <button key={j} type="button" className={at===j+1?"on":""} aria-current={at===j+1?"step":undefined}
          onClick={()=>jump?.(j+1)} disabled={!jump}>{history[j].san}{annotate?.(j+1)}</button>:<span key={j}>{j<0?"…":""}</span>)}
    </div>)}
  </div>;
}

export function download(record:RecordGame){
  const pgn=exportPgn(replay(record.start,record.moves),record.ended,record.white,record.black,record.date);
  const url=URL.createObjectURL(new Blob([pgn+"\n"],{type:"application/x-chess-pgn;charset=utf-8"}));
  const link=document.createElement("a");
  link.href=url;
  link.download="rookaxis-"+new Date(record.date).toISOString().slice(0,10)+".pgn";
  link.click();
  window.setTimeout(()=>URL.revokeObjectURL(url),1500);
}
export function PgnButton({game}:{game:RecordGame}){
  const {t}=usePreferences();
  return <button className="desk-button" type="button" onClick={()=>download(game)} title={t("Download PGN","PGN ডাউনলোড")}><Download size={16}/> PGN</button>;
}

export function GameResult({id,result,white,black,plies,children}:{
  id:string;result:{title:string;description:string;score:string};white:string;black:string;plies:number;children:ReactNode
}){
  const {t}=usePreferences();
  const [dismissed,setDismissed]=useState<string|null>(null);
  const close=()=>setDismissed(id);
  const moves=Math.ceil(plies/2);
  return <>
    <section className="result-block" aria-label={t("Game result","খেলার ফলাফল")}>
      <div role="status" aria-atomic="true">
        <span className="label">{result.description}</span>
        <h2>{result.title}<em>.</em></h2>
        <span className="result-inline-score" lang="en">{result.score}</span>
      </div>
      {children}
      <button className="slim-link" type="button" onClick={()=>setDismissed(null)}>{t("View result","ফলাফল দেখুন")}</button>
    </section>
    {dismissed!==id&&<Modal title={t("Game over","খেলা শেষ")} onClose={close}>
      <div className="game-conclusion">
        <div className="conclusion-emblem" aria-hidden="true"><Trophy size={26} strokeWidth={1.4}/></div>
        <span className="label">{result.description}</span>
        <h3>{result.title}<em>.</em></h3>
        <div className="conclusion-score" aria-label={t("Final score","চূড়ান্ত স্কোর")}>
          <span><ChessPieceSvg piece="K" size={26}/><strong>{white}</strong></span>
          <b lang="en">{result.score}</b>
          <span><ChessPieceSvg piece="k" size={26}/><strong>{black}</strong></span>
        </div>
        <p className="desk-note">{moves} {t(moves===1?"move":"moves","চাল")} · {t("Explore the final position and every move.","শেষ অবস্থান ও প্রতিটি চাল আবার দেখুন।")}</p>
        <div className="conclusion-actions">{children}</div>
        <button className="slim-link conclusion-board" type="button" onClick={close}>{t("Keep viewing the board","বোর্ড দেখতে থাকুন")}</button>
      </div>
    </Modal>}
  </>;
}

export function GameFilmActions({game}:{game:RecordGame}){
  const {t}=usePreferences();
  const {look}=useDesk();
  if(!game.ended||!game.moves.length)return null;
  const watch=<button type="button" className="desk-button wide" onClick={()=>look(game,0,true)}><Clapperboard size={17}/>{t("Watch game film","খেলার ভিডিও দেখুন")}</button>;
  if(game.ended.reason!=="mate")return watch;
  return <div className="desk-pair game-film-actions">
    {watch}
    <button type="button" className="desk-button" onClick={()=>look(game,game.moves.length-1,"finish")}>
      <Puzzle size={17}/>{t("Find the finish","শেষ চাল খুঁজুন")}
    </button>
  </div>;
}

export function GameEnd({game,rematch,extra}:{game:RecordGame;rematch?:()=>void;extra?:ReactNode}){
  const {t}=usePreferences();
  const {look}=useDesk();
  const result=useResult()(game.ended!);
  return <GameResult id={game.id} result={result} white={game.white} black={game.black} plies={game.moves.length}>
    {rematch&&<button className="desk-button highlight" onClick={rematch}>{t("Play again","আবার খেলুন")}</button>}
    {extra}
    <div className="desk-pair"><button className="desk-button" onClick={()=>look(game)}>{t("Analyse game","বিশ্লেষণ করুন")}</button><PgnButton game={game}/></div>
    <GameFilmActions game={game}/>
  </GameResult>;
}
