"use client";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  ArrowUpRight, BookOpen, Bookmark, BrainCircuit, Check, ChevronDown, FileInput, FolderOpen, Gauge,
  GitBranch, Pause, Play, RotateCcw, Square, StepForward, TrendingUp
} from "lucide-react";
import { Chess, DEFAULT_POSITION, importGame, notation, parseMove, replay, soundFor, verdict, type PlayMove, type Color, type Move } from "@/lib/chess";
import { endVariation, scoreText, type Variation } from "@/lib/engine";
import { reviewGame, type MoveGrade } from "@/lib/review";
import { saveGame } from "@/lib/storage";
import { type RecordGame } from "@/lib/match";
import { recognizeOpening } from "@/lib/study";
import { ENGINE_SOURCE, withBasePath } from "@/lib/config";
import Board from "../Board";
import { usePreferences } from "../Preferences";
import { CopyButton, Modal } from "../Common";
import { type ReviewState, type Study, useDesk } from "./DeskContext";
import { Frame, Moves, PgnButton, Player, Tool, Travel, useColor, usePlayback, useResult } from "./controls";
import { useEngine } from "./useEngine";
import GameReport, { QualityBadge } from "./GameReport";
import { SaveRetries } from "./RetryPractice";

const example="1. e4 e5 2. Nf3 d6 3. Bc4 Bg4 4. Nc3 g6 5. Nxe5 Bxd1 6. Bxf7+ Ke7 7. Nd5#";
const blank:RecordGame={id:"blank",start:DEFAULT_POSITION,moves:[],white:"White",black:"Black",ended:null,kind:"study",date:0};
const presets=[{depth:12,time:900},{depth:17,time:2900},{depth:24,time:9500}];
function InputGame({load,close}:{load:(item:RecordGame)=>void;close:()=>void}){
  const {t}=usePreferences();
  const [value,set]=useState("");
  const [error,setError]=useState("");
  const tooLarge=t("Choose a single PGN or FEN smaller than 120 KB.","১২০ কেবির কম একটি PGN বা FEN বেছে নিন।");
  function submit(event:FormEvent){
    event.preventDefault();
    try{
      const data=importGame(value);
      load({...data,kind:"study",id:"import-"+Date.now(),date:Date.now()});
      close();
    }catch{
      setError(t("Could not read this game. Check the moves, or paste a full FEN with both kings.","খেলা পড়া যায়নি। চালগুলো ঠিক আছে কি না দেখুন, অথবা দুই রাজাসহ পুরো FEN দিন।"));
    }
  }
  return <Modal title={t("Import PGN or FEN","PGN বা FEN আনুন")} onClose={close}>
    <form className="desk-dialog" onSubmit={submit}>
      <label htmlFor="notation">{t("Paste one finished game or a position for study.","পড়ার জন্য একটি শেষ হওয়া খেলা বা পজিশন পেস্ট করুন।")}</label>
      <textarea id="notation" spellCheck={false} lang="en" placeholder="1. e4 e5 2. Nf3 Nc6 …" value={value}
        onChange={e=>{set(e.target.value);setError("");}} rows={6}/>
      <div className="desk-line"><label className="file-select"><FolderOpen size={16}/>{t("Choose file","ফাইল বাছুন")}
        <input type="file" accept=".pgn,.fen,.txt,text/plain,application/x-chess-pgn" onChange={async e=>{
          const file=e.target.files?.[0];
          if(!file)return;
          if(file.size>120000){setError(tooLarge);return;}
          try {set(await file.text());setError("");}catch{setError(t("File unavailable.","ফাইলটি খোলা যায়নি।"));}
        }}/>
      </label>
        <button type="button" className="slim-link" onClick={()=>{set(example);setError("");}}>{t("Use example","নমুনা নিন")}<BookOpen size={15}/></button>
      </div>
      {error&&<p className="mistake" role="alert">{error}</p>}
      <button type="submit" disabled={!value.trim()} className="desk-button highlight">{t("Open position","পজিশন খুলুন")}<ArrowUpRight size={17}/></button>
    </form>
  </Modal>;
}

function evalText(v?:Variation) {
  if(!v)return "…";
  if(!v.depth&&Math.abs(v.cp)===100000)return v.cp>0?"1–0":"0–1";
  return scoreText(v);
}
function bounded(v:number){return Math.tanh(v/520);}

function EvaluationGraph({history,rows,at,jump}:{history:Move[];rows:Variation[];at:number;jump:(i:number)=>void}){
  const {t}=usePreferences();
  const size=history.length;
  const x=(i:number)=>+(i*600/Math.max(1,size)).toFixed(1);
  const y=(i:number)=>+(50-46*bounded(rows[i].cp)).toFixed(2);
  const path=rows.map((_,i)=>(i?"L":"M")+x(i)+" "+y(i)).join(" ");
  const selected=Math.max(0,Math.min(rows.length-1,at));
  const last=rows.length-1;
  if(last<1)return null;
  return <div className="graph" aria-label={t("Game evaluation","খেলার মূল্যায়ন")}>
    <svg preserveAspectRatio="none" viewBox="0 0 600 100" aria-hidden="true">
      <path fill="#cfd5c7" d={path+" V100 H0 Z"}/>
      <path stroke="#858979" strokeWidth="1" strokeDasharray="4 4" d="M0 50H600"/>
      <path d={path} fill="none" stroke="#c3f952" strokeWidth="2"/>
      <path d={"M"+x(selected)+" 0V100"} stroke="#6f9353" strokeWidth="2"/>
      <circle cx={x(selected)} cy={y(selected)} r="4" fill="#e4ff98" stroke="#233117" strokeWidth={2}/>
    </svg>
    <input type="range" min={0} max={size} value={at} onChange={e=>jump(Number(e.target.value))}
      aria-label={t("Seek position on graph","গ্রাফে চাল বাছুন")} aria-valuetext={history[at-1]?.san||t("Start","শুরু")}/>
  </div>;
}

export default function Review({initial,remember}:{initial?:ReviewState;remember:(state:ReviewState)=>void}){
  const {t,cue}=usePreferences();
  const color=useColor();
  const describe=useResult();
  const {style,notice,navigate}=useDesk();
  const [record,change]=useState<RecordGame>(initial?.game||blank);
  const [at,seek]=useState(initial?.at??0);
  const [branches,setBranches]=useState<Study[]>(initial?.branches||[]);
  const [flip,rotate]=useState(initial?.flip??false);
  const [modal,input]=useState(false);
  const [engine,toggle]=useState(initial?.engine??true);
  const [resolved,setResolved]=useState(false);
  const [retry,reread]=useState(0);
  const [power,strength]=useState(initial?.power??0);
  const [numLines,lines]=useState(initial?.numLines??3);
  const [rows,report]=useState<Variation[]>(initial?.rows||[]);
  const [grades,setGrades]=useState<MoveGrade[]>(initial?.grades||[]);
  const [running,run]=useState(false);
  const [auto,autoplay]=useState(false);
  const [failure,error]=useState(false);
  const [pv,best]=useState<{fen:string;lines:Variation[]}>();
  const [hover,point]=useState(-1);
  const [fileId,mark]=useState<string|null>(null);
  const client=useEngine();
  const game=useMemo(()=>replay(record.start,record.moves,at),[record,at]);
  const all=useMemo(()=>replay(record.start,record.moves),[record]);
  const history=useMemo(()=>all.history({verbose:true}),[all]);
  const opening=useMemo(()=>record.start===DEFAULT_POSITION?
    recognizeOpening(history.slice(0,at).map(m=>m.san)):undefined,[record.start,history,at]);
  const fen=game.fen();
  const currentLines=pv?.fen===fen?pv.lines:[];
  useEffect(()=>{
    remember({game:record,at,branches,rows,grades,flip,engine,power,numLines});
  },[remember,record,at,branches,rows,grades,flip,engine,power,numLines]);
  const ended=useMemo(()=>verdict(game),[game]);
  const last=history[at-1];
  const count=history.length;
  const ongoing=useRef(record);
  ongoing.current=record;
  useEffect(()=>{
    if(!auto)return;
    if(at>=count){autoplay(false);return;}
    const timer=setTimeout(()=>{seek(at+1);cue(soundFor(history[at]));},980);
    return ()=>clearTimeout(timer);
  },[at,count,auto,cue,history]);

  useEffect(()=>{
    best(undefined);point(-1);error(false);setResolved(false);
    if(!engine||ended||running||auto)return;
    const control=new AbortController();
    const id=window.setTimeout(()=>{
      client.current!.search({fen,...presets[power],lines:numLines,signal:control.signal,
        progress:(positions)=>{if(!control.signal.aborted)best({fen,lines:positions});}
      }).then(result=>{if(!control.signal.aborted){best({fen,lines:result.lines});setResolved(true);}})
        .catch(()=>{if(!control.signal.aborted)error(true);});
    },130);
    return ()=>{control.abort();clearTimeout(id);};
  },[fen,ended,engine,retry,power,numLines,running,auto,client]);
  useEffect(()=>{
    if(!running)return;
    const ctrl=new AbortController();
    const batch=record;
    report([]);setGrades([]);error(false);
    async function evaluate(){
      await reviewGame(client.current!,batch.start,batch.moves,ctrl.signal,result=>{
        if(ctrl.signal.aborted||batch!==ongoing.current)return;
        report(result.rows);setGrades(result.grades);
      });
      if(!ctrl.signal.aborted)run(false);
    }
    evaluate().catch(()=>{if(!ctrl.signal.aborted){run(false);error(true);}});
    return ()=>ctrl.abort();
  },[running,record,client]);

  const jump=(i:number)=>{
    autoplay(false);
    if(at!==i)cue(i&&i>at?soundFor(history[i-1]):"move");
    seek(i);
  };
  usePlayback(count,at,jump);
  const load=(game:RecordGame,n=game.moves.length,branch?:Study[])=>{
    autoplay(false);run(false);report([]);setGrades([]);setBranches(branch||[]);
    change(game);seek(n);mark(null);best(undefined);cue("open");
  };
  function add(moves:string[]){
    if(!moves.length||running||ended)return;
    if(moves.every((move,i)=>move===record.moves[at+i])){jump(at+moves.length);return;}
    const history=record.moves.slice(0,at).concat(moves);
    const result=replay(record.start,history);
    const updated:RecordGame={...record,kind:"study",id:"study-"+Date.now(),date:Date.now(),moves:history,ended:verdict(result)};
    const branch=at<count?[{game:record,at},...branches].slice(0,16):branches;
    load(updated,history.length,branch);
    cue(soundFor(result.history({verbose:true}).at(-1)!));
  }
  const onPlay:PlayMove=(from,to,promotion)=>add([from+to+(promotion||"")]);
  const save=()=>{
    const item=record.id==="blank"?{...record,id:"position-"+Date.now(),date:Date.now()}:record;
    const stored=saveGame(item);
    notice(stored?t("Saved to your library.","লাইব্রেরিতে রাখা হয়েছে।"):t("Storage unavailable. Download a PGN instead.","সংরক্ষণ করা যায়নি। PGN ডাউনলোড করুন।"));
    if(stored)mark(record.id);
    cue(stored?"success":"error");
  };
  const activeScore=endVariation(game)||(!running&&engine?currentLines[0]:null)||rows[at];
  const player=(side:Color)=>{
    const name=side==="w"?record.white:record.black;
    return <Player side={side} name={name==="White"||name==="Black"?color(side):name}
      active={!ended&&game.turn()===side} history={history.slice(0,at)}
      badge={game.turn()===side?(ended?describe(ended).title:game.isCheck()?t("Check","কিস্তি"):t("To move","চাল")):undefined}/>;
  };
  const watch=()=>{
    if(!auto&&at===count)seek(0);
    autoplay(!auto);
  };
  const worst=useMemo(()=>grades.reduce((pick,move)=>move.loss>pick.loss?{at:move.ply,loss:move.loss}:pick,{at:0,loss:5}),[grades]);
  const viewed=rows.length===count+1;
  const variations=running||!engine||auto||ended?[]:currentLines;
  const hint=variations[hover]?.moves[0];
  const panel=<div className="review">
    <div className="review-tools">
      <button className="desk-button" onClick={()=>input(true)}><FileInput size={17}/>{t("Import","ইমপোর্ট")}</button>
      <button className="desk-button" onClick={save} disabled={fileId===record.id}>{fileId===record.id?<Check size={16}/>:<Bookmark size={16}/>}{fileId===record.id?t("Saved","রাখা হয়েছে"):t("Save","রাখুন")}</button>
      <PgnButton game={record.id==="blank"?{...record,date:Date.now()}:record}/>
      <Tool label={t("New board","নতুন বোর্ড")} action={()=>load(blank,0,record.id!=="blank"?[{game:record,at},...branches]:[])}><RotateCcw size={16}/></Tool>
    </div>
    <div className="engine-head">
      <strong>Stockfish 19</strong>
      <span className="label">{activeScore?.depth?t("Depth ","গভীরতা ")+activeScore.depth:""}</span>
      <button className="desk-toggle" role="switch" aria-label={t("Engine evaluation","ইঞ্জিন মূল্যায়ন")} aria-checked={engine} onClick={()=>{toggle(!engine);if(running)run(false);cue("switch");}}><i/></button>
    </div>
    {engine&&<>
      <div className="evaluation">
        <strong lang="en">{evalText(activeScore)}</strong>
        <div><i style={{width:(activeScore?50+49*bounded(activeScore.cp):50)+"%"}}/></div>
        <span lang="en">{resolved?"✓":" "}</span>
      </div>
      {failure?<div className="desk-line mistake" role="alert">{t("Engine unavailable","ইঞ্জিন চালু হয়নি")}<button onClick={()=>reread(i=>i+1)}>{t("Retry","আবার চেষ্টা")}</button></div>:
      running?<div className="review-progress" role="status"><p className="desk-note">{t("Classifying moves","চালের মান যাচাই হচ্ছে")}　{grades.length} / {count}</p><progress aria-label={t("Game review progress","খেলা বিশ্লেষণের অগ্রগতি")} max={count||1} value={grades.length}/></div>:
      ended?<p className="desk-note">{describe(ended).description} · {describe(ended).title}</p>:
      auto?<p className="desk-note">{t("Pause replay to see engine lines.","ইঞ্জিনের চাল দেখতে রিপ্লে থামান।")}</p>:
      <div className="analysis-lines" onMouseLeave={()=>point(-1)}>
        {variations.length?variations.map((line,i)=>{
          const moves=notation(game,line.moves.slice(0,6));
          return <button key={i} lang="en" type="button" disabled={!moves.length} onMouseEnter={()=>point(i)} onFocus={()=>point(i)}
            onBlur={()=>point(-1)} onClick={()=>add(line.moves.slice(0,1))} title={t("Play ","চাল দিন ")+moves[0]}>
            <b>{scoreText(line)}</b><span>{moves.join("  ")}</span><StepForward size={13}/>
          </button>;
        }):<p className="desk-note" role="status">{t("Calculating lines…","চাল হিসাব হচ্ছে…")}</p>}
      </div>}
      <div className="review-options">
        <label><Gauge size={14}/><select aria-label={t("Search depth","অনুসন্ধানের গভীরতা")} value={power} onChange={e=>strength(+e.target.value)}>
          <option value={0}>{t("Quick","দ্রুত")}</option><option value={1}>{t("Standard","সাধারণ")}</option><option value={2}>{t("Deep","গভীর")}</option>
        </select></label>
        <label><GitBranch size={14}/><select aria-label={t("Engine lines","ইঞ্জিন লাইন")} value={numLines} onChange={e=>lines(+e.target.value)}>
          {[1,2,3,4,5].map(n=><option key={n} value={n}>{n} {t(n===1?"line":"lines","লাইন")}</option>)}
        </select></label>
      </div>
    </>}
    <div className="history-heading">
      <strong lang={opening?"en":undefined}>{opening?.name||t("Moves","চাল")}</strong>
      <button className="slim-link" disabled={!count} onClick={()=>{autoplay(false);toggle(true);run(!running);}}>
        {running?<><Square size={12}/>{t("Stop","থামান")}</>:<><TrendingUp size={15}/>{t("Review game","খেলা বিশ্লেষণ")}</>}
      </button>
    </div>
    <EvaluationGraph rows={rows} history={history} at={at} jump={jump}/>
    {viewed && !running && grades.length > 0 && <SaveRetries key={record.id} grades={grades} history={history} side={record.kind==="local"?undefined:record.side}/>}
    <GameReport grades={grades} history={history} at={at} jump={jump} running={running}/>
    {viewed&&worst.at>0&&<button className="review-turn" onClick={()=>jump(worst.at-1)}>
      {t("Largest swing","বড় পরিবর্তন")}　{history[worst.at-1]?.san}
      <span lang="en">{evalText(rows[worst.at-1])} → {evalText(rows[worst.at])}</span>
    </button>}
    {branches.length>0&&<button className="slim-link" onClick={()=>load(branches[0].game,branches[0].at,branches.slice(1))}><GitBranch size={15}/>{t("Back to previous line","আগের লাইনে ফিরুন")}</button>}
    <Moves history={history} at={at} jump={jump} annotate={i=>grades[i-1]?<QualityBadge grade={grades[i-1]} compact/>:null}/>
    <button className="slim-link" disabled={running||auto} onClick={()=>navigate("coach",1)}>
      <BrainCircuit size={16}/>{t("Ask ChessMind about this position","এই অবস্থান নিয়ে ChessMind-কে জিজ্ঞেস করুন")}
    </button>
    <details className="fen-row">
      <summary>FEN<ChevronDown size={15}/></summary>
      <div><code>{fen}</code><CopyButton text={fen}/></div>
    </details>
    <div className="engine-links">
      <a href={ENGINE_SOURCE} target="_blank" rel="noopener noreferrer">Stockfish.js <ArrowUpRight size={11}/></a>
      <a href={withBasePath("/engine/Copying.txt")} target="_blank" rel="noopener noreferrer">GPL v3</a>
    </div>
    {modal&&<InputGame load={item=>load(item)} close={()=>input(false)}/>}
  </div>;
  return <Frame flip={flip} rotate={()=>rotate(!flip)} panel={panel} tools={<>
    <Travel at={at} count={count} jump={jump}/>
    <Tool label={auto?t("Pause","থামান"):t("Replay moves","চালগুলো আবার দেখুন")} action={watch} disabled={!count||running}>
      {auto?<Pause size={16}/>:<Play size={15}/>}
    </Tool>
  </>}>
    {player(flip?"w":"b")}
    <Board {...style} flip={flip} fen={fen} last={last} disabled={running||!!ended||auto} onPlay={onPlay} hint={hint?parseMove(hint):undefined}/>
    {player(flip?"b":"w")}
  </Frame>;
}
