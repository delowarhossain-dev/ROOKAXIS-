"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Cpu, Flag, Handshake, RotateCcw, Shuffle, Users } from "lucide-react";
import { DEFAULT_POSITION, opposite, parseMove, replay, soundFor, type Color, type PlayMove } from "@/lib/chess";
import { clocks, flag, finishMatch, makeMatch, playMove, takeBack, type Match, type Setup, type Side } from "@/lib/match";
import { saveGame, savedMatch, writeStore } from "@/lib/storage";
import { levels } from "@/lib/engine";
import { usePreferences } from "../Preferences";
import ChessPieceSvg from "../ChessPieceSvg";
import Board from "../Board";
import { useDesk } from "./DeskContext";
import { Confirmation, Frame, GameEnd, Moves, Player, TimingPicker, Travel, useColor, usePlayback } from "./controls";
import { useEngine } from "./useEngine";

export function Sides({side,choose}:{side:Side;choose:(value:Side)=>void}){
  const {t}=usePreferences();
  const name=useColor();
  return <fieldset className="desk-field">
    <legend>{t("Play as","পক্ষ বাছুন")}</legend>
    <div className="side-picker">
      {(["w","random","b"] as const).map(s=><button key={s} type="button" aria-pressed={s===side} onClick={()=>choose(s)}>
        {s==="random"?<><Shuffle size={17}/>{t("Random","যেকোনো")}</>:<><span><ChessPieceSvg piece={s==="w"?"K":"k"} size={20}/></span>{name(s)}</>}
      </button>)}
    </div>
  </fieldset>;
}
const startChoices:Setup={bot:true,side:"w",timing:clocks[0],level:1};
export default function PlayGame(){
  const {t,cue}=usePreferences();
  const {style,notice,look}=useDesk();
  const color=useColor();
  const [choices,setChoices]=useState(startChoices);
  const [match,setMatch]=useState<Match|null>(null);
  const [ready,setReady]=useState(false);
  const [orient,setOrient]=useState(false);
  const [problem,setProblem]=useState(false);
  const [retry,again]=useState(0);
  const [confirm,ask]=useState<"resign"|"draw"|null>(null);
  const [position,seek]=useState<number|null>(null);
  const failedSave=useRef(false);
  const client=useEngine();

  useEffect(()=>{
    const found=savedMatch();
    if(found){
      setMatch(flag(found,Date.now()));
      setChoices(found.setup);setOrient(found.setup.bot&&found.side==="b");
    }
    setReady(true);
  },[]);
  const game=useMemo(()=>replay(DEFAULT_POSITION,match?.moves||[]),[match?.moves]);
  const history=useMemo(()=>game.history({verbose:true}),[game]);
  const at=position==null?history.length:Math.min(position,history.length);
  const past=at<history.length;
  const view=useMemo(()=>past?replay(DEFAULT_POSITION,match!.moves,at):game,[game,past,at,match]);
  const active=!!match&&!match.ended;
  const thinking=active&&match.setup.bot&&match.side!==game.turn();
  const timed=active&&!!match.setup.timing.minutes;
  const fen=game.fen();

  useEffect(()=>{
    if(!match||!ready)return;
    const ok=match.ended?saveGame(match):true;
    // Keep the final board and result recoverable until the player starts over.
    const stored=writeStore("match",match);
    if((!ok||!stored)&&!failedSave.current){
      failedSave.current=true;
      notice(t("Game storage is unavailable. Export a PGN to keep this game.","সংরক্ষণ করা যাচ্ছে না। খেলাটি রাখতে PGN ডাউনলোড করুন।"));
    }
  },[match,ready,notice,t]);

  useEffect(()=>{
    if(!timed||!match)return;
    const remaining=match.clock[game.turn()]-(Date.now()-match.clock.at);
    const id=window.setTimeout(()=>{
      setMatch(current=>current?flag(current,Math.max(Date.now(),match.clock.at+match.clock[game.turn()])):current);
    },Math.max(0,remaining));
    return ()=>clearTimeout(id);
  },[match,timed,game]);

  useEffect(()=>{
    if(!thinking||!match)return;
    const control=new AbortController();
    setProblem(false);
    const {skill,depth,time}=levels[match.setup.level];
    const began=Date.now();
    let timer:number|undefined;
    client.current!.search({fen,skill,depth,time,signal:control.signal}).then(({best})=>{
      if(control.signal.aborted)return;
      timer=window.setTimeout(()=>{
        if(control.signal.aborted)return;
        const updated=playMove(match,best,Date.now());
        if(updated.moves.length>match.moves.length){
          const move=replay(DEFAULT_POSITION,updated.moves).history({verbose:true}).at(-1)!;
          cue(soundFor(move));
        }
        setMatch(current=>current===match?updated:current);
      },Math.max(0,480-(Date.now()-began)));
    }).catch(()=>{if(!control.signal.aborted)setProblem(true);});
    return ()=>{control.abort();clearTimeout(timer);};
  },[client,thinking,match,fen,retry,cue]);
  useEffect(()=>{if(!active){ask(null);setProblem(false);}},[active]);

  const start=(uci?:string)=>{
    const next=makeMatch(choices,Date.now());
    const playNow=uci&&(!choices.bot||next.side==="w");
    setOrient(choices.bot&&next.side==="b");
    setMatch(playNow?playMove(next,uci,Date.now()):next);
    setProblem(false);seek(null);ask(null);
    cue(playNow?"move":"open");
  };
  const onPlay:PlayMove=(from,to,promotion)=>{
    if(!ready||thinking||past||match?.ended)return;
    const uci=from+to+(promotion||"");
    if(!match){start(uci);return;}
    const updated=playMove(match,uci,Date.now());
    if(updated.moves.length!==match.moves.length){
      const copy=replay(DEFAULT_POSITION,match.moves);
      cue(soundFor(copy.move(parseMove(uci))));
    }
    setMatch(updated);
  };
  const jump=(i:number)=>{seek(i===history.length?null:i);cue("move");};
  usePlayback(history.length,at,jump,!!match);
  const settings=<div className="play-options">
    <div className="desk-switch" role="group" aria-label={t("Opponent","প্রতিপক্ষ")}>
      {[true,false].map(bot=><button key={String(bot)} aria-pressed={choices.bot===bot} onClick={()=>{
        setChoices({...choices,bot});setOrient(bot&&choices.side==="b");cue("switch");
      }}>{bot?<><Cpu size={17}/>{t("Computer","কম্পিউটার")}</>:<><Users size={17}/>{t("Two players","দুই খেলোয়াড়")}</>}</button>)}
    </div>
    {choices.bot?<div className="strength-block">
      <div className="desk-line"><label htmlFor="skill">Stockfish 19</label><span>{t(...levels[choices.level].name)}</span></div>
      <div className="skill-line"><input type="range" id="skill" min={0} max={levels.length-1} value={choices.level}
        aria-label={t("Computer strength","কম্পিউটারের শক্তি")} aria-valuetext={t(...levels[choices.level].name)}
        style={{"--fraction":choices.level*100/(levels.length-1)+"%"} as React.CSSProperties}
        onChange={e=>{setChoices({...choices,level:Number(e.target.value)});cue("switch");}}/>
        <div aria-hidden="true" className="skill-numbers">{levels.map((l,i)=><span key={l.skill} className={i===choices.level?"selected":""}>{i+1}</span>)}</div>
      </div>
    </div>:<p className="desk-note">{t("Play on the same device. Take turns at the board. Use the flip button to change the view.","একই ডিভাইসে পালা করে খেলুন। বোর্ড ঘোরানোর বাটনে চাপ দিয়ে দিক বদলান।")}</p>}
    <TimingPicker timing={choices.timing} onSelect={timing=>{setChoices({...choices,timing});cue("switch");}}/>
    {choices.bot&&<Sides side={choices.side} choose={side=>{setChoices({...choices,side});setOrient(side==="b");cue("switch");}}/>}
    <button className="desk-button highlight wide" disabled={!ready} onClick={()=>start()}>
      {t("Start game","খেলা শুরু করুন")}<ArrowRight size={18}/>
    </button>
  </div>;

  const panel=!match?settings:<div className="playing">
    {match.ended?<GameEnd game={match} rematch={()=>start()} extra={<button className="desk-button" onClick={()=>{writeStore("match",null);setMatch(null);seek(null);}}>{t("Change settings","সেটিংস বদলান")}</button>}/>:
      <div className="match-info">
        <div className="label"><i className="live-dot"/>{match.setup.bot?"Stockfish 19":t("Pass and play","একই বোর্ডে খেলা")}{match.setup.bot?"  /  "+t(...levels[match.setup.level].name):""}</div>
        <h2 aria-live="polite">{past?t("Replay","আবার দেখুন"):problem&&thinking?t("Engine paused","ইঞ্জিন থেমেছে"):
          thinking?t("Thinking…","ভাবছে…"):game.isCheck()?t("Check!","কিস্তি!"):match.setup.bot?t("Your move","আপনার চাল"):color(game.turn())+t(" to play","র চাল")}</h2>
      </div>}
    {problem&&thinking&&<><p className="desk-note">{t("The engine could not load. Check your connection and try again.","ইঞ্জিন চালু হয়নি। সংযোগ দেখে আবার চেষ্টা করুন।")}</p>
      <button className="desk-button highlight" onClick={()=>again(i=>i+1)}>{t("Retry","আবার চেষ্টা করুন")}</button></>}
    <div className="desk-line"><h3>{t("Moves","চাল")}</h3><span className="label">{Math.ceil(at/2)} / {Math.ceil(history.length/2)}</span></div>
    <Moves history={history} at={at} jump={jump}/>
    {!match.ended&&history.length>0&&<button type="button" className="slim-link" onClick={()=>look(match,at)}>{t("Review & classify moves","চালের মান বিশ্লেষণ করুন")}<ArrowRight size={15}/></button>}
    {past&&<button className="desk-button highlight" onClick={()=>jump(history.length)}>{t("Latest position","শেষ অবস্থান দেখুন")}<ArrowRight size={17}/></button>}
    {active&&<div className="game-actions">
      <button onClick={()=>{setMatch(takeBack(match,Date.now()));seek(null);cue("switch");}}
        disabled={!history.length||(match.setup.bot&&match.side==="b"&&history.length<2)}><RotateCcw size={15}/>{t("Take back","চাল ফেরত")}</button>
      {!match.setup.bot&&<button onClick={()=>ask("draw")}><Handshake size={16}/>{t("Draw","ড্র")}</button>}
      <button onClick={()=>ask("resign")}><Flag size={15}/>{t("Resign","হার মানুন")}</button>
    </div>}
    {confirm&&active&&<Confirmation title={confirm==="resign"?t("Resign game?","হার মানবেন?"):t("Agree to a draw?","খেলা ড্র হবে?")}
      body={confirm==="resign"?t("Your opponent will win this game.","এই খেলায় আপনার প্রতিপক্ষ জিতবেন।"):t("Confirm only if both players agree.","দুই খেলোয়াড় রাজি থাকলে নিশ্চিত করুন।")}
      yes={confirm==="resign"?t("Resign","হার মানুন"):t("Accept draw","ড্র করুন")} close={()=>ask(null)}
      accept={()=>{ask(null);seek(null);setMatch(finishMatch(match,confirm==="draw"?{reason:"agreed",winner:null}:{reason:"resign",winner:opposite(match.setup.bot?match.side:game.turn())},Date.now()));cue("switch");}}/>}
  </div>;
  const player=(side:Color)=>{
    const setup=match?.setup||choices;
    const mine=match?.side||choices.side;
    const name=!setup.bot?color(side):mine==="random"?color(side):side===mine?t("You","আপনি"):"Stockfish 19";
    const time=setup.timing.minutes*60000;
    return <Player side={side} name={name} active={active&&game.turn()===side}
      clock={time?(match?.clock||{w:time,b:time,at:0}):undefined} history={history.slice(0,at)}/>;
  };
  return <Frame finished={!!match?.ended} panel={panel} flip={orient} rotate={()=>setOrient(!orient)} tools={match?<Travel at={at} count={history.length} jump={jump}/>:<span className="ready-hint">{style.show3d?"Studio 3D":t("Classic chess","ক্লাসিক দাবা")}</span>}>
    {player(orient?"w":"b")}
    <Board {...style} fen={view.fen()} flip={orient} last={history[at-1]} onPlay={onPlay}
      disabled={!ready||past||thinking||!!match?.ended||(!match&&choices.bot&&choices.side!=="w")}/>
    {player(orient?"b":"w")}
  </Frame>;
}
